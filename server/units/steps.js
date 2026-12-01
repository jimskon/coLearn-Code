'use strict';

// Pure helpers for a unit's history (unit-tested): who is in the group, and
// which steps can be coded one by one.

const ROLE_LABELS = { facilitator: 'Facilitator', analyst: 'Analyst', qc: 'Quality control', spokesperson: 'Spokesperson' };

const letterFor = (index) => (index < 26 ? String.fromCharCode(65 + index) : `S${index + 1}`);

/**
 * Group members as letters: A, B, C... in order of first submit, then members
 * who never submitted this question. Roles come from the export's group_members.
 * @returns {Array<{ letter, studentId, role, roleLabel, submits }>}
 */
function rosterOf(record) {
  const history = Array.isArray(record?.history) ? record.history : [];
  const members = Array.isArray(record?.group_members) ? record.group_members : [];
  const roleOf = new Map(members.map((m) => [String(m.student_id), m.role || null]));
  const submits = new Map();
  const order = [];
  for (const step of history) {
    const id = step?.submitted_by ? String(step.submitted_by) : null;
    if (!id) continue;
    if (!submits.has(id)) { submits.set(id, 0); order.push(id); }
    submits.set(id, submits.get(id) + 1);
  }
  for (const m of members) {
    const id = String(m.student_id);
    if (!submits.has(id)) { submits.set(id, 0); order.push(id); }
  }
  return order.map((studentId, i) => {
    const role = roleOf.get(studentId) ?? null;
    return { letter: letterFor(i), studentId, role, roleLabel: role ? ROLE_LABELS[role] || role : null, submits: submits.get(studentId) };
  });
}

/**
 * Steps (1-based positions in history) that get their own codes: every step
 * whose answer changed, or only the focus step of a single-step unit.
 */
function codableSteps(record, focusStep = null) {
  const history = Array.isArray(record?.history) ? record.history : [];
  if (focusStep) return focusStep >= 1 && focusStep <= history.length ? [focusStep] : [];
  const out = [];
  history.forEach((step, i) => { if (step?.answer_changed !== false) out.push(i + 1); });
  return out;
}

/** One description per codable step, for exports: step, version, and who submitted it. */
function stepDetails(record, focusStep = null) {
  const history = Array.isArray(record?.history) ? record.history : [];
  const letters = new Map(rosterOf(record).map((m) => [m.studentId, m]));
  return codableSteps(record, focusStep).map((n) => {
    const step = history[n - 1] || {};
    const who = letters.get(String(step.submitted_by || '')) || null;
    return {
      step: n,
      version: step.version ?? null,
      letter: who?.letter ?? '',
      studentId: who?.studentId ?? '',
      role: who?.role ?? '',
      aiDecision: step.ai_decision ?? '',
    };
  });
}

module.exports = { ROLE_LABELS, rosterOf, codableSteps, stepDetails };
