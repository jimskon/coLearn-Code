'use strict';

const db = require('../db');
const { audit } = require('../utils/audit');
const { badRequest, conflict, idParam } = require('../utils/httpError');
const { assertMember, assertLead } = require('../middleware/studyAccess');
const { validateCodes } = require('./service');
const { codebookStudy, versionWithStudy, versionsOf, loadCodes } = require('./store');

async function listForStudy(req, res) {
  const studyId = idParam(req.params.studyId, 'study id');
  await assertMember(req.user, studyId);
  const [codebooks] = await db.query('SELECT id, name, description, created_at AS createdAt FROM codebooks WHERE study_id = ? ORDER BY created_at', [studyId]);
  for (const cb of codebooks) cb.versions = await versionsOf(cb.id);
  res.json({ codebooks });
}

async function create(req, res) {
  const studyId = idParam(req.params.studyId, 'study id');
  await assertLead(req.user, studyId);
  const name = String(req.body?.name || '').trim();
  if (!name) throw badRequest('Codebook name is required');
  const description = String(req.body?.description || '').trim() || null;
  const id = await db.withTransaction(async (conn) => {
    const [result] = await conn.query('INSERT INTO codebooks (study_id, name, description, created_by) VALUES (?, ?, ?, ?)', [studyId, name, description, req.user.id]);
    await conn.query("INSERT INTO codebook_versions (codebook_id, version_number, status) VALUES (?, 1, 'draft')", [result.insertId]);
    return result.insertId;
  });
  await audit(req, 'codebook_created', 'codebook', id, { name });
  res.status(201).json({ codebook: { id, name, description } });
}

async function get(req, res) {
  const codebook = await codebookStudy(idParam(req.params.id));
  const { role } = await assertMember(req.user, codebook.studyId);
  res.json({ codebook: { ...codebook, versions: await versionsOf(codebook.id) }, myRole: role });
}

// Starts a new draft, copying the codes of the newest version.
async function newDraft(req, res) {
  const codebook = await codebookStudy(idParam(req.params.id));
  await assertLead(req.user, codebook.studyId);
  const versions = await versionsOf(codebook.id);
  if (versions.some((v) => v.status === 'draft')) throw conflict('This codebook already has a draft version');
  const latest = versions[0];
  const id = await db.withTransaction(async (conn) => {
    const [result] = await conn.query(
      "INSERT INTO codebook_versions (codebook_id, version_number, status, notes) VALUES (?, ?, 'draft', NULL)",
      [codebook.id, (latest?.versionNumber || 0) + 1]
    );
    if (latest) {
      await conn.query(
        `INSERT INTO codes (version_id, code_key, label, type, scope, definition, examples, non_examples, options, required, sort_order)
         SELECT ?, code_key, label, type, scope, definition, examples, non_examples, options, required, sort_order FROM codes WHERE version_id = ?`,
        [result.insertId, latest.id]
      );
    }
    return result.insertId;
  });
  await audit(req, 'codebook_draft_created', 'codebook', codebook.id, { versionId: id });
  res.status(201).json({ versionId: id });
}

async function getVersion(req, res) {
  const version = await versionWithStudy(idParam(req.params.versionId, 'version id'));
  const { role } = await assertMember(req.user, version.studyId);
  res.json({ version, codes: await loadCodes(version.id), myRole: role });
}

// Replaces every code in a draft version.
async function saveCodes(req, res) {
  const version = await versionWithStudy(idParam(req.params.versionId, 'version id'));
  await assertLead(req.user, version.studyId);
  if (version.status !== 'draft') throw conflict('Published versions cannot be changed; start a new draft');
  const { codes, errors } = validateCodes(req.body?.codes);
  if (errors.length) throw badRequest('The codebook has problems', errors);
  const notes = req.body?.notes === undefined ? version.notes : String(req.body.notes || '').trim() || null;
  await db.withTransaction(async (conn) => {
    await conn.query('DELETE FROM codes WHERE version_id = ?', [version.id]);
    for (const c of codes) {
      await conn.query(
        `INSERT INTO codes (version_id, code_key, label, type, scope, definition, examples, non_examples, options, required, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [version.id, c.key, c.label, c.type, c.scope, c.definition, c.examples, c.nonExamples, c.options ? JSON.stringify(c.options) : null, c.required ? 1 : 0, c.sortOrder]
      );
    }
    await conn.query('UPDATE codebook_versions SET notes = ? WHERE id = ?', [notes, version.id]);
  });
  await audit(req, 'codebook_saved', 'codebook_version', version.id, { codes: codes.length });
  res.json({ codes: await loadCodes(version.id) });
}

async function publish(req, res) {
  const version = await versionWithStudy(idParam(req.params.versionId, 'version id'));
  await assertLead(req.user, version.studyId);
  if (version.status !== 'draft') throw conflict('Already published');
  const codes = await loadCodes(version.id);
  if (!codes.length) throw badRequest('Add at least one code before publishing');
  await db.query("UPDATE codebook_versions SET status = 'published', published_at = NOW(), published_by = ? WHERE id = ?", [req.user.id, version.id]);
  await audit(req, 'codebook_published', 'codebook_version', version.id, { versionNumber: version.versionNumber });
  res.json({ ok: true });
}

async function deleteDraft(req, res) {
  const version = await versionWithStudy(idParam(req.params.versionId, 'version id'));
  await assertLead(req.user, version.studyId);
  if (version.status !== 'draft') throw conflict('Only drafts can be deleted');
  await db.query('DELETE FROM codebook_versions WHERE id = ?', [version.id]);
  await audit(req, 'codebook_draft_deleted', 'codebook_version', version.id);
  res.json({ ok: true });
}

module.exports = { listForStudy, create, get, newDraft, getVersion, saveCodes, publish, deleteDraft };
