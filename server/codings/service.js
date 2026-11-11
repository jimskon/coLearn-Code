'use strict';

// Pure checks of a coding against its codebook version (unit-tested).

/**
 * @param {Array} codes  codebook version codes ({ key, label, type, options, required })
 * @param {object} values  { [codeKey]: value }
 * @param {{ allowIncomplete?: boolean }} options  flagged codings may leave required codes empty
 * @returns {{ values: object, errors: string[] }}
 */
function validateValues(codes, values, { allowIncomplete = false } = {}) {
  const errors = [];
  const out = {};
  const input = values && typeof values === 'object' && !Array.isArray(values) ? values : {};
  const known = new Set(codes.map((c) => c.key));
  for (const key of Object.keys(input)) {
    if (!known.has(key)) errors.push(`Unknown code "${key}"`);
  }

  for (const code of codes) {
    const raw = input[code.key];
    const empty = raw == null || raw === '' || (Array.isArray(raw) && !raw.length);
    if (empty) {
      if (code.required && !allowIncomplete) errors.push(`${code.label} is required`);
      continue;
    }
    const allowed = new Set((code.options || []).map((o) => o.value));
    switch (code.type) {
      case 'single':
        if (typeof raw !== 'string' || !allowed.has(raw)) errors.push(`${code.label}: "${raw}" is not one of its options`);
        else out[code.key] = raw;
        break;
      case 'multi': {
        const list = Array.isArray(raw) ? raw.map(String) : null;
        if (!list) errors.push(`${code.label}: expected a list`);
        else if (list.some((v) => !allowed.has(v))) errors.push(`${code.label}: contains a value that is not one of its options`);
        else out[code.key] = [...new Set(list)].sort((a, b) => [...allowed].indexOf(a) - [...allowed].indexOf(b));
        break;
      }
      case 'boolean':
        if (typeof raw !== 'boolean') errors.push(`${code.label}: expected yes or no`);
        else out[code.key] = raw;
        break;
      case 'text':
        out[code.key] = String(raw).slice(0, 5000);
        break;
      default:
        errors.push(`${code.label}: unknown code type`);
    }
  }
  return { values: out, errors };
}

module.exports = { validateValues };
