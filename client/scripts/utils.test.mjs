import assert from 'node:assert/strict';
import test from 'node:test';
import { wordDiff } from '../src/utils/diff.js';
import { answerPlain, parseAnswer, parseMarkup } from '../src/utils/markup.js';

test('wordDiff marks added and removed words', () => {
  const parts = wordDiff('the loop runs twice', 'the loop runs three times');
  assert.equal(parts.map((p) => p.text).join(''), 'the loop runs twicethree times');
  assert.deepEqual(parts.filter((p) => p.type !== 'same').map((p) => [p.type, p.text]), [['del', 'twice'], ['add', 'three times']]);
  assert.deepEqual(wordDiff('same', 'same'), [{ type: 'same', text: 'same' }]);
  assert.deepEqual(wordDiff('', ''), []);
});

test('parseMarkup: code blocks, labelled tags, hidden tags, and text', () => {
  const blocks = parseMarkup([
    '\\question{What does this print?}',
    '\\python',
    'for i in range(2):',
    '    print(i)',
    '\\endpython',
    '\\textresponse{3}',
    '\\sampleresponses{0 then 1}',
    'Some explanation',
    '\\endquestion',
  ].join('\n'));
  assert.deepEqual(blocks.map((b) => b.kind), ['tag', 'code', 'tag', 'text']);
  assert.equal(blocks[0].label, 'Question');
  assert.equal(blocks[0].text, 'What does this print?');
  assert.equal(blocks[1].text, 'for i in range(2):\n    print(i)');
  assert.equal(blocks[2].label, 'Sample response');
});

test('parseMarkup keeps nested braces inside a tag', () => {
  const [b] = parseMarkup('\\question{Use {} for a dict}');
  assert.equal(b.text, 'Use {} for a dict');
});

test('parseMarkup: tables, choices, display code, answer-key tags, inline commands', () => {
  const blocks = parseMarkup([
    '\\question{Which \\textbf{loop} runs?}',
    '\\cppdisplay',
    'int x;',
    '\\endcpp',
    '\\table{Test it}',
    '\\row \\textbf{grade} & \\textbf{Letter}',
    '\\row 59 & \\tresponse',
    '\\endtable',
    '\\multiplechoice{B}',
    '\\choice{A}',
    '\\choice{B}',
    '\\endmultiplechoice',
    '\\score{1,response}',
    '1: Selects B',
    '\\endscore',
    '\\feedbackprompt{Require B.}',
  ].join('\n'));
  assert.deepEqual(blocks.map((b) => b.kind), ['tag', 'code', 'table', 'tag', 'choices', 'tag', 'tag']);
  assert.equal(blocks[0].text, 'Which loop runs?');
  assert.equal(blocks[1].lang, 'cpp');
  assert.deepEqual(blocks[2].rows, [['grade', 'Letter'], ['59', '']]);
  assert.deepEqual(blocks[4].items, ['A', 'B']);
  assert.ok(blocks[3].key && blocks[5].key && blocks[6].key);
  assert.equal(blocks[5].text, '1: Selects B');
});

test('parseMarkup: a \\text tag spread over several lines is one text block', () => {
  const blocks = parseMarkup('\\text{First line\n\nsecond line}\n\\question{Q}');
  assert.deepEqual(blocks.map((b) => b.kind), ['text', 'tag']);
  assert.match(blocks[0].text, /First line\n\nsecond line/);
});

test('parseAnswer: markdown tables and headings, HTML tags removed', () => {
  const blocks = parseAnswer('### Test the boundaries\n\n| <strong>grade</strong> | <strong>Letter</strong> |\n| --- |--- |\n| 59 | F |\nThe letter changes at 60.');
  assert.deepEqual(blocks.map((b) => b.kind), ['heading', 'table', 'text']);
  assert.deepEqual(blocks[1].rows, [['grade', 'Letter'], ['59', 'F']]);
  assert.equal(answerPlain('| a | b |\n| --- | --- |\n| 1 | 2 |'), 'a · b\n1 · 2');
});
