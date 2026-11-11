import React from 'react';
import { Alert, Button, ButtonGroup, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getUnit } from '../api/units';
import { getVersion } from '../api/codebooks';
import { getMyCoding, saveMyCoding } from '../api/codings';
import ContextPane from '../components/ContextPane';
import TimelinePane from '../components/TimelinePane';
import CodeForm from '../components/CodeForm';
import HotkeyBar from '../components/HotkeyBar';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate } from '../utils/format';

const isTyping = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text') || el.isContentEditable);

// The code number keys answer: the one the coder picked, else the first unanswered choice code.
function defaultActiveKey(codes, values) {
  const choice = codes.filter((c) => c.type !== 'text');
  return (choice.find((c) => values[c.key] == null || (Array.isArray(values[c.key]) && !values[c.key].length)) || choice[0])?.key ?? null;
}

export default function CodingPage() {
  const { unitId } = useParams();
  const [params] = useSearchParams();
  const versionId = Number(params.get('version')) || 0;
  const navigate = useNavigate();

  const [data, setData] = React.useState(null); // { unit, context, navigation }
  const [version, setVersion] = React.useState(null); // { version, codes }
  const [values, setValues] = React.useState({});
  const [memo, setMemo] = React.useState('');
  const [flagged, setFlagged] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState(null);
  const [dirty, setDirty] = React.useState(false);
  const [activeKey, setActiveKey] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!versionId) return;
    getVersion(versionId).then(setVersion).catch(setError);
  }, [versionId]);

  React.useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    Promise.all([getUnit(unitId, versionId), versionId ? getMyCoding(unitId, versionId) : Promise.resolve({ coding: null })])
      .then(([unitData, codingData]) => {
        if (cancelled) return;
        setData(unitData);
        const c = codingData.coding;
        setValues(c?.values || {});
        setMemo(c?.memo || '');
        setFlagged(!!c?.flagged);
        setSavedAt(c?.updatedAt || null);
        setDirty(false);
        setActiveKey(null);
      })
      .catch((err) => !cancelled && setError(err));
    return () => { cancelled = true; };
  }, [unitId, versionId]);

  const codes = version?.codes || [];
  const effectiveActive = activeKey ?? defaultActiveKey(codes, values);
  const go = React.useCallback((id) => {
    if (!id) return;
    if (dirty && !window.confirm('Leave this unit without saving your changes?')) return;
    navigate(`/units/${id}?version=${versionId}`);
  }, [dirty, navigate, versionId]);

  const save = React.useCallback(async ({ advance = false } = {}) => {
    setSaving(true);
    setError(null);
    try {
      await saveMyCoding(unitId, { versionId, values, memo, flagged });
      setDirty(false);
      setSavedAt(new Date().toISOString());
      if (advance) {
        const next = data?.navigation?.nextUncodedId;
        if (next) navigate(`/units/${next}?version=${versionId}`);
        else navigate(`/datasets/${data.unit.datasetId}?version=${versionId}`);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }, [unitId, versionId, values, memo, flagged, data, navigate]);

  const update = (next) => { setValues(next); setDirty(true); };

  // Keyboard shortcuts.
  React.useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save({ advance: true }); return; }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(data?.navigation?.nextId); return; }
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(data?.navigation?.previousId); return; }
      if (e.altKey && (e.key === 'f' || e.key === 'ƒ')) { e.preventDefault(); setFlagged((f) => !f); setDirty(true); return; }
      if (isTyping(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      const code = codes.find((c) => c.key === effectiveActive);
      if (!code || !Number.isInteger(n) || n < 1 || n > 9) return;
      const options = code.type === 'boolean' ? [{ value: true }, { value: false }] : code.options || [];
      const option = options[n - 1];
      if (!option) return;
      e.preventDefault();
      if (code.type === 'multi') {
        const list = Array.isArray(values[code.key]) ? values[code.key] : [];
        update({ ...values, [code.key]: list.includes(option.value) ? list.filter((v) => v !== option.value) : [...list, option.value] });
      } else {
        // With no code picked by the coder, the highlight then moves to the next unanswered code.
        update({ ...values, [code.key]: option.value });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [codes, effectiveActive, values, data, go, save]);

  if (!versionId) {
    return (
      <Container><Alert variant="warning">Choose a codebook version from the dataset page before coding.</Alert></Container>
    );
  }
  if (!data || !version) {
    return <Container className="py-5 text-center">{error ? <ErrorAlert error={error} /> : <Spinner animation="border" />}</Container>;
  }

  const { unit, context, navigation } = data;
  return (
    <Container fluid className="coding-page">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <Link to={`/datasets/${unit.datasetId}?version=${versionId}`} className="small">← {unit.datasetName}</Link>
        <span className="small text-muted">
          Unit {unit.sequence} of {navigation.total} · {unit.groupRef} · {unit.questionId}
          {unit.focusStep ? ` · step ${unit.focusStep}` : ''}
          {' · '}{version.version.codebookName} v{version.version.versionNumber}
        </span>
        <ButtonGroup size="sm" className="ms-auto">
          <Button variant="outline-secondary" disabled={!navigation.previousId} onClick={() => go(navigation.previousId)}>← Previous</Button>
          <Button variant="outline-secondary" disabled={!navigation.nextId} onClick={() => go(navigation.nextId)}>Next →</Button>
        </ButtonGroup>
      </div>
      <ErrorAlert error={error} onClose={() => setError(null)} />
      <Row className="g-3 coding-panes">
        <Col lg={4}><ContextPane unit={unit} context={context} /></Col>
        <Col lg={5}><TimelinePane unit={unit} /></Col>
        <Col lg={3}>
          <Card className="h-100 pane">
            <Card.Header className="fw-semibold">Codes</Card.Header>
            <Card.Body className="pane-scroll">
              <CodeForm codes={codes} values={values} onChange={update} activeKey={effectiveActive} onActivate={setActiveKey} />
              <Form.Group className="mt-3">
                <Form.Label className="small fw-semibold">Notes</Form.Label>
                <Form.Control as="textarea" rows={3} value={memo} onChange={(e) => { setMemo(e.target.value); setDirty(true); }} />
              </Form.Group>
              <Form.Check
                className="mt-2"
                id="flag"
                label="Flag for discussion"
                checked={flagged}
                onChange={(e) => { setFlagged(e.target.checked); setDirty(true); }}
              />
            </Card.Body>
            <Card.Footer>
              <div className="d-grid gap-2">
                <Button onClick={() => save({ advance: true })} disabled={saving}>Save and next uncoded</Button>
                <Button variant="outline-primary" size="sm" onClick={() => save()} disabled={saving}>Save</Button>
              </div>
              <div className="small text-muted mt-2">
                {dirty ? 'Unsaved changes' : savedAt ? `Saved ${formatDate(savedAt)}` : 'Not coded yet'}
              </div>
            </Card.Footer>
          </Card>
        </Col>
      </Row>
      <HotkeyBar />
    </Container>
  );
}
