'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSuggestionRequest, readSuggestion } = require('../ai/prompt');
const { validateValues } = require('../codings/service');
const { codingRows, codingColumns } = require('../exports/service');

const record = {
  question_markup: '\\question{What does cin >> x do?}',
  group_members: [{ student_id: 'S-a', role: 'facilitator' }, { student_id: 'S-b', role: null }],
  history: [
    { submitted_by: 'S-b', answer_changed: true, answer_text: 'reads', ai_decision: 'rejected', ai_feedback: 'Reads from where?' },
    { submitted_by: 'S-b', answer_changed: false, answer_text: 'reads', ai_decision: 'rejected', ai_feedback: 'Think about the keyboard.' },
    { submitted_by: 'S-a', answer_changed: true, answer_text: 'reads a value from the keyboard into x', ai_decision: 'accepted' },
  ],
};
const codes = [
  { key: 'ai_feedback', label: 'AI feedback', type: 'single', scope: 'step', required: true, definition: 'What the AI did',
    options: [{ value: 'guiding_question', label: 'Guiding question' }, { value: 'answer_revealed', label: 'Answer revealed' }] },
  { key: 'tags', label: 'Tags', type: 'multi', scope: 'step', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] },
  { key: 'collaboration', label: 'Collaboration', type: 'single', scope: 'question', options: [{ value: 'shared', label: 'Shared' }, { value: 'single', label: 'Single carrier' }] },
];

test('request: codable steps only, letters not IDs, codebook in the system prompt', () => {
  const r = buildSuggestionRequest(record, codes);
  assert.deepEqual(r.steps, [1, 3]);
  assert.match(r.system, /Guiding question/);
  assert.match(r.system, /What the AI did/);
  assert.match(r.user, /Student A \(Facilitator\)|Student B \(Facilitator\)/);
  assert.match(r.user, /Step 1 \(step_1, code this\): submitted by Student A/);
  assert.match(r.user, /Step 2: submitted by Student A/);
  assert.match(r.user, /Same answer as before/);
  assert.doesNotMatch(r.user, /S-a|S-b/);
  assert.deepEqual(Object.keys(r.schema.properties.steps.properties), ['step_1', 'step_3']);
  const step = r.schema.properties.steps.properties.step_1;
  assert.deepEqual(step.required, ['ai_feedback', 'tags', 'why']);
  assert.deepEqual(step.properties.ai_feedback, { type: 'string', enum: ['guiding_question', 'answer_revealed'] });
  assert.deepEqual(step.properties.tags.anyOf[1], { type: 'null' });
  assert.equal(r.schema.additionalProperties, false);
  assert.deepEqual(r.schema.required, ['steps', 'question']);
});

test('request: a codebook with no step codes asks only about the question', () => {
  const r = buildSuggestionRequest(record, codes.filter((c) => c.scope === 'question'));
  assert.deepEqual(r.steps, []);
  assert.deepEqual(r.schema.required, ['question']);
});

test('reading the answer: same shape a coder saves, nulls dropped, reasons kept', () => {
  const r = buildSuggestionRequest(record, codes);
  const parsed = {
    steps: {
      step_1: { ai_feedback: 'guiding_question', tags: null, why: 'Asks where input comes from.' },
      step_3: { ai_feedback: 'answer_revealed', tags: ['y'], why: 'Accepted.' },
    },
    question: { collaboration: 'shared', why: 'Both students wrote answers.' },
  };
  const { values, reasons } = readSuggestion(parsed, codes, r.steps);
  assert.deepEqual(values, {
    collaboration: 'shared',
    _steps: { 1: { ai_feedback: 'guiding_question' }, 3: { ai_feedback: 'answer_revealed', tags: ['y'] } },
  });
  assert.equal(reasons.steps['1'], 'Asks where input comes from.');
  assert.equal(reasons.question, 'Both students wrote answers.');
  assert.deepEqual(validateValues(codes, values, { steps: r.steps }).errors, []);
});

test('export: AI columns beside the coder columns', () => {
  const unit = { id: 1, sourceKey: 'k', groupRef: 'G', questionId: '1a', steps: [{ step: 1 }, { step: 3 }] };
  const base = { unit, coder: { label: 'J', kind: 'human' }, versionNumber: 1, memo: '', flagged: false };
  const rows = codingRows([
    { ...base, values: { collaboration: 'single', _steps: { 1: { ai_feedback: 'guiding_question' }, 3: { ai_feedback: 'guiding_question' } } },
      aiSuggestion: { values: { collaboration: 'shared', _steps: { 1: { ai_feedback: 'guiding_question' }, 3: { ai_feedback: 'answer_revealed' } } } } },
    { ...base, values: { collaboration: 'single', _steps: {} } },
  ], codes);
  assert.deepEqual(rows.map((r) => [r.step, r.code_ai_feedback, r.ai_code_ai_feedback, r.ai_code_collaboration, r.ai_suggested]), [
    [1, 'guiding_question', 'guiding_question', 'shared', 1],
    [3, 'guiding_question', 'answer_revealed', 'shared', 1],
    [1, '', '', '', 0],
    [3, '', '', '', 0],
  ]);
  const columns = codingColumns(codes);
  for (const r of rows) assert.deepEqual(Object.keys(r).sort(), [...columns].sort());
});
