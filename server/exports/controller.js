'use strict';

const db = require('../db');
const { audit } = require('../utils/audit');
const { toCsv } = require('../utils/csv');
const { parseJson } = require('../utils/json');
const { badRequest, idParam } = require('../utils/httpError');
const { assertLead } = require('../middleware/studyAccess');
const { datasetWithStudy } = require('../datasets/store');
const { loadCodes, versionWithStudy } = require('../codebooks/store');
const { codingRows, codingColumns } = require('./service');
const { stepDetails } = require('../units/steps');

// Every coder's codings of a dataset with one codebook version (leads only:
// the export shows each coder's codes).
async function codingsCsv(req, res) {
  const dataset = await datasetWithStudy(idParam(req.params.datasetId, 'dataset id'));
  await assertLead(req.user, dataset.studyId);
  const version = await versionWithStudy(idParam(req.query.versionId, 'codebook version'));
  if (version.studyId !== dataset.studyId) throw badRequest('That codebook belongs to another study');
  const codes = await loadCodes(version.id);

  const [rows] = await db.query(
    `SELECT u.id AS unitId, u.source_key AS sourceKey, u.group_ref AS groupRef, u.question_id AS questionId,
            u.focus_step AS focusStep, u.activity_title AS activityTitle, u.record,
            cd.label AS coderLabel, cd.kind AS coderKind,
            cg.code_values AS codeValues, cg.ai_suggestion AS aiSuggestion, cg.memo, cg.flagged, cg.updated_at AS updatedAt
       FROM codings cg
       JOIN units u ON u.id = cg.unit_id
       JOIN coders cd ON cd.id = cg.coder_id
      WHERE u.dataset_id = ? AND cg.codebook_version_id = ?
      ORDER BY u.sequence, cd.label`,
    [dataset.id, version.id]
  );
  const codings = rows.map((r) => ({
    unit: { id: r.unitId, sourceKey: r.sourceKey, groupRef: r.groupRef, questionId: r.questionId, focusStep: r.focusStep, activityTitle: r.activityTitle,
      steps: stepDetails(parseJson(r.record, {}), r.focusStep) },
    coder: { label: r.coderLabel, kind: r.coderKind },
    versionNumber: version.versionNumber,
    values: parseJson(r.codeValues, {}),
    aiSuggestion: parseJson(r.aiSuggestion, null),
    memo: r.memo,
    flagged: !!r.flagged,
    updatedAt: r.updatedAt,
  }));

  await audit(req, 'codings_exported', 'dataset', dataset.id, { versionId: version.id, rows: codings.length });
  const safeName = dataset.name.replace(/[^\w.-]+/g, '_').slice(0, 60);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="codings_${safeName}_v${version.versionNumber}.csv"`);
  res.send(toCsv(codingRows(codings, codes), codingColumns(codes)));
}

module.exports = { codingsCsv };
