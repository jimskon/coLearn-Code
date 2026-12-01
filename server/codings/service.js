'use strict';

// Pure checks of a coding against its codebook version (unit-tested).
//
// A coding's values hold the whole-unit codes at the top level and, when the
// codebook has step codes, one object per coded step under STEPS_KEY:
//   { collaboration: 'single_carrier', _steps: { '1': { ai_feedback: 'targeted_hint' }, '3': {...} } }
// STEPS_KEY cannot clash with a code key (keys start with a letter).

const STEPS_KEY = '_steps';

const isEmpty = (raw) => raw == null || raw === '' || (Array.isArray(raw) && !raw.length);
const asObject = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Checks one set of values against codes. Bad values are errors. */
function checkSet(codes, input, { allowIncomplete, where = '' }) {
  const errors = [];
  const out = {};
  const prefix = where ? `${where}: ` : '';
  for (const code of codes) {
    const raw = input[code.key];
    if (isEmpty(raw)) {
      if (code.required && !allowIncomplete) errors.push(`${prefix}${code.label} is required`);
      continue;
    }
    const allowed = new Set((code.options || []).map((o) => o.value));
    switch (code.type) {
      case 'single':
        if (typeof raw !== 'string' || !allowed.has(raw)) errors.push(`${prefix}${code.label}: "${raw}" is not one of its options`);
        else out[code.key] = raw;
        break;
      case 'multi': {
        const list = Array.isArray(raw) ? raw.map(String) : null;
        if (!list) errors.push(`${prefix}${code.label}: expected a list`);
        else if (list.some((v) => !allowed.has(v))) errors.push(`${prefix}${code.label}: contains a value that is not one of its options`);
        else out[code.key] = [...new Set(list)].sort((a, b) => [...allowed].indexOf(a) - [...allowed].indexOf(b));
        break;
      }
      case 'boolean':
        if (typeof raw !== 'boolean') errors.push(`${prefix}${code.label}: expected yes or no`);
        else out[code.key] = raw;
        break;
      case 'text':
        out[code.key] = String(raw).slice(0, 5000);
        break;
      default:
        errors.push(`${prefix}${code.label}: unknown code type`);
    }
  }
  return { out, errors };
}

/**
 * @param {Array} codes  codebook version codes ({ key, label, type, scope, options, required })
 * @param {object} values  whole-unit values, plus per-step values under _steps
 * @param {{ allowIncomplete?: boolean, steps?: number[] }} options
 *   allowIncomplete: flagged codings may leave required codes empty
 *   steps: the unit's codable steps (step codes are given only for these)
 * @returns {{ values: object, errors: string[] }}
 */
function validateValues(codes, values, { allowIncomplete = false, steps = [] } = {}) {
  const input = asObject(values);
  const questionCodes = codes.filter((c) => (c.scope || 'question') !== 'step');
  const stepCodes = codes.filter((c) => c.scope === 'step');
  const errors = [];

  const questionKeys = new Set(questionCodes.map((c) => c.key));
  const stepKeys = new Set(stepCodes.map((c) => c.key));
  for (const key of Object.keys(input)) {
    if (key === STEPS_KEY || questionKeys.has(key)) continue;
    errors.push(stepKeys.has(key) ? `"${key}" is coded for each answer, not for the whole question` : `Unknown code "${key}"`);
  }

  const top = checkSet(questionCodes, input, { allowIncomplete });
  errors.push(...top.errors);
  const result = { ...top.out };

  const stepInput = asObject(input[STEPS_KEY]);
  if (!stepCodes.length) {
    if (Object.keys(stepInput).length) errors.push('This codebook has no codes for individual answers');
    return { values: result, errors };
  }
  const allowedSteps = new Set(steps.map(String));
  for (const [key, stepValues] of Object.entries(stepInput)) {
    if (!allowedSteps.has(key)) { errors.push(`Step ${key} cannot be coded in this unit`); continue; }
    for (const k of Object.keys(asObject(stepValues))) {
      if (!stepKeys.has(k)) errors.push(`Step ${key}: unknown code "${k}"`);
    }
  }
  const coded = {};
  for (const step of steps) {
    const checked = checkSet(stepCodes, asObject(stepInput[String(step)]), { allowIncomplete, where: `Step ${step}` });
    errors.push(...checked.errors);
    if (Object.keys(checked.out).length) coded[String(step)] = checked.out;
  }
  if (Object.keys(coded).length) result[STEPS_KEY] = coded;
  return { values: result, errors };
}

module.exports = { STEPS_KEY, validateValues };
