import React from 'react';
import { Alert, Button, Card, Col, Container, Form, Row, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { deleteDataset, importDataset, listDatasets, listFormats } from '../api/datasets';
import { getStudy } from '../api/studies';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate } from '../utils/format';

const UNIT_KIND_HELP = {
  question: 'One unit per question a group worked on: code the whole history.',
  rejection_step: 'One unit per answer the AI sent back: code each revision in turn.',
};

export default function DatasetsPage() {
  const { studyId } = useParams();
  const [study, setStudy] = React.useState(null);
  const [datasets, setDatasets] = React.useState([]);
  const [formats, setFormats] = React.useState([]);
  const [form, setForm] = React.useState({ file: null, name: '', unitKind: 'question', format: 'colearn_response_history', sentBackOnly: true });
  const [result, setResult] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => listDatasets(studyId).then((d) => setDatasets(d.datasets)), [studyId]);
  React.useEffect(() => {
    getStudy(studyId).then((d) => setStudy(d.study)).catch(setError);
    listFormats().then((d) => setFormats(d.formats)).catch(() => {});
    load().catch(setError);
  }, [studyId, load]);

  async function submit(e, allowDuplicate = false) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const out = await importDataset(studyId, { ...form, allowDuplicate });
      setResult(out);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(d) {
    if (!window.confirm(`Delete the dataset "${d.name}" and its units?`)) return;
    try {
      await deleteDataset(d.id);
    } catch (err) {
      if (err.status !== 409 || !window.confirm(`${err.message}`)) { setError(err); return; }
      await deleteDataset(d.id, true).catch(setError);
    }
    await load();
  }

  const unitKinds = formats.find((f) => f.format === form.format)?.unitKinds || ['question', 'rejection_step'];
  const isLead = study?.myRole === 'lead';

  return (
    <Container>
      <PageHeader title="Datasets" crumbs={[{ label: 'Studies', to: '/' }, { label: study?.name || 'Study', to: `/studies/${studyId}` }]} />
      <ErrorAlert error={error} onClose={() => setError(null)} />
      {error?.status === 409 && form.file ? (
        <Alert variant="warning">Import it again anyway? <Button size="sm" variant="warning" onClick={() => submit(null, true)}>Import a second copy</Button></Alert>
      ) : null}
      {result ? (
        <Alert variant="success">
          Imported “{result.dataset.name}”: {result.dataset.unitCount} units from {result.dataset.recordCount} records.
          {result.warnings?.length ? (
            <details className="mt-2"><summary>{result.warnings.length} warnings</summary><ul className="small mb-0">{result.warnings.slice(0, 50).map((w, i) => <li key={i}>{w}</li>)}</ul></details>
          ) : null}
        </Alert>
      ) : null}
      <Row className="g-3">
        <Col lg={7}>
          <Card>
            <Table hover className="mb-0 align-middle">
              <thead><tr><th>Dataset</th><th>Units</th><th>Imported</th>{isLead ? <th /> : null}</tr></thead>
              <tbody>
                {datasets.map((d) => (
                  <tr key={d.id}>
                    <td><Link to={`/datasets/${d.id}`}>{d.name}</Link><div className="small text-muted">{d.fileName} · {d.unitKind}</div></td>
                    <td>{d.unitCount}</td>
                    <td className="small text-muted">{formatDate(d.importedAt)}</td>
                    {isLead ? <td><Button size="sm" variant="link" className="text-danger" onClick={() => remove(d)}>Delete</Button></td> : null}
                  </tr>
                ))}
                {!datasets.length ? <tr><td colSpan={4} className="text-muted text-center py-3">Nothing imported yet.</td></tr> : null}
              </tbody>
            </Table>
          </Card>
        </Col>
        {isLead ? (
          <Col lg={5}>
            <Card>
              <Card.Header className="fw-semibold">Import a file</Card.Header>
              <Card.Body>
                <Form onSubmit={submit}>
                  <Form.Group className="mb-3">
                    <Form.Label>File</Form.Label>
                    <Form.Control type="file" accept=".jsonl,.json,.ndjson" onChange={(e) => setForm((f) => ({ ...f, file: e.target.files?.[0] || null }))} required />
                    <Form.Text>From coLearn-AI: Research Statistics → Exports → response_history.jsonl</Form.Text>
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>Name</Form.Label>
                    <Form.Control placeholder="e.g. COMP118 Fall 2026, weeks 7–15" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label>What is one unit to code?</Form.Label>
                    {unitKinds.map((k) => (
                      <Form.Check key={k} type="radio" id={`kind-${k}`} name="unitKind" checked={form.unitKind === k}
                        onChange={() => setForm((f) => ({ ...f, unitKind: k }))}
                        label={<>{k === 'question' ? 'Each question' : 'Each sent-back answer'} <span className="small text-muted d-block">{UNIT_KIND_HELP[k]}</span></>} />
                    ))}
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Check id="sent-back-only" checked={form.sentBackOnly}
                      onChange={(e) => setForm((f) => ({ ...f, sentBackOnly: e.target.checked }))}
                      label={<>Only questions the AI sent back at least once <span className="small text-muted d-block">Leaves out questions accepted on every submit, which have no feedback or revision to code. Count those from coLearn-AI's exports instead.</span></>} />
                  </Form.Group>
                  <Button type="submit" disabled={busy || !form.file}>{busy ? 'Importing…' : 'Import'}</Button>
                </Form>
              </Card.Body>
            </Card>
          </Col>
        ) : null}
      </Row>
    </Container>
  );
}
