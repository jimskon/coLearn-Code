// Turns coLearn activity markup into display blocks: code blocks, labelled
// tag lines (\question{...}, \sampleresponses{...}), and plain text.
// A reading aid for coders, not a full renderer.

const CODE_OPEN = /^\\(python|pythonremote|cpp|c|java|javascript|html|sql)\s*$/i;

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
  multiplechoice: 'Multiple choice',
  choice: 'Choice',
};
const HIDDEN_TAGS = new Set(['endquestion', 'endquestiongroup', 'endmultiplechoice', 'textresponse', 'responsemode', 'aimode', 'mode', 'language', 'studentlevel']);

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

/** @returns {Array<{kind:'code', lang, text} | {kind:'tag', tag, label, text} | {kind:'text', text}>} */
export function parseMarkup(source) {
  const lines = String(source ?? '').split(/\r?\n/);
  const blocks = [];
  let code = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (code) {
      if (new RegExp(`^\\\\end${code.lang}\\s*$`, 'i').test(trimmed)) { blocks.push(code); code = null; } else code.text += (code.text ? '\n' : '') + line;
      continue;
    }
    const open = CODE_OPEN.exec(trimmed);
    if (open) { code = { kind: 'code', lang: open[1].toLowerCase(), text: '' }; continue; }
    const tag = /^\\([a-zA-Z]+)\*?(.*)$/.exec(trimmed);
    if (tag) {
      const name = tag[1].toLowerCase();
      if (HIDDEN_TAGS.has(name)) continue;
      const args = braceArgs(tag[2]);
      blocks.push({ kind: 'tag', tag: name, label: TAG_LABELS[name] || name, text: args.filter(Boolean).join(' · ') });
      continue;
    }
    if (!trimmed && blocks[blocks.length - 1]?.kind === 'text' && !blocks[blocks.length - 1].text.trim()) continue;
    const last = blocks[blocks.length - 1];
    if (last?.kind === 'text') last.text += `\n${line}`;
    else blocks.push({ kind: 'text', text: line });
  }
  if (code) blocks.push(code);
  return blocks.filter((b) => b.kind !== 'text' || b.text.trim());
}
