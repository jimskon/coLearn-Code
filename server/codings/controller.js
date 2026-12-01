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
const { buildSuggestionRequest, readSuggestion } = require('../ai/prompt');
const { aiEnabled, requestSuggestion } = require('../ai/service');
const config = require('../config');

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
    `SELECT cg.id, cg.code_values AS codeValues, cg.memo, cg.flagged, cg.ai_suggestion AS aiSuggestion, cg.updated_at AS updatedAt
       FROM codings cg JOIN coders cd ON cd.id = cg.coder_id
      WHERE cg.unit_id = ? AND cd.user_id = ? AND cd.study_id = ? AND cg.codebook_version_id = ?`,
    [unit.id, req.user.id, unit.studyId, version.id]
  );
  res.json({
    coding: row ? {
      id: row.id, values: parseJson(row.codeValues, {}), memo: row.memo, flagged: !!row.flagged,
      aiSuggestion: parseJson(row.aiSuggestion, null), updatedAt: row.updatedAt,
    } : null,
  });
}

async function saveMine(req, res) {
  const unit = await unitStudy(idParam(req.params.unitId, 'unit id'));
  await assertMember(req.user, unit.studyId);
  const version = await usableVersion(req.body?.versionId, unit.studyId);
  const flagged = !!req.body?.flagged;
  const memo = String(req.body?.memo || '').trim().slice(0, 10000) || null;
  const codes = await loadCodes(version.id);
  const steps = codableSteps(unit.record, unit.focusStep);
  const { values, errors } = validateValues(codes, req.body?.values, { allowIncomplete: flagged, steps });
  if (errors.length) throw badRequest('The coding is not complete', errors);
  const aiSuggestion = cleanSuggestion(req.body?.aiSuggestion, codes, steps);

  const coderId = await humanCoderFor(unit.studyId, req.user);
  await db.query(
    `INSERT INTO codings (unit_id, coder_id, codebook_version_id, code_values, memo, flagged, ai_suggestion)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE code_values = VALUES(code_values), memo = VALUES(memo), flagged = VALUES(flagged),
       ai_suggestion = COALESCE(VALUES(ai_suggestion), ai_suggestion)`,
    [unit.id, coderId, version.id, JSON.stringify(values), memo, flagged ? 1 : 0, aiSuggestion ? JSON.stringify(aiSuggestion) : null]
  );
  await audit(req, 'coding_saved', 'unit', unit.id, { versionId: version.id, flagged, aiSuggested: !!aiSuggestion });
  res.json({ ok: true, values });
}

// A suggestion sent back with a save: only values the codebook allows are kept.
function cleanSuggestion(input, codes, steps) {
  if (!input || typeof input !== 'object' || !input.values) return null;
  const { values } = validateValues(codes, input.values, { allowIncomplete: true, steps });
  const text = (v) => String(v ?? '').slice(0, 2000);
  const stepReasons = {};
  for (const n of steps) {
    const why = input.reasons?.steps?.[String(n)];
    if (why) stepReasons[String(n)] = text(why);
  }
  return {
    values,
    reasons: { question: text(input.reasons?.question), steps: stepReasons },
    model: String(input.model || '').slice(0, 100),
    at: String(input.at || '').slice(0, 40),
  };
}

/** Whether the Suggest button can work on this server. */
function aiStatus(req, res) {
  res.json({ enabled: aiEnabled(), model: aiEnabled() ? config.ai.model : null });
}

/** Asks the AI for a coding of this unit. Nothing is saved until the coder saves. */
async function suggest(req, res) {
  const unit = await unitStudy(idParam(req.params.unitId, 'unit id'));
  await assertMember(req.user, unit.studyId);
  const version = await usableVersion(req.body?.versionId, unit.studyId);
  const codes = await loadCodes(version.id);
  if (!codes.length) throw badRequest('This codebook version has no codes');
  const request = buildSuggestionRequest(unit.record, codes, unit.focusStep);
  const { parsed, model } = await requestSuggestion(request);
  const { values: raw, reasons } = readSuggestion(parsed, codes, request.steps);
  const { values } = validateValues(codes, raw, { allowIncomplete: true, steps: request.steps });
  await audit(req, 'ai_suggestion', 'unit', unit.id, { versionId: version.id, model });
  res.json({ suggestion: { values, reasons, model, at: new Date().toISOString() } });
}

module.exports = { getMine, saveMine, aiStatus, suggest };
