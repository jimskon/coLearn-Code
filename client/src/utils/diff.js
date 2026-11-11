// Word-level difference between two answers, for showing what a revision
// changed. Longest-common-subsequence on words (whitespace kept as tokens).

const MAX_CELLS = 4_000_000; // beyond this, show a whole replacement

const tokenize = (text) => String(text ?? '').split(/(\s+)/).filter((t) => t !== '');

function merge(parts) {
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && last.type === p.type) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}

/** @returns {Array<{type: 'same'|'add'|'del', text: string}>} */
export function wordDiff(before, after) {
  const a = tokenize(before);
  const b = tokenize(after);
  if (!a.length && !b.length) return [];
  if (a.length * b.length > MAX_CELLS) {
    return merge([...(a.length ? [{ type: 'del', text: a.join('') }] : []), ...(b.length ? [{ type: 'add', text: b.join('') }] : [])]);
  }
  // lcs[i][j] = length of the LCS of a[i..] and b[j..]
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const parts = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { parts.push({ type: 'same', text: a[i] }); i += 1; j += 1; }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) { parts.push({ type: 'del', text: a[i] }); i += 1; }
    else { parts.push({ type: 'add', text: b[j] }); j += 1; }
  }
  while (i < a.length) parts.push({ type: 'del', text: a[i++] });
  while (j < b.length) parts.push({ type: 'add', text: b[j++] });
  return merge(parts);
}
