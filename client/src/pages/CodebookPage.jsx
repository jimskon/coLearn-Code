import React from 'react';
import { Alert, Badge, Button, Card, Col, Container, Form, ListGroup, Row } from 'react-bootstrap';
import { useParams, useSearchParams } from 'react-router-dom';
import { deleteDraft, getCodebook, getVersion, newDraft, publishVersion, saveCodes } from '../api/codebooks';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import CodeEditor, { blankCode } from '../components/CodeEditor';
import { formatDate } from '../utils/format';

const TYPE_LABELS = { single: 'pick one', multi: 'pick several', boolean: 'yes/no', text: 'free text' };

function ReadOnlyCodes({ codes }) {
  return codes.map((c) => (
    <Card key={c.key} className="mb-2">
      <Card.Body>
        <div className="d-flex gap-2 align-items-center">
          <strong>{c.label}</strong>
          <code className="small">{c.key}</code>
          <Badge bg="light" text="dark">{TYPE_LABELS[c.type]}</Badge>
          <Badge bg={c.scope === 'step' ? 'info' : 'secondary'}>{c.scope === 'step' ? 'each changed answer' : 'whole question'}</Badge>
          {c.required ? <Badge bg="warning" text="dark">required</Badge> : null}
        </div>
        {c.definition ? <p className="mb-1 mt-2">{c.definition}</p> : null}
        {c.options ? <ul className="mb-1 small">{c.options.map((o) => <li key={o.value}><strong>{o.label}</strong> <code>{o.value}</code>{o.description ? ` — ${o.description}` : ''}</li>)}</ul> : null}
        {c.examples ? <div className="small pre-wrap"><em>Examples:</em> {c.examples}</div> : null}
        {c.nonExamples ? <div className="small pre-wrap"><em>Not this code:</em> {c.nonExamples}</div> : null}
      </Card.Body>
    </Card>
  ));
}

export default function CodebookPage() {
  const { codebookId } = useParams();
  const [params, setParams] = useSearchParams();
  const [codebook, setCodebook] = React.useState(null);
  const [myRole, setMyRole] = React.useState(null);
  const [version, setVersion] = React.useState(null);
  const [codes, setCodes] = React.useState([]);
  const [notes, setNotes] = React.useState('');
  const [dirty, setDirty] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [message, setMessage] = React.useState('');

  const loadCodebook = React.useCallback(() => getCodebook(codebookId).then((d) => { setCodebook(d.codebook); setMyRole(d.myRole); return d.codebook; }), [codebookId]);
  React.useEffect(() => { loadCodebook().catch(setError); }, [loadCodebook]);

  const selectedId = Number(params.get('v')) || codebook?.versions?.[0]?.id || null;
  React.useEffect(() => {
    if (!selectedId) return;
    getVersion(selectedId).then((d) => {
      setVersion(d.version);
      setCodes(d.codes);
      setNotes(d.version.notes || '');
      setDirty(false);
    }).catch(setError);
  }, [selectedId]);

  const editable = myRole === 'lead' && version?.status === 'draft';
  const change = (next) => { setCodes(next); setDirty(true); setMessage(''); };

  async function run(fn, done) {
    setError(null);
    setMessage('');
    try {
      await fn();
      if (done) setMessage(done);
    } catch (err) {
      setError(err);
    }
  }
  const save = () => run(async () => {
    const d = await saveCodes(version.id, codes, notes);
    setCodes(d.codes);
    setDirty(false);
  }, 'Saved.');
  const publish = () => window.confirm('Publish this version? It cannot be changed afterwards; later changes go in a new draft.') && run(async () => {
    if (dirty) await saveCodes(version.id, codes, notes);
    await publishVersion(version.id);
    await loadCodebook();
    setVersion((v) => ({ ...v, status: 'published' }));
    setDirty(false);
  }, 'Published.');
  const startDraft = () => run(async () => {
    const { versionId } = await newDraft(codebook.id);
    await loadCodebook();
    setParams({ v: String(versionId) });
  });
  const removeDraft = () => run(async () => {
    if (!window.confirm('Delete this draft?')) return;
    await deleteDraft(version.id);
    const cb = await loadCodebook();
    setParams(cb.versions[0] ? { v: String(cb.versions[0].id) } : {});
  });

  if (!codebook) return <Container><ErrorAlert error={error} /></Container>;
  const hasDraft = codebook.versions.some((v) => v.status === 'draft');

  return (
    <Container>
      <PageHeader
        title={codebook.name}
        crumbs={[{ label: 'Studies', to: '/' }, { label: 'Study', to: `/studies/${codebook.studyId}` }]}
        subtitle={codebook.description}
      />
      <ErrorAlert error={error} onClose={() => setError(null)} />
      {message ? <Alert variant="success" dismissible onClose={() => setMessage('')}>{message}</Alert> : null}
      <Row className="g-3">
        <Col md={3}>
          <Card>
            <Card.Header className="fw-semibold">Versions</Card.Header>
            <ListGroup variant="flush">
              {codebook.versions.map((v) => (
                <ListGroup.Item key={v.id} action active={v.id === selectedId} onClick={() => setParams({ v: String(v.id) })}>
                  <div className="d-flex align-items-center">
                    <span className="me-auto">Version {v.versionNumber}</span>
                    <Badge bg={v.status === 'published' ? 'success' : 'secondary'}>{v.status}</Badge>
                  </div>
                  <div className="small">{v.codeCount} codes · {v.codingCount} codings{v.publishedAt ? ` · ${formatDate(v.publishedAt)}` : ''}</div>
                </ListGroup.Item>
              ))}
            </ListGroup>
            {myRole === 'lead' && !hasDraft ? (
              <Card.Footer><Button size="sm" onClick={startDraft}>Start a new draft</Button></Card.Footer>
            ) : null}
          </Card>
        </Col>
        <Col md={9}>
          {version ? (
            <>
              <div className="d-flex align-items-center gap-2 mb-2">
                <h2 className="h5 mb-0 me-auto">Version {version.versionNumber} <Badge bg={version.status === 'published' ? 'success' : 'secondary'}>{version.status}</Badge></h2>
                {editable ? (
                  <>
                    <Button size="sm" variant="outline-danger" onClick={removeDraft}>Delete draft</Button>
                    <Button size="sm" variant="outline-primary" onClick={save} disabled={!dirty}>Save draft</Button>
                    <Button size="sm" onClick={publish} disabled={!codes.length}>Publish</Button>
                  </>
                ) : null}
              </div>
              {editable ? (
                <>
                  <Form.Group className="mb-3">
                    <Form.Label className="small mb-0">Notes for this version (what changed and why)</Form.Label>
                    <Form.Control as="textarea" rows={2} value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} />
                  </Form.Group>
                  {codes.map((c, i) => (
                    <CodeEditor
                      key={i}
                      code={c}
                      index={i}
                      count={codes.length}
                      onChange={(next) => change(codes.map((x, j) => (j === i ? next : x)))}
                      onRemove={() => change(codes.filter((_, j) => j !== i))}
                      onMove={(d) => {
                        const next = [...codes];
                        [next[i], next[i + d]] = [next[i + d], next[i]];
                        change(next);
                      }}
                    />
                  ))}
                  <Button variant="outline-primary" onClick={() => change([...codes, blankCode()])}>+ Add a code</Button>
                </>
              ) : (
                <>
                  {version.notes ? <p className="text-muted">{version.notes}</p> : null}
                  {codes.length ? <ReadOnlyCodes codes={codes} /> : <div className="text-muted">No codes in this version.</div>}
                </>
              )}
            </>
          ) : null}
        </Col>
      </Row>
    </Container>
  );
}
