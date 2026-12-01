'use strict';

// Pure building of the AI suggestion request and reading of its answer
// (unit-tested). The AI sees what a human coder sees: the question, the group
// roster as letters, every submit with the coLearn AI's feedback, and the
// codebook. It answers in a JSON schema built from the codebook, so every
// value is one of the code's options.

const { rosterOf, codableSteps } = require('../units/steps');

const STEPS_KEY = '_steps';
const stepProp = (n) => `step_${n}`;

const SYSTEM = [
  'You help education researchers code student work for a qualitative study.',
  'Each unit is one question from an in-class activity. A small group of students answered it together in coLearn;',
  "coLearn's AI reviewed each submitted answer and either accepted it or sent it back with feedback.",
  'Apply the codebook exactly as defined. Judge only what is in the record; do not guess at what students said aloud.',
  'Code each step listed under "Steps to code" using the codes that apply to each answer, and the whole question using the whole-question codes.',
  'When an option is a close call, pick the better fit and say so in "why".',
  'Keep each "why" to one or two plain sentences a coder can check against the record.',
].join(' ');

function valueSchema(code) {
  const options = (code.options || []).map((o) => o.value);
  let schema;
  if (code.type === 'single') schema = { type: 'string', enum: options };
  else if (code.type === 'multi') schema = { type: 'array', items: { type: 'string', enum: options } };
  else if (code.type === 'boolean') schema = { type: 'boolean' };
  else schema = { type: 'string' };
  return code.required ? schema : { anyOf: [schema, { type: 'null' }] };
}

function objectSchema(codes) {
  const properties = {};
  for (const code of codes) properties[code.key] = valueSchema(code);
  properties.why = { type: 'string' };
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

/** The JSON schema the AI must answer in. */
function suggestionSchema(codes, steps) {
  const questionCodes = codes.filter((c) => c.scope !== 'step');
  const stepCodes = codes.filter((c) => c.scope === 'step');
  const properties = {};
  if (stepCodes.length && steps.length) {
    const stepProps = {};
    for (const n of steps) stepProps[stepProp(n)] = objectSchema(stepCodes);
    properties.steps = { type: 'object', properties: stepProps, required: Object.keys(stepProps), additionalProperties: false };
  }
  if (questionCodes.length) properties.question = objectSchema(questionCodes);
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

function describeCode(code) {
  const lines = [`- ${code.key} ("${code.label}"), ${code.type === 'multi' ? 'choose any that apply' : code.type === 'single' ? 'choose one' : code.type}`];
  if (code.definition) lines.push(`  Definition: ${code.definition}`);
  for (const o of code.options || []) lines.push(`  * ${o.value}: ${o.label}${o.description ? ` - ${o.description}` : ''}`);
  if (code.examples) lines.push(`  Examples: ${code.examples}`);
  if (code.nonExamples) lines.push(`  Not this code: ${code.nonExamples}`);
  return lines.join('\n');
}

/** The codebook as text, for the system prompt (stable across units, so it caches). */
function codebookText(codes) {
  const questionCodes = codes.filter((c) => c.scope !== 'step');
  const stepCodes = codes.filter((c) => c.scope === 'step');
  const parts = ['# Codebook'];
  if (stepCodes.length) parts.push('## Codes for each changed answer (step)', ...stepCodes.map(describeCode));
  if (questionCodes.length) parts.push('## Codes for the whole question', ...questionCodes.map(describeCode));
  return parts.join('\n\n');
}

const block = (label, text) => (text != null && String(text).trim() !== '' ? `${label}:\n${String(text).trim()}` : null);

/** The unit as text: question, roster, and each submit with who made it. */
function unitText(record, focusStep = null) {
  const history = Array.isArray(record?.history) ? record.history : [];
  const roster = rosterOf(record);
  const letters = new Map(roster.map((m) => [m.studentId, m]));
  const steps = codableSteps(record, focusStep);
  const codable = new Set(steps);

  const parts = [];
  if (record?.activity_title || record?.activity) parts.push(`Activity: ${record.activity_title || record.activity}`);
  parts.push(block('Text before the question (coLearn markup)', record?.question_group_context));
  parts.push(block('Question (coLearn markup; answer-key tags such as \\sampleresponses were hidden from students)', record?.question_markup));
  if (roster.length) {
    parts.push(`Group:\n${roster.map((m) => `- Student ${m.letter}${m.roleLabel ? ` (${m.roleLabel})` : ''}: ${m.submits} submit${m.submits === 1 ? '' : 's'}`).join('\n')}`);
  }
  parts.push(`Steps to code: ${steps.length ? steps.map(stepProp).join(', ') : 'none'}`);

  history.forEach((step, i) => {
    const n = i + 1;
    const who = letters.get(String(step?.submitted_by || ''));
    const head = `## Step ${n}${codable.has(n) ? ` (${stepProp(n)}, code this)` : ''}: submitted by ${who ? `Student ${who.letter}` : 'unknown'}`
      + (step?.seconds_since_previous != null ? `, ${step.seconds_since_previous} s after the previous submit` : '');
    const lines = [head];
    if (step?.answer_changed === false) lines.push('Same answer as before, resubmitted.');
    else {
      lines.push(block('Answer', step?.answer_text));
      lines.push(block('Code', step?.answer_code));
      lines.push(block('Program output', step?.program_output));
    }
    if (step?.ai_decision) lines.push(`coLearn AI: ${step.ai_decision === 'rejected' ? 'sent back' : step.ai_decision}`);
    lines.push(block('coLearn AI feedback', step?.ai_feedback));
    parts.push(lines.filter(Boolean).join('\n'));
  });
  if (!history.length) parts.push('No submits in this record.');
  return parts.filter(Boolean).join('\n\n');
}

/** Everything the API call needs. */
function buildSuggestionRequest(record, codes, focusStep = null) {
  const steps = codableSteps(record, focusStep);
  const stepCodes = codes.filter((c) => c.scope === 'step');
  return {
    steps: stepCodes.length ? steps : [],
    system: `${SYSTEM}\n\n${codebookText(codes)}`,
    user: unitText(record, focusStep),
    schema: suggestionSchema(codes, stepCodes.length ? steps : []),
  };
}

const pick = (codes, input) => {
  const out = {};
  for (const code of codes) if (input?.[code.key] != null) out[code.key] = input[code.key];
  return out;
};

/**
 * The AI's answer as coding values (same shape a coder saves) plus its reasons.
 * @returns {{ values: object, reasons: { question: string, steps: object } }}
 */
function readSuggestion(parsed, codes, steps) {
  const questionCodes = codes.filter((c) => c.scope !== 'step');
  const stepCodes = codes.filter((c) => c.scope === 'step');
  const values = pick(questionCodes, parsed?.question);
  const reasons = { question: String(parsed?.question?.why || ''), steps: {} };
  const coded = {};
  for (const n of steps) {
    const answer = parsed?.steps?.[stepProp(n)];
    if (!answer) continue;
    const v = pick(stepCodes, answer);
    if (Object.keys(v).length) coded[String(n)] = v;
    if (answer.why) reasons.steps[String(n)] = String(answer.why);
  }
  if (Object.keys(coded).length) values[STEPS_KEY] = coded;
  return { values, reasons };
}

module.exports = { buildSuggestionRequest, readSuggestion, suggestionSchema, codebookText, unitText };
