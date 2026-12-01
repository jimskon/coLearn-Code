'use strict';

// Pure shaping of codings into export rows (unit-tested).

const STEPS_KEY = '_steps';

/** A code's value as one CSV cell: multi values joined with ';', booleans as 1/0. */
function cellValue(code, value) {
  if (value == null) return '';
  if (code.type === 'multi') return Array.isArray(value) ? value.join(';') : '';
  if (code.type === 'boolean') return value ? 1 : 0;
  return value;
}

const hasStepCodes = (codes) => codes.some((c) => c.scope === 'step');

/**
 * One row per coding, or, when the codebook has codes for each answer, one row
 * per codable step of each coding (whole-question codes repeat on every row).
 * @param {Array} codings  [{ unit: { ..., steps: [{ step, version, letter, studentId, role, aiDecision }] },
 *                           coder, versionNumber, values, aiSuggestion, memo, flagged, updatedAt }]
 * @param {Array} codes  codebook version codes, in order
 */
function codingRows(codings, codes) {
  const perStep = hasStepCodes(codes);
  const rows = [];
  for (const c of codings) {
    const base = {
      unit_id: c.unit.id,
      source_key: c.unit.sourceKey,
      group_id: c.unit.groupRef,
      qid: c.unit.questionId,
      focus_step: c.unit.focusStep ?? '',
      activity: c.unit.activityTitle ?? '',
      coder: c.coder.label,
      coder_kind: c.coder.kind,
      codebook_version: c.versionNumber,
    };
    const ai = c.aiSuggestion?.values || null;
    const tail = {
      ai_suggested: ai ? 1 : 0,
      flagged: c.flagged ? 1 : 0,
      memo: c.memo ?? '',
      coded_at: c.updatedAt ? new Date(c.updatedAt).toISOString() : '',
    };
    const questionCells = (row) => {
      for (const code of codes) if (code.scope !== 'step') row[`code_${code.key}`] = cellValue(code, c.values?.[code.key]);
    };
    // The AI's suggestion in matching columns, empty when the coder did not ask for one.
    const aiCells = (row, step) => {
      for (const code of codes) {
        const source = code.scope === 'step' ? (step ? ai?.[STEPS_KEY]?.[String(step)] : null) : ai;
        row[`ai_code_${code.key}`] = ai ? cellValue(code, source?.[code.key]) : '';
      }
    };
    if (!perStep) {
      const row = { ...base };
      questionCells(row);
      aiCells(row, null);
      rows.push({ ...row, ...tail });
      continue;
    }
    const steps = c.unit.steps?.length ? c.unit.steps : [null];
    for (const s of steps) {
      const row = {
        ...base,
        step: s?.step ?? '',
        answer_version: s?.version ?? '',
        student: s?.letter ?? '',
        student_id: s?.studentId ?? '',
        student_role: s?.role ?? '',
        ai_decision: s?.aiDecision ?? '',
      };
      const stepValues = s ? c.values?.[STEPS_KEY]?.[String(s.step)] || {} : {};
      for (const code of codes) {
        row[`code_${code.key}`] = code.scope === 'step' ? cellValue(code, stepValues[code.key]) : cellValue(code, c.values?.[code.key]);
      }
      aiCells(row, s?.step);
      rows.push({ ...row, ...tail });
    }
  }
  return rows;
}

/** Column order for codingRows, so an export with no codings still has headers. */
function codingColumns(codes) {
  return [
    'unit_id', 'source_key', 'group_id', 'qid', 'focus_step', 'activity', 'coder', 'coder_kind', 'codebook_version',
    ...(hasStepCodes(codes) ? ['step', 'answer_version', 'student', 'student_id', 'student_role', 'ai_decision'] : []),
    ...codes.map((c) => `code_${c.key}`), ...codes.map((c) => `ai_code_${c.key}`), 'ai_suggested', 'flagged', 'memo', 'coded_at',
  ];
}

module.exports = { cellValue, codingRows, codingColumns };
