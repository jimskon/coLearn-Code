import React from 'react';
import { parseMarkup } from '../utils/markup';

/** coLearn activity markup shown as readable blocks. */
export default function MarkupView({ source, emptyText = 'No markup in the export.' }) {
  const blocks = React.useMemo(() => parseMarkup(source), [source]);
  if (!blocks.length) return <div className="text-muted small">{emptyText}</div>;
  return (
    <div className="markup-view">
      {blocks.map((b, i) => {
        if (b.kind === 'code') return <pre key={i} className="code-block"><code>{b.text}</code></pre>;
        if (b.kind === 'tag') {
          return (
            <div key={i} className={`markup-tag markup-${b.tag}`}>
              <span className="markup-label">{b.label}</span> {b.text}
            </div>
          );
        }
        return <div key={i} className="markup-text">{b.text}</div>;
      })}
    </div>
  );
}
