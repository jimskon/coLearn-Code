import React from 'react';
import { Table } from 'react-bootstrap';
import { parseMarkup } from '../utils/markup';

/** coLearn activity markup shown as readable blocks. Answer-key parts appear only with showKey. */
export default function MarkupView({ source, showKey = false, emptyText = 'No markup in the export.' }) {
  const blocks = React.useMemo(() => parseMarkup(source), [source]);
  const visible = blocks.filter((b) => showKey || !b.key);
  if (!visible.length) return <div className="text-muted small">{emptyText}</div>;
  return (
    <div className="markup-view">
      {visible.map((b, i) => {
        if (b.kind === 'code') {
          return (
            <div key={i}>
              {b.title ? <div className="small text-muted">{b.title}</div> : null}
              <pre className="code-block"><code>{b.text}</code></pre>
            </div>
          );
        }
        if (b.kind === 'table') return <MarkupTable key={i} title={b.title} rows={b.rows} />;
        if (b.kind === 'choices') {
          return <ul key={i} className="markup-choices">{b.items.map((item, j) => <li key={j}>{item}</li>)}</ul>;
        }
        if (b.kind === 'tag') {
          if (b.tag === 'question') return <div key={i} className="markup-question pre-wrap">{b.text}</div>;
          return (
            <div key={i} className={`markup-tag markup-${b.tag} ${b.key ? 'markup-key' : ''}`}>
              <span className="markup-label">{b.label}</span> <span className="pre-wrap">{b.text}</span>
            </div>
          );
        }
        return <div key={i} className="markup-text">{b.text}</div>;
      })}
    </div>
  );
}

export function MarkupTable({ title, rows }) {
  const [head, ...body] = rows;
  return (
    <div className="mb-2">
      {title ? <div className="small fw-semibold">{title}</div> : null}
      <Table size="sm" bordered className="markup-table mb-0">
        {head ? <thead><tr>{head.map((c, j) => <th key={j}>{c}</th>)}</tr></thead> : null}
        <tbody>
          {body.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c || <span className="text-muted">·</span>}</td>)}</tr>)}
        </tbody>
      </Table>
    </div>
  );
}
