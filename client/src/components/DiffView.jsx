import React from 'react';
import { wordDiff } from '../utils/diff';

/** Inline word difference: removed text struck through, added text highlighted. */
export default function DiffView({ before, after, code = false }) {
  const parts = React.useMemo(() => wordDiff(before, after), [before, after]);
  const Tag = code ? 'pre' : 'div';
  return (
    <Tag className={code ? 'code-block diff' : 'answer-text diff'}>
      {parts.map((p, i) => <span key={i} className={`diff-${p.type}`}>{p.text}</span>)}
    </Tag>
  );
}
