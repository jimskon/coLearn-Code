'use strict';

// Pure shaping of codings into export rows (unit-tested).

/** A code's value as one CSV cell: multi values joined with ';', booleans as 1/0. */
function cellValue(code, value) {
  if (value == null) return '';
  if (code.type === 'multi') return Array.isArray(value) ? value.join(';') : '';
  if (code.type === 'boolean') return value ? 1 : 0;
  return value;
}

/**
 * One row per coding: unit identifiers, coder, then one column per code.
 * @param {Array} codings  [{ unit, coder, versionNumber, values, memo, flagged, updatedAt }]
 * @param {Array} codes  codebook version codes, in order
 */
function codingRows(codings, codes) {
  return codings.map((c) => {
    const row = {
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
    for (const code of codes) row[`code_${code.key}`] = cellValue(code, c.values?.[code.key]);
    row.flagged = c.flagged ? 1 : 0;
    row.memo = c.memo ?? '';
    row.coded_at = c.updatedAt ? new Date(c.updatedAt).toISOString() : '';
    return row;
  });
}

/** Column order for codingRows, so an export with no codings still has headers. */
function codingColumns(codes) {
  return [
    'unit_id', 'source_key', 'group_id', 'qid', 'focus_step', 'activity', 'coder', 'coder_kind', 'codebook_version',
    ...codes.map((c) => `code_${c.key}`), 'flagged', 'memo', 'coded_at',
  ];
}

module.exports = { cellValue, codingRows, codingColumns };
