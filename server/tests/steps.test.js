'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { rosterOf, codableSteps, stepDetails } = require('../units/steps');
const { validateValues } = require('../codings/service');
const { codingRows, codingColumns } = require('../exports/service');
const { validateCodes } = require('../codebooks/service');
const { parse } = require('../importers/colearnResponseHistory');

// B submits first, A revises, B resubmits unchanged, C never submits.
const record = {
  group_members: [{ student_id: 'S-a', role: 'facilitator' }, { student_id: 'S-b', role: 'qc' }, { student_id: 'S-c', role: null }],
  history: [
    { submitted_by: 'S-b', answer_changed: true, version: 1, ai_decision: 'rejected' },
    { submitted_by: 'S-a', answer_changed: true, version: 2, ai_decision: 'rejected' },
    { submitted_by: 'S-b', answer_changed: false, version: 2, ai_decision: 'rejected' },
    { submitted_by: 'S-a', answer_changed: true, version: 3, ai_decision: 'accepted' },
  ],
};

test('roster: letters by first submit, roles from group_members, silent members last', () => {
  assert.deepEqual(rosterOf(record).map((m) => [m.letter, m.studentId, m.roleLabel, m.submits]), [
    ['A', 'S-b', 'Quality control', 2],
    ['B', 'S-a', 'Facilitator', 2],
    ['C', 'S-c', null, 0],
  ]);
  assert.deepEqual(rosterOf({ history: [{ submitted_by: 'S-x' }] }).map((m) => [m.letter, m.role]), [['A', null]]);
});

test('codable steps: only changed answers, or the focus step', () => {
  assert.deepEqual(codableSteps(record), [1, 2, 4]);
  assert.deepEqual(codableSteps(record, 3), [3]);
  assert.deepEqual(stepDetails(record).map((s) => [s.step, s.version, s.letter, s.role]), [[1, 1, 'A', 'qc'], [2, 2, 'B', 'facilitator'], [4, 3, 'B', 'facilitator']]);
});

const codes = [
  { key: 'ai_feedback', label: 'AI feedback', type: 'single', scope: 'step', required: true, options: [{ value: 'hint' }, { value: 'answer' }] },
  { key: 'collaboration', label: 'Collaboration', type: 'single', scope: 'question', options: [{ value: 'shared' }, { value: 'single' }] },
];

test('step codes are checked for every codable step', () => {
  const ok = validateValues(codes, { collaboration: 'single', _steps: { 1: { ai_feedback: 'hint' }, 2: { ai_feedback: 'answer' }, 4: { ai_feedback: 'hint' } } }, { steps: [1, 2, 4] });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.values._steps['2'], { ai_feedback: 'answer' });

  const missing = validateValues(codes, { _steps: { 1: { ai_feedback: 'hint' } } }, { steps: [1, 2] });
  assert.deepEqual(missing.errors, ['Step 2: AI feedback is required']);
  assert.deepEqual(validateValues(codes, {}, { steps: [1, 2], allowIncomplete: true }).errors, []);

  const wrong = validateValues(codes, { ai_feedback: 'hint', _steps: { 3: { ai_feedback: 'hint' } } }, { steps: [1], allowIncomplete: true });
  assert.equal(wrong.errors.length, 2); // step code at the top, and a step that is not codable
});

test('export: one row per codable step, whole-question codes repeated', () => {
  const rows = codingRows([{
    unit: { id: 1, sourceKey: 'G|1a', groupRef: 'G', questionId: '1a', activityTitle: 'Loops', steps: stepDetails(record) },
    coder: { label: 'Ana', kind: 'human' }, versionNumber: 1,
    values: { collaboration: 'single', _steps: { 1: { ai_feedback: 'hint' }, 4: { ai_feedback: 'answer' } } },
  }], codes);
  assert.deepEqual(rows.map((r) => [r.step, r.student, r.student_role, r.code_ai_feedback, r.code_collaboration]), [
    [1, 'A', 'qc', 'hint', 'single'], [2, 'B', 'facilitator', '', 'single'], [4, 'B', 'facilitator', 'answer', 'single'],
  ]);
  assert.deepEqual(Object.keys(rows[0]), codingColumns(codes));
});

test('codebook scope defaults to question and must be known', () => {
  const ok = validateCodes([{ key: 'a', label: 'A', type: 'text' }, { key: 'b', label: 'B', type: 'text', scope: 'step' }]);
  assert.deepEqual(ok.codes.map((c) => c.scope), ['question', 'step']);
  assert.equal(validateCodes([{ key: 'a', label: 'A', type: 'text', scope: 'group' }]).errors.length, 1);
});

test('import leaves reflection questions out', () => {
  const q = (qid, type) => JSON.stringify({ record: 'question_history', group_id: 'G', qid, question_type: type, history: [{ ai_decision: 'accepted' }] });
  const out = parse([q('1a', 'code_reading'), q('9a', 'reflection')].join('\n'), { unitKind: 'question' });
  assert.deepEqual(out.units.map((u) => u.questionId), ['1a']);
  assert.match(out.warnings[0], /1 reflection question left out/);
});

test('import can keep only questions the AI sent back at least once', () => {
  const q = (qid, decisions) => JSON.stringify({ record: 'question_history', group_id: 'G', qid, question_type: 'code_reading', history: decisions.map((d) => ({ ai_decision: d })) });
  const text = [q('1a', ['accepted']), q('1b', ['rejected', 'accepted']), q('1c', ['accepted', 'accepted'])].join('\n');
  assert.deepEqual(parse(text, { unitKind: 'question' }).units.map((u) => u.questionId), ['1a', '1b', '1c']);
  const out = parse(text, { unitKind: 'question', sentBackOnly: true });
  assert.deepEqual(out.units.map((u) => u.questionId), ['1b']);
  assert.match(out.warnings.join('\n'), /2 questions the AI never sent back left out/);
});
