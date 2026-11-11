'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { validateValues } = require('../codings/service');
const { codingRows, codingColumns } = require('../exports/service');

const codes = [
  { key: 'revision_type', label: 'Revision type', type: 'single', required: true, options: [{ value: 'surface' }, { value: 'concept' }] },
  { key: 'moves', label: 'Moves', type: 'multi', options: [{ value: 'a' }, { value: 'b' }, { value: 'c' }] },
  { key: 'addressed', label: 'Addressed', type: 'boolean' },
  { key: 'note', label: 'Note', type: 'text' },
];

test('a complete coding is accepted and normalized', () => {
  const { values, errors } = validateValues(codes, { revision_type: 'concept', moves: ['c', 'a', 'a'], addressed: false, note: 'ok' });
  assert.deepEqual(errors, []);
  assert.deepEqual(values, { revision_type: 'concept', moves: ['a', 'c'], addressed: false, note: 'ok' });
});

test('required codes, unknown options, wrong types, and unknown keys are errors', () => {
  const { errors } = validateValues(codes, { moves: ['z'], addressed: 'yes', extra: 1 });
  assert.equal(errors.length, 4);
});

test('a flagged coding may leave required codes empty', () => {
  assert.deepEqual(validateValues(codes, {}, { allowIncomplete: true }).errors, []);
});

test('export rows: one column per code, multi joined with ;', () => {
  const rows = codingRows([{
    unit: { id: 7, sourceKey: 'G-1|1a', groupRef: 'G-1', questionId: '1a', focusStep: null, activityTitle: 'Loops' },
    coder: { label: 'Ana', kind: 'human' }, versionNumber: 2,
    values: { revision_type: 'surface', moves: ['a', 'b'], addressed: true }, memo: null, flagged: false, updatedAt: '2026-11-11T10:00:00Z',
  }], codes);
  assert.equal(rows[0].code_moves, 'a;b');
  assert.equal(rows[0].code_addressed, 1);
  assert.equal(rows[0].code_note, '');
  assert.deepEqual(Object.keys(rows[0]), codingColumns(codes));
});
