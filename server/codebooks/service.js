'use strict';

// Pure codebook rules (unit-tested without a database).

const CODE_TYPES = ['single', 'multi', 'boolean', 'text'];
// question: one value for the whole unit. step: one value for each changed answer.
const CODE_SCOPES = ['question', 'step'];
const KEY_PATTERN = /^[a-z][a-z0-9_]{0,59}$/;

const text = (v) => (v == null ? null : String(v).trim() || null);

/**
 * Checks and normalizes a full list of codes for a version.
 * @returns {{ codes: Array, errors: string[] }}
 */
function validateCodes(input) {
  const errors = [];
  if (!Array.isArray(input)) return { codes: [], errors: ['Codes must be a list'] };
  const seen = new Set();
  const codes = input.map((raw, index) => {
    const where = `Code ${index + 1}`;
    const key = String(raw?.key ?? raw?.codeKey ?? '').trim();
    const label = String(raw?.label ?? '').trim();
    const type = String(raw?.type ?? '');
    if (!KEY_PATTERN.test(key)) errors.push(`${where}: key must start with a letter and use only a-z, 0-9 and _ (e.g. revision_type)`);
    else if (seen.has(key)) errors.push(`${where}: key "${key}" is used twice`);
    seen.add(key);
    if (!label) errors.push(`${where}: label is required`);
    if (!CODE_TYPES.includes(type)) errors.push(`${where}: type must be one of ${CODE_TYPES.join(', ')}`);
    const scope = raw?.scope == null || raw.scope === '' ? 'question' : String(raw.scope);
    if (!CODE_SCOPES.includes(scope)) errors.push(`${where}: scope must be one of ${CODE_SCOPES.join(', ')}`);

    let options = null;
    if (type === 'single' || type === 'multi') {
      const list = Array.isArray(raw?.options) ? raw.options : [];
      const values = new Set();
      options = list.map((o, i) => {
        const value = String(o?.value ?? '').trim();
        const optionLabel = String(o?.label ?? '').trim() || value;
        if (!value) errors.push(`${where}, option ${i + 1}: value is required`);
        else if (values.has(value)) errors.push(`${where}: option value "${value}" is used twice`);
        values.add(value);
        return { value, label: optionLabel, description: text(o?.description) };
      });
      if (options.length < 2) errors.push(`${where}: a ${type === 'single' ? 'pick-one' : 'pick-several'} code needs at least two options`);
    }

    return {
      key,
      label,
      type,
      scope,
      definition: text(raw?.definition),
      examples: text(raw?.examples),
      nonExamples: text(raw?.nonExamples),
      options,
      required: !!raw?.required,
      sortOrder: index,
    };
  });
  return { codes, errors };
}

/** Database row -> API shape. */
function codeFromRow(row, parseJson) {
  return {
    id: row.id,
    key: row.code_key,
    label: row.label,
    type: row.type,
    scope: row.scope || 'question',
    definition: row.definition,
    examples: row.examples,
    nonExamples: row.non_examples,
    options: parseJson(row.options, null),
    required: !!row.required,
    sortOrder: row.sort_order,
  };
}

module.exports = { CODE_TYPES, CODE_SCOPES, KEY_PATTERN, validateCodes, codeFromRow };
