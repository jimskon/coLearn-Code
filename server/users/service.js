'use strict';

// Pure rules for accounts (unit-tested without a database).

const ROLES = ['admin', 'researcher'];
const MIN_PASSWORD = 10;

/** Returns a problem message, or null if the password is acceptable. */
function validatePassword(password) {
  const p = String(password || '');
  if (p.length < MIN_PASSWORD) return `Passwords need at least ${MIN_PASSWORD} characters`;
  if (p.length > 200) return 'Password is too long';
  return null;
}

/** Normalizes and checks a new or edited user. Returns { value, errors }. */
function validateUserInput(input, { requirePassword = false } = {}) {
  const errors = [];
  const value = {};
  if (input.name !== undefined || requirePassword) {
    value.name = String(input.name || '').trim();
    if (!value.name) errors.push('Name is required');
  }
  if (input.email !== undefined || requirePassword) {
    value.email = String(input.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) errors.push('A valid email is required');
  }
  if (input.role !== undefined) {
    value.role = String(input.role);
    if (!ROLES.includes(value.role)) errors.push(`Role must be one of: ${ROLES.join(', ')}`);
  }
  if (input.active !== undefined) value.active = input.active ? 1 : 0;
  if (input.password !== undefined || requirePassword) {
    const problem = validatePassword(input.password);
    if (problem) errors.push(problem);
    else value.password = String(input.password);
  }
  return { value, errors };
}

module.exports = { ROLES, MIN_PASSWORD, validatePassword, validateUserInput };
