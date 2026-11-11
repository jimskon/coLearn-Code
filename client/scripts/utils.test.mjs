import assert from 'node:assert/strict';
import test from 'node:test';
import { wordDiff } from '../src/utils/diff.js';
import { parseMarkup } from '../src/utils/markup.js';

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
