'use strict';

/** Parses a JSON column (MariaDB returns JSON as text); objects pass through. */
function parseJson(value, fallback = null) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

module.exports = { parseJson };
