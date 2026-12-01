'use strict';

const db = require('../db');
const { parseJson } = require('../utils/json');
const { idParam, notFound } = require('../utils/httpError');
const { assertMember } = require('../middleware/studyAccess');
const { datasetWithStudy } = require('../datasets/store');
const { rosterOf, codableSteps } = require('./steps');

const STATUSES = ['all', 'uncoded', 'coded', 'flagged'];
const MAX_PAGE = 500;

// The current user's coding status for each unit, for one codebook version.
const MY_STATUS_SQL = `
  LEFT JOIN coders cd ON cd.study_id = ? AND cd.user_id = ?
  LEFT JOIN codings cg ON cg.unit_id = u.id AND cg.coder_id = cd.id AND cg.codebook_version_id = ?`;

const statusFilter = (status) => ({
  uncoded: 'AND cg.id IS NULL',
  coded: 'AND cg.id IS NOT NULL AND cg.flagged = 0',
  flagged: 'AND cg.flagged = 1',
}[status] || '');

async function listForDataset(req, res) {
  const dataset = await datasetWithStudy(idParam(req.params.datasetId, 'dataset id'));
  await assertMember(req.user, dataset.studyId);
  const versionId = Number(req.query.versionId) || 0;
  const status = STATUSES.includes(req.query.status) ? req.query.status : 'all';
  const activity = req.query.activity ? String(req.query.activity) : null;
  const limit = Math.min(MAX_PAGE, Math.max(1, Number(req.query.limit) || 100));
  const offset = Math.max(0, Number(req.query.offset) || 0);

  const where = `WHERE u.dataset_id = ? ${activity ? 'AND u.activity_title = ?' : ''} ${statusFilter(status)}`;
  const params = [dataset.studyId, req.user.id, versionId, dataset.id, ...(activity ? [activity] : [])];

  const [rows] = await db.query(
    `SELECT u.id, u.sequence, u.source_key AS sourceKey, u.activity_title AS activityTitle, u.question_id AS questionId,
            u.group_ref AS groupRef, u.focus_step AS focusStep,
            JSON_UNQUOTE(JSON_EXTRACT(u.record, '$.outcome')) AS outcome,
            JSON_LENGTH(JSON_EXTRACT(u.record, '$.history')) AS steps,
            cg.id AS codingId, cg.flagged, cg.updated_at AS codedAt
       FROM units u ${MY_STATUS_SQL}
       ${where}
      ORDER BY u.sequence LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [[counts]] = await db.query(
    `SELECT COUNT(*) AS total, SUM(cg.id IS NOT NULL) AS coded, SUM(cg.flagged = 1) AS flagged
       FROM units u ${MY_STATUS_SQL} WHERE u.dataset_id = ?`,
    [dataset.studyId, req.user.id, versionId, dataset.id]
  );
  const [[{ matching }]] = await db.query(`SELECT COUNT(*) AS matching FROM units u ${MY_STATUS_SQL} ${where}`, params);

  res.json({
    dataset,
    units: rows.map((r) => ({ ...r, status: r.codingId ? (r.flagged ? 'flagged' : 'coded') : 'uncoded' })),
    counts: { total: Number(counts.total) || 0, coded: Number(counts.coded) || 0, flagged: Number(counts.flagged) || 0 },
    matching: Number(matching) || 0,
    limit,
    offset,
  });
}

// One unit with everything the coding screen shows, plus navigation.
async function get(req, res) {
  const id = idParam(req.params.id);
  const [[unit]] = await db.query(
    `SELECT u.id, u.dataset_id AS datasetId, u.sequence, u.source_key AS sourceKey, u.unit_kind AS unitKind,
            u.context_key AS contextKey, u.activity_title AS activityTitle, u.question_id AS questionId,
            u.group_ref AS groupRef, u.focus_step AS focusStep, u.record, d.study_id AS studyId, d.name AS datasetName
       FROM units u JOIN datasets d ON d.id = u.dataset_id WHERE u.id = ?`,
    [id]
  );
  if (!unit) throw notFound('Unit not found');
  await assertMember(req.user, unit.studyId);
  const versionId = Number(req.query.versionId) || 0;

  const [[context]] = await db.query(
    'SELECT title, markup FROM dataset_contexts WHERE dataset_id = ? AND context_key = ?',
    [unit.datasetId, unit.contextKey]
  );
  const [[nav]] = await db.query(
    `SELECT
       (SELECT id FROM units WHERE dataset_id = ? AND sequence < ? ORDER BY sequence DESC LIMIT 1) AS previousId,
       (SELECT id FROM units WHERE dataset_id = ? AND sequence > ? ORDER BY sequence LIMIT 1) AS nextId,
       (SELECT COUNT(*) FROM units WHERE dataset_id = ?) AS total`,
    [unit.datasetId, unit.sequence, unit.datasetId, unit.sequence, unit.datasetId]
  );
  const [[nextUncoded]] = await db.query(
    `SELECT u.id FROM units u ${MY_STATUS_SQL}
      WHERE u.dataset_id = ? AND u.sequence > ? AND cg.id IS NULL ORDER BY u.sequence LIMIT 1`,
    [unit.studyId, req.user.id, versionId, unit.datasetId, unit.sequence]
  );

  const record = parseJson(unit.record, {});
  res.json({
    unit: { ...unit, record, roster: rosterOf(record), codableSteps: codableSteps(record, unit.focusStep) },
    context: context || null,
    navigation: { ...nav, nextUncodedId: nextUncoded?.id ?? null },
  });
}

module.exports = { listForDataset, get };
