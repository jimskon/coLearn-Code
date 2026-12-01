// Turns coLearn activity markup into display blocks for coders: code blocks,
// tables, choices, labelled tag lines (\question{...}), and plain text.
// Answer-key tags (sample response, feedback prompt, score, ...) are marked
// `key: true` so the view can hide them. A reading aid, not a full renderer.

const CODE_OPEN = /^\\(python|pythonremote|pythondisplay|cpp|cppdisplay|c|java|javascript|html|sql)(\{[^}]*\})?\s*$/i;
const codeBase = (lang) => lang.toLowerCase().replace(/(remote|display)$/, '');

const TAG_LABELS = {
  title: 'Title',
  section: 'Section',
  questiongroup: 'Question group',
  question: 'Question',
  sampleresponses: 'Sample response',
  feedbackprompt: 'Feedback prompt',
  followupprompt: 'Follow-up prompt',
  questiontype: 'Question type',
  info: 'Info',
  multiplechoice: 'Correct choice',
  score: 'Score',
};
const KEY_TAGS = new Set(['sampleresponses', 'feedbackprompt', 'followupprompt', 'questiontype', 'multiplechoice', 'score']);
const HIDDEN_TAGS = new Set([
  'endquestion', 'endquestiongroup', 'endmultiplechoice', 'textresponse', 'responsemode', 'aimode', 'mode',
  'language', 'studentlevel', 'retries', 'name', 'activitycontext', 'aicodeguidance', 'begin', 'end',
]);
const TEXT_TAGS = new Set(['text', 'textbf', 'item']);

/** Inline formatting commands reduced to their text; \\ becomes a line break. */
export function inlineText(text) {
  let s = String(text ?? '');
  for (let i = 0; i < 3; i += 1) s = s.replace(/\\(textbf|textit|texttt|emph|underline)\{([^{}]*)\}/g, '$2');
  return s.replace(/\\\\/g, '\n').replace(/\\item\s*/g, '• ');
}

function braceArgs(rest) {
  const args = [];
  let depth = 0;
  let current = '';
  for (const ch of rest) {
    if (ch === '{') {
      if (depth > 0) current += ch;
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) { args.push(current); current = ''; } else current += ch;
    } else if (depth > 0) current += ch;
  }
  if (depth > 0 && current) args.push(current); // unclosed: keep what we have
  return args;
}

const balance = (s) => [...s].reduce((d, ch) => d + (ch === '{' ? 1 : ch === '}' ? -1 : 0), 0);

/**
 * @returns {Array<
 *   {kind:'code', lang, title?, text} | {kind:'table', title, rows: string[][]} |
 *   {kind:'choices', items: string[]} | {kind:'tag', tag, label, text, key?} | {kind:'text', text}>}
 */
export function parseMarkup(source) {
  const lines = String(source ?? '').split(/\r?\n/);
  const blocks = [];
  let code = null;
  let table = null;
  let score = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (code) {
      if (new RegExp(`^\\\\end${code.end}\\s*$`, 'i').test(trimmed)) { blocks.push(code); code = null; } else code.text += (code.text ? '\n' : '') + line;
      continue;
    }
    if (score) {
      if (/^\\endscore\s*$/i.test(trimmed)) { blocks.push(score); score = null; } else if (trimmed) score.text += (score.text ? '\n' : '') + trimmed;
      continue;
    }
    const open = CODE_OPEN.exec(trimmed);
    if (open) { code = { kind: 'code', lang: codeBase(open[1]), end: codeBase(open[1]), text: '' }; continue; }
    const file = /^\\file\{([^}]*)\}\s*$/.exec(trimmed);
    if (file) { code = { kind: 'code', lang: 'text', end: 'file', title: file[1].split(',')[0].trim(), text: '' }; continue; }

    const tag = /^\\([a-zA-Z]+)\*?(.*)$/.exec(trimmed);
    if (tag) {
      const name = tag[1].toLowerCase();
      // A tag whose braces close on a later line takes those lines with it.
      let rest = tag[2];
      while (balance(rest) > 0 && i + 1 < lines.length) { i += 1; rest += `\n${lines[i]}`; }
      if (name === 'table') { table = { kind: 'table', title: inlineText(braceArgs(rest)[0] || ''), rows: [] }; continue; }
      if (name === 'row') {
        const cells = rest.trim().split('&').map((c) => (/^\\tresponse\s*$/.test(c.trim()) ? '' : inlineText(c.trim())));
        if (table) table.rows.push(cells); else blocks.push({ kind: 'text', text: cells.join(' · ') });
        continue;
      }
      if (name === 'endtable') { if (table) blocks.push(table); table = null; continue; }
      if (name === 'score') { score = { kind: 'tag', tag: 'score', label: TAG_LABELS.score, text: '', key: true }; continue; }
      if (name === 'choice') {
        const text = inlineText(braceArgs(rest)[0] || '');
        const last = blocks[blocks.length - 1];
        if (last?.kind === 'choices') last.items.push(text); else blocks.push({ kind: 'choices', items: [text] });
        continue;
      }
      if (HIDDEN_TAGS.has(name)) continue;
      const args = braceArgs(rest).map(inlineText);
      if (TEXT_TAGS.has(name)) {
        const text = args.filter(Boolean).join(' ');
        if (text.trim()) blocks.push({ kind: 'text', text });
        continue;
      }
      if (name === 'multiplechoice' && !args.filter(Boolean).length) continue;
      const block = { kind: 'tag', tag: name, label: TAG_LABELS[name] || name, text: args.filter(Boolean).join(' · ') };
      if (KEY_TAGS.has(name)) block.key = true;
      blocks.push(block);
      continue;
    }
    if (!trimmed && blocks[blocks.length - 1]?.kind === 'text' && !blocks[blocks.length - 1].text.trim()) continue;
    const last = blocks[blocks.length - 1];
    if (last?.kind === 'text') last.text += `\n${inlineText(line)}`;
    else blocks.push({ kind: 'text', text: inlineText(line) });
  }
  if (table) blocks.push(table);
  if (code) blocks.push(code);
  return blocks
    .filter((b) => b.kind !== 'text' || b.text.trim())
    .map((b) => {
      if (b.kind !== 'code') return b;
      const { end, ...rest } = b;
      return rest;
    });
}

// ---- Student answers ----------------------------------------------------

const stripTags = (s) => String(s ?? '').replace(/<\/?[a-zA-Z][^>]*>/g, '');
const isSeparatorRow = (line) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line.trim());
const tableCells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => stripTags(c).trim());

/**
 * A submitted answer as display blocks: markdown-style tables (from table
 * questions), ### headings, and text. HTML tags are removed, never rendered.
 * @returns {Array<{kind:'table', rows: string[][]} | {kind:'heading', text} | {kind:'text', text}>}
 */
export function parseAnswer(text) {
  const blocks = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    const last = blocks[blocks.length - 1];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      if (isSeparatorRow(line)) continue;
      if (last?.kind === 'table') last.rows.push(tableCells(line)); else blocks.push({ kind: 'table', rows: [tableCells(line)] });
      continue;
    }
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (heading) { blocks.push({ kind: 'heading', text: stripTags(heading[1]) }); continue; }
    if (last?.kind === 'text') last.text += `\n${stripTags(line)}`;
    else blocks.push({ kind: 'text', text: stripTags(line) });
  }
  return blocks
    .map((b) => (b.kind === 'text' ? { ...b, text: b.text.replace(/^\n+|\n+$/g, '') } : b))
    .filter((b) => b.kind !== 'text' || b.text.trim());
}

/** An answer as plain text for showing word changes: tables become "a · b" lines. */
export function answerPlain(text) {
  return parseAnswer(text)
    .map((b) => (b.kind === 'table' ? b.rows.map((r) => r.join(' · ')).join('\n') : b.text))
    .join('\n');
}
