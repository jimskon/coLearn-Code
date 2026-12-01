import React from 'react';
import { Form, OverlayTrigger, Popover } from 'react-bootstrap';

function Help({ code }) {
  if (!code.definition && !code.examples && !code.nonExamples) return null;
  const popover = (
    <Popover>
      <Popover.Body className="small">
        {code.definition ? <p className="mb-2">{code.definition}</p> : null}
        {code.examples ? <><div className="fw-semibold">Examples</div><p className="mb-2 pre-wrap">{code.examples}</p></> : null}
        {code.nonExamples ? <><div className="fw-semibold">Not this code</div><p className="mb-0 pre-wrap">{code.nonExamples}</p></> : null}
      </Popover.Body>
    </Popover>
  );
  return (
    <OverlayTrigger trigger={['hover', 'focus']} placement="left" overlay={popover}>
      <span className="code-help" tabIndex={0} aria-label={`About ${code.label}`}>?</span>
    </OverlayTrigger>
  );
}

/** Choices for one code. `active` marks the code that number keys answer. */
function CodeInput({ code, value, onChange, active, idPrefix }) {
  const name = `${idPrefix}code-${code.key}`;
  if (code.type === 'single' || code.type === 'boolean') {
    const options = code.type === 'boolean'
      ? [{ value: true, label: 'Yes' }, { value: false, label: 'No' }]
      : code.options || [];
    return options.map((o, i) => (
      <Form.Check
        key={String(o.value)}
        type="radio"
        id={`${name}-${i}`}
        name={name}
        checked={value === o.value}
        onChange={() => onChange(o.value)}
        label={<>{active && i < 9 ? <kbd className="me-1">{i + 1}</kbd> : null}{o.label}</>}
        title={o.description || undefined}
      />
    ));
  }
  if (code.type === 'multi') {
    const list = Array.isArray(value) ? value : [];
    return (code.options || []).map((o, i) => (
      <Form.Check
        key={o.value}
        type="checkbox"
        id={`${name}-${i}`}
        checked={list.includes(o.value)}
        onChange={(e) => onChange(e.target.checked ? [...list, o.value] : list.filter((v) => v !== o.value))}
        label={<>{active && i < 9 ? <kbd className="me-1">{i + 1}</kbd> : null}{o.label}</>}
        title={o.description || undefined}
      />
    ));
  }
  return <Form.Control as="textarea" rows={2} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
}

const sameValue = (a, b) => JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);

function labelOf(code, value) {
  if (code.type === 'boolean') return value ? 'Yes' : 'No';
  const label = (v) => (code.options || []).find((o) => o.value === v)?.label || v;
  return Array.isArray(value) ? value.map(label).join(', ') || 'none' : label(value);
}

/** Whether the coder kept the AI's suggestion for this code, or what the AI said instead. */
function SuggestedMark({ code, value, suggested }) {
  if (suggested === undefined) return null;
  if (sameValue(value, suggested)) return <span className="ai-mark" title="The AI suggested this">AI</span>;
  return <span className="ai-mark ai-mark-changed" title="You changed the AI's suggestion">AI said: {labelOf(code, suggested)}</span>;
}

/**
 * Form generated from codebook codes. `idPrefix` keeps several forms on one page apart.
 * `suggested` holds the AI's values, if the coder asked for a suggestion.
 */
export default function CodeForm({ codes, values, onChange, activeKey, onActivate, idPrefix = '', inline = false, suggested = null }) {
  return (
    <div className={inline ? 'code-form-inline' : ''}>
      {codes.map((code) => {
        const active = code.key === activeKey;
        return (
          <fieldset
            key={code.key}
            className={`code-field ${active ? 'active' : ''}`}
            data-code-target={`${idPrefix}${code.key}`}
            onClick={() => onActivate?.(code.key)}
          >
            <legend className="d-flex align-items-center gap-1">
              <span>{code.label}</span>
              {code.required ? <span className="text-danger" title="Required">*</span> : null}
              <Help code={code} />
              {suggested ? <SuggestedMark code={code} value={values[code.key]} suggested={suggested[code.key]} /> : null}
            </legend>
            <CodeInput
              code={code}
              value={values[code.key]}
              active={active}
              idPrefix={idPrefix}
              onChange={(v) => onChange({ ...values, [code.key]: v })}
            />
          </fieldset>
        );
      })}
    </div>
  );
}
