'use strict';

// Study-level permissions. Admins can do anything; otherwise a user must be a
// member of the study, and leads can change it. Controllers resolve the study
// id from whatever they were given (study, codebook, dataset, unit) and call
// these before acting.
const db = require('../db');
const { forbidden, notFound } = require('../utils/httpError');

async function studyRole(user, studyId) {
  const [[study]] = await db.query('SELECT id, name, status FROM studies WHERE id = ?', [studyId]);
  if (!study) throw notFound('Study not found');
  if (user.role === 'admin') return { study, role: 'lead' };
  const [[member]] = await db.query('SELECT role FROM study_members WHERE study_id = ? AND user_id = ?', [studyId, user.id]);
  return { study, role: member?.role ?? null };
}

/** Any member (or admin). Returns { study, role }. */
async function assertMember(user, studyId) {
  const access = await studyRole(user, studyId);
  if (!access.role) throw forbidden('You are not a member of this study');
  return access;
}

/** A lead of the study (or admin). */
async function assertLead(user, studyId) {
  const access = await studyRole(user, studyId);
  if (access.role !== 'lead') throw forbidden('Only study leads can do this');
  return access;
}

module.exports = { studyRole, assertMember, assertLead };
