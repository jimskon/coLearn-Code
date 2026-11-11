'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { validateCodes } = require('../codebooks/service');

const revisionType = {
  key: 'revision_type', label: 'Revision type', type: 'single', required: true,
  options: [{ value: 'surface', label: 'Surface edit' }, { value: 'concept', label: 'Added a concept' }],
};

test('valid codes are normalized and ordered', () => {
  const { codes, errors } = validateCodes([revisionType, { key: 'addressed_feedback', label: 'Addressed the feedback', type: 'boolean' }]);
  assert.deepEqual(errors, []);
  assert.equal(codes[0].sortOrder, 0);
  assert.equal(codes[1].sortOrder, 1);
  assert.equal(codes[1].options, null);
  assert.equal(codes[0].options[0].description, null);
});

test('bad keys, duplicate keys, missing labels, and short option lists are reported', () => {
  const { errors } = validateCodes([
    { key: 'Bad Key', label: 'x', type: 'text' },
    { key: 'dup', label: 'a', type: 'text' },
    { key: 'dup', label: '', type: 'text' },
    { key: 'one_option', label: 'One', type: 'single', options: [{ value: 'a' }] },
    { key: 'what', label: 'What', type: 'rating' },
  ]);
  assert.equal(errors.length, 5);
  assert.match(errors.join('\n'), /key must start with a letter/);
  assert.match(errors.join('\n'), /used twice/);
  assert.match(errors.join('\n'), /label is required/);
  assert.match(errors.join('\n'), /at least two options/);
  assert.match(errors.join('\n'), /type must be one of/);
});

test('codes must be a list', () => {
  assert.deepEqual(validateCodes('nope').errors, ['Codes must be a list']);
});
