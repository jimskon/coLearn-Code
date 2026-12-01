'use strict';

const db = require('../db');
const { audit } = require('../utils/audit');
const { parseJson } = require('../utils/json');
const { badRequest, conflict, idParam, notFound } = require('../utils/httpError');
const { assertMember } = require('../middleware/studyAccess');
const { humanCoderFor } = require('../coders/service');
const { loadCodes, versionWithStudy } = require('../codebooks/store');
const { validateValues } = require('./service');
const { codableSteps } = require('../units/steps');

async function unitStudy(unitId) {
  const [[row]] = await db.query(
    `SELECT u.id, u.focus_step AS focusStep, u.record, d.study_id AS studyId
       FROM units u JOIN datasets d ON d.id = u.dataset_id WHERE u.id = ?`,
    [unitId]
  );
  if (!row) throw notFound('Unit not found');
  return { ...row, record: parseJson(row.record, {}) };
}

// A published version of a codebook in the unit's study.
async function usableVersion(versionId, studyId) {
  const version = await versionWithStudy(idParam(versionId, 'codebook version'));
  if (version.studyId !== studyId) throw badRequest('That codebook belongs to another study');
  if (version.status !== 'published') throw conflict('Publish the codebook version before coding with it');
  return version;
}

async function getMine(req, res) {
  const unit = await unitStudy(idParam(req.params.unitId, 'unit id'));
  await assertMember(req.user, unit.studyId);
  const version = await usableVersion(req.query.versionId, unit.studyId);
  const [[row]] = await db.query(
    `SELECT cg.id, cg.code_values AS codeValues, cg.memo, cg.flagged, cg.updated_at AS updatedAt
       FROM codings cg JOIN coders cd ON cd.id = cg.coder_id
      WHERE cg.unit_id = ? AND cd.user_id = ? AND cd.study_id = ? AND cg.codebook_version_id = ?`,
    [unit.id, req.user.id, unit.studyId, version.id]
  );
  res.json({
    coding: row ? { id: row.id, values: parseJson(row.codeValues, {}), memo: row.memo, flagged: !!row.flagged, updatedAt: row.updatedAt } : null,
  });
}

async function saveMine(req, res) {
  const unit = await unitStudy(idParam(req.params.unitId, 'unit id'));
  await assertMember(req.user, unit.studyId);
  const version = await usableVersion(req.body?.versionId, unit.studyId);
  const flagged = !!req.body?.flagged;
  const memo = String(req.body?.memo || '').trim().slice(0, 10000) || null;
  const codes = await loadCodes(version.id);
  const { values, errors } = validateValues(codes, req.body?.values, {
    allowIncomplete: flagged,
    steps: codableSteps(unit.record, unit.focusStep),
  });
  if (errors.length) throw badRequest('The coding is not complete', errors);

  const coderId = await humanCoderFor(unit.studyId, req.user);
  await db.query(
    `INSERT INTO codings (unit_id, coder_id, codebook_version_id, code_values, memo, flagged)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE code_values = VALUES(code_values), memo = VALUES(memo), flagged = VALUES(flagged)`,
    [unit.id, coderId, version.id, JSON.stringify(values), memo, flagged ? 1 : 0]
  );
  await audit(req, 'coding_saved', 'unit', unit.id, { versionId: version.id, flagged });
  res.json({ ok: true, values });
}

module.exports = { getMine, saveMine };
