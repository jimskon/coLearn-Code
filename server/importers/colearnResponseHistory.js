'use strict';

// Importer for coLearn-AI's response_history.jsonl export (Research
// Statistics -> Exports). One JSON object per line:
//   { record: 'activity', course_id, activity_id, activity, activity_markup, ... }
//   { record: 'question_history', group_id, qid, question_markup,
//     question_group_context, group_members: [ { student_id, role } ], outcome, history: [ { answer_text, ai_decision, ai_feedback, ... } ], ... }
//
// Units:
//   question        one unit per question history
//   rejection_step  one unit per step the AI sent back (focus_step = that step)
// With sentBackOnly, questions the AI never sent back are left out.

const FORMAT = 'colearn_response_history';
const UNIT_KINDS = ['question', 'rejection_step'];

const contextKeyOf = (r) => `${r.course_id ?? ''}|${r.activity_id ?? ''}`;

/**
 * @param {string} text  file contents
 * @param {{ unitKind: 'question'|'rejection_step', sentBackOnly?: boolean }} options
 * @returns {{ recordCount, contexts, units, warnings }}
 */
function parse(text, { unitKind = 'question', sentBackOnly = false } = {}) {
  if (!UNIT_KINDS.includes(unitKind)) throw new Error(`Unknown unit kind: ${unitKind}`);
  const warnings = [];
  const contexts = new Map();
  const units = [];
  const seen = new Set();
  let recordCount = 0;
  let reflections = 0;
  let neverSentBack = 0;

  const lines = String(text || '').split(/\r?\n/);
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const lineNo = i + 1;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      warnings.push(`Line ${lineNo}: not valid JSON (skipped)`);
      return;
    }
    recordCount += 1;

    if (record?.record === 'activity') {
      contexts.set(contextKeyOf(record), {
        key: contextKeyOf(record),
        title: record.activity || `Activity ${record.activity_id}`,
        markup: record.activity_markup ?? null,
      });
      return;
    }
    if (record?.record !== 'question_history') {
      warnings.push(`Line ${lineNo}: unknown record type "${record?.record}" (skipped)`);
      return;
    }
    if (!record.group_id || !record.qid || !Array.isArray(record.history)) {
      warnings.push(`Line ${lineNo}: question record without group_id, qid, or history (skipped)`);
      return;
    }

    // Reflection questions are surveys, with nothing to code.
    if (record.question_type === 'reflection') {
      reflections += 1;
      return;
    }

    if (sentBackOnly && !record.history.some((step) => step?.ai_decision === 'rejected')) {
      neverSentBack += 1;
      return;
    }

    const base = {
      contextKey: contextKeyOf(record),
      activityTitle: record.activity || null,
      questionId: String(record.qid),
      groupRef: String(record.group_id),
      record,
    };
    const questionKey = `${record.group_id}|${record.qid}`;
    if (seen.has(questionKey)) {
      warnings.push(`Line ${lineNo}: ${questionKey} appears twice (second copy skipped)`);
      return;
    }
    seen.add(questionKey);

    if (unitKind === 'question') {
      units.push({ ...base, sourceKey: questionKey, unitKind, focusStep: null });
    } else {
      record.history.forEach((step, index) => {
        if (step?.ai_decision !== 'rejected') return;
        units.push({ ...base, sourceKey: `${questionKey}|step${index + 1}`, unitKind, focusStep: index + 1 });
      });
    }
  });

  if (reflections) warnings.push(`${reflections} reflection question${reflections === 1 ? '' : 's'} left out (surveys, nothing to code)`);
  if (neverSentBack) warnings.push(`${neverSentBack} question${neverSentBack === 1 ? '' : 's'} the AI never sent back left out`);
  for (const u of units) {
    if (!contexts.has(u.contextKey)) {
      contexts.set(u.contextKey, { key: u.contextKey, title: u.activityTitle, markup: null });
    }
  }
  if (!units.length) warnings.push(unitKind === 'rejection_step' ? 'No sent-back steps found' : 'No question records found');

  return { recordCount, contexts: [...contexts.values()], units, warnings };
}

module.exports = { FORMAT, UNIT_KINDS, parse, label: 'coLearn-AI response_history.jsonl' };
