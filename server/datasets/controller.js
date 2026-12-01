'use strict';

const crypto = require('crypto');
const db = require('../db');
const { audit } = require('../utils/audit');
const { badRequest, conflict, idParam } = require('../utils/httpError');
const { assertMember, assertLead } = require('../middleware/studyAccess');
const { getImporter, listImporters } = require('../importers');
const { datasetWithStudy } = require('./store');

const INSERT_BATCH = 200;

async function formats(req, res) {
  res.json({ formats: listImporters() });
}

async function listForStudy(req, res) {
  const studyId = idParam(req.params.studyId, 'study id');
  await assertMember(req.user, studyId);
  const [rows] = await db.query(
    `SELECT id, name, source_format AS sourceFormat, unit_kind AS unitKind, file_name AS fileName,
            record_count AS recordCount, unit_count AS unitCount, imported_at AS importedAt
       FROM datasets WHERE study_id = ? ORDER BY imported_at DESC`,
    [studyId]
  );
  res.json({ datasets: rows });
}

async function importFile(req, res) {
  const studyId = idParam(req.params.studyId, 'study id');
  await assertLead(req.user, studyId);
  if (!req.file) throw badRequest('Choose a file to import');
  const format = String(req.body?.format || 'colearn_response_history');
  const importer = getImporter(format);
  if (!importer) throw badRequest(`Unknown format: ${format}`);
  const unitKind = String(req.body?.unitKind || 'question');
  if (!importer.UNIT_KINDS.includes(unitKind)) throw badRequest(`Unit kind must be one of: ${importer.UNIT_KINDS.join(', ')}`);
  const name = String(req.body?.name || '').trim() || req.file.originalname;

  const sha256 = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
  const [[duplicate]] = await db.query(
    'SELECT id, name FROM datasets WHERE study_id = ? AND file_sha256 = ? AND unit_kind = ?',
    [studyId, sha256, unitKind]
  );
  // Multipart fields arrive as strings.
  if (duplicate && String(req.body?.allowDuplicate) !== 'true') {
    throw conflict(`This file was already imported as "${duplicate.name}" with the same unit kind`);
  }

  const sentBackOnly = String(req.body?.sentBackOnly) === 'true';
  const parsed = importer.parse(req.file.buffer.toString('utf8'), { unitKind, sentBackOnly });
  if (!parsed.units.length) throw badRequest('No units to code in this file', parsed.warnings.slice(0, 50));

  const datasetId = await db.withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO datasets (study_id, name, source_format, unit_kind, file_name, file_sha256, record_count, unit_count, warnings, imported_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [studyId, name, format, unitKind, req.file.originalname, sha256, parsed.recordCount, parsed.units.length,
        JSON.stringify(parsed.warnings.slice(0, 500)), req.user.id]
    );
    const id = result.insertId;
    for (const c of parsed.contexts) {
      await conn.query('INSERT INTO dataset_contexts (dataset_id, context_key, title, markup) VALUES (?, ?, ?, ?)', [id, c.key, c.title, c.markup]);
    }
    for (let i = 0; i < parsed.units.length; i += INSERT_BATCH) {
      const batch = parsed.units.slice(i, i + INSERT_BATCH).map((u, j) => [
        id, u.sourceKey, u.unitKind, i + j + 1, u.contextKey, u.activityTitle, u.questionId, u.groupRef, u.focusStep, JSON.stringify(u.record),
      ]);
      await conn.query(
        `INSERT INTO units (dataset_id, source_key, unit_kind, sequence, context_key, activity_title, question_id, group_ref, focus_step, record)
         VALUES ?`,
        [batch]
      );
    }
    return id;
  });

  await audit(req, 'dataset_imported', 'dataset', datasetId, { name, format, unitKind, sentBackOnly, units: parsed.units.length, sha256 });
  res.status(201).json({ dataset: await datasetWithStudy(datasetId), warnings: parsed.warnings });
}

async function get(req, res) {
  const dataset = await datasetWithStudy(idParam(req.params.id));
  const { role } = await assertMember(req.user, dataset.studyId);
  const [activities] = await db.query(
    'SELECT activity_title AS title, COUNT(*) AS units FROM units WHERE dataset_id = ? GROUP BY activity_title ORDER BY MIN(sequence)',
    [dataset.id]
  );
  res.json({ dataset, activities, myRole: role });
}

// Deletes a dataset with its units. If anything was coded, the request must
// confirm with { deleteCodings: true }.
async function remove(req, res) {
  const dataset = await datasetWithStudy(idParam(req.params.id));
  await assertLead(req.user, dataset.studyId);
  const [[{ codings }]] = await db.query(
    'SELECT COUNT(*) AS codings FROM codings c JOIN units u ON u.id = c.unit_id WHERE u.dataset_id = ?',
    [dataset.id]
  );
  if (Number(codings) && !req.body?.deleteCodings) {
    throw conflict(`This dataset has ${codings} codings. Confirm to delete them too.`);
  }
  await db.query('DELETE FROM datasets WHERE id = ?', [dataset.id]);
  await audit(req, 'dataset_deleted', 'dataset', dataset.id, { name: dataset.name, codings: Number(codings) });
  res.json({ ok: true });
}

module.exports = { formats, listForStudy, importFile, get, remove };
