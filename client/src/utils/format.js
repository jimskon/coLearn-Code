export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatSeconds(seconds) {
  if (seconds == null || !Number.isFinite(Number(seconds))) return '';
  const s = Math.round(Number(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export const OUTCOME_LABELS = {
  ai_accepted: 'Accepted by AI',
  continued: 'Skipped with Continue',
  instructor_advanced: 'Advanced by instructor',
  advanced_other: 'Advanced',
  unresolved: 'Unresolved',
  not_attempted: 'Not attempted',
};
