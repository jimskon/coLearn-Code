import React from 'react';
import { answerPlain, parseAnswer } from '../utils/markup';
import { MarkupTable } from './MarkupView';
import DiffView from './DiffView';

/** A submitted answer: tables drawn as tables, or, with `before`, the words that changed. */
export default function AnswerView({ text, before = null }) {
  const blocks = React.useMemo(() => parseAnswer(text), [text]);
  if (before != null) return <DiffView before={answerPlain(before)} after={answerPlain(text)} />;
  if (!blocks.length) return <div className="answer-text text-muted fst-italic">(empty)</div>;
  return (
    <div className="answer-text">
      {blocks.map((b, i) => {
        if (b.kind === 'table') return <MarkupTable key={i} rows={b.rows} />;
        if (b.kind === 'heading') return <div key={i} className="fw-semibold">{b.text}</div>;
        return <div key={i} className="pre-wrap">{b.text}</div>;
      })}
    </div>
  );
}
