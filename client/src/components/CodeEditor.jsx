import React from 'react';
import { Button, ButtonGroup, Card, Col, Form, Row } from 'react-bootstrap';

const TYPES = [
  { value: 'single', label: 'Pick one' },
  { value: 'multi', label: 'Pick several' },
  { value: 'boolean', label: 'Yes / no' },
  { value: 'text', label: 'Free text' },
];

export const SCOPES = [
  { value: 'step', label: 'Each changed answer' },
  { value: 'question', label: 'The whole question' },
];

export const blankCode = () => ({ key: '', label: '', type: 'single', scope: 'step', required: true, definition: '', examples: '', nonExamples: '', options: [{ value: '', label: '' }, { value: '', label: '' }] });

/** Editor for one code in a draft codebook version. */
export default function CodeEditor({ code, index, count, onChange, onRemove, onMove }) {
  const set = (key, value) => onChange({ ...code, [key]: value });
  const hasOptions = code.type === 'single' || code.type === 'multi';
  const setOption = (i, key, value) => set('options', code.options.map((o, j) => (j === i ? { ...o, [key]: value } : o)));

  return (
    <Card className="mb-3">
      <Card.Header className="d-flex align-items-center gap-2">
        <span className="fw-semibold me-auto">{index + 1}. {code.label || 'New code'}</span>
        <ButtonGroup size="sm">
          <Button variant="outline-secondary" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up">↑</Button>
          <Button variant="outline-secondary" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move down">↓</Button>
          <Button variant="outline-danger" onClick={onRemove}>Remove</Button>
        </ButtonGroup>
      </Card.Header>
      <Card.Body>
        <Row className="g-2">
          <Col md={3}><Form.Label className="small mb-0">Label</Form.Label><Form.Control size="sm" value={code.label} onChange={(e) => set('label', e.target.value)} placeholder="Revision type" /></Col>
          <Col md={3}><Form.Label className="small mb-0">Key (for exports)</Form.Label><Form.Control size="sm" value={code.key} onChange={(e) => set('key', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))} placeholder="revision_type" /></Col>
          <Col md={2}>
            <Form.Label className="small mb-0">Type</Form.Label>
            <Form.Select size="sm" value={code.type} onChange={(e) => onChange({ ...code, type: e.target.value, options: ['single', 'multi'].includes(e.target.value) ? (code.options?.length ? code.options : blankCode().options) : null })}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Form.Select>
          </Col>
          <Col md={2}>
            <Form.Label className="small mb-0">Applies to</Form.Label>
            <Form.Select size="sm" value={code.scope || 'question'} onChange={(e) => set('scope', e.target.value)}>
              {SCOPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Form.Select>
          </Col>
          <Col md={2} className="d-flex align-items-end"><Form.Check id={`req-${index}`} label="Required" checked={!!code.required} onChange={(e) => set('required', e.target.checked)} /></Col>
          <Col md={12}><Form.Label className="small mb-0">Definition</Form.Label><Form.Control as="textarea" rows={2} size="sm" value={code.definition || ''} onChange={(e) => set('definition', e.target.value)} /></Col>
          <Col md={6}><Form.Label className="small mb-0">Examples</Form.Label><Form.Control as="textarea" rows={2} size="sm" value={code.examples || ''} onChange={(e) => set('examples', e.target.value)} /></Col>
          <Col md={6}><Form.Label className="small mb-0">Non-examples</Form.Label><Form.Control as="textarea" rows={2} size="sm" value={code.nonExamples || ''} onChange={(e) => set('nonExamples', e.target.value)} /></Col>
        </Row>
        {hasOptions ? (
          <div className="mt-3">
            <div className="small fw-semibold mb-1">Options</div>
            {code.options.map((o, i) => (
              <Row key={i} className="g-2 mb-1">
                <Col md={3}><Form.Control size="sm" placeholder="value" value={o.value} onChange={(e) => setOption(i, 'value', e.target.value.toLowerCase().replace(/\s+/g, '_'))} /></Col>
                <Col md={3}><Form.Control size="sm" placeholder="label" value={o.label} onChange={(e) => setOption(i, 'label', e.target.value)} /></Col>
                <Col md={5}><Form.Control size="sm" placeholder="description (optional)" value={o.description || ''} onChange={(e) => setOption(i, 'description', e.target.value)} /></Col>
                <Col md={1}><Button size="sm" variant="link" className="text-danger" onClick={() => set('options', code.options.filter((_, j) => j !== i))} aria-label="Remove option">✕</Button></Col>
              </Row>
            ))}
            <Button size="sm" variant="link" className="p-0" onClick={() => set('options', [...code.options, { value: '', label: '' }])}>+ Add option</Button>
          </div>
        ) : null}
      </Card.Body>
    </Card>
  );
}
