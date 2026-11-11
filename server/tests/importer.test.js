'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { parse } = require('../importers/colearnResponseHistory');

const activity = { record: 'activity', course_id: 10, activity_id: 20, activity: 'Loops', activity_markup: '\\title{Loops}' };
const question = (qid, decisions) => ({
  record: 'question_history', course_id: 10, activity_id: 20, activity: 'Loops', group_id: 'G-abc', qid,
  question_markup: `\\question{Q ${qid}}`, outcome: 'ai_accepted',
  history: decisions.map((d, i) => ({ version: i + 1, answer_text: `answer ${i + 1}`, ai_decision: d, ai_feedback: d === 'rejected' ? 'Why?' : null })),
});
const file = (records) => records.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n');

test('question units: one per question history, with the activity markup as context', () => {
  const out = parse(file([activity, question('1a', ['rejected', 'accepted']), question('1b', ['accepted'])]), { unitKind: 'question' });
  assert.equal(out.recordCount, 3);
  assert.deepEqual(out.units.map((u) => u.sourceKey), ['G-abc|1a', 'G-abc|1b']);
  assert.equal(out.units[0].focusStep, null);
  assert.deepEqual(out.contexts, [{ key: '10|20', title: 'Loops', markup: '\\title{Loops}' }]);
  assert.deepEqual(out.warnings, []);
});

test('rejection_step units: one per sent-back step, pointing at that step', () => {
  const out = parse(file([activity, question('1a', ['rejected', 'rejected', 'accepted']), question('1b', ['accepted'])]), { unitKind: 'rejection_step' });
  assert.deepEqual(out.units.map((u) => [u.sourceKey, u.focusStep]), [['G-abc|1a|step1', 1], ['G-abc|1a|step2', 2]]);
});

test('bad lines, unknown records, and duplicates are skipped with warnings', () => {
  const out = parse(file(['{not json', { record: 'mystery' }, question('1a', ['accepted']), question('1a', ['accepted']), '']), { unitKind: 'question' });
  assert.equal(out.units.length, 1);
  assert.equal(out.warnings.length, 3);
  assert.match(out.warnings[0], /Line 1: not valid JSON/);
  assert.match(out.warnings[2], /appears twice/);
  // Context exists even without an activity record.
  assert.deepEqual(out.contexts, [{ key: '10|20', title: 'Loops', markup: null }]);
});

test('an unknown unit kind is rejected', () => {
  assert.throws(() => parse('', { unitKind: 'whole_activity' }), /Unknown unit kind/);
});
