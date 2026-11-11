import React from 'react';
import { Badge, Button, Card, Col, Container, Form, InputGroup, ProgressBar, Row, Table } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getStudy, updateStudy } from '../api/studies';
import { createCodebook } from '../api/codebooks';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import MembersPanel from '../components/MembersPanel';
import { formatDate } from '../utils/format';

export default function StudyHomePage() {
  const { studyId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [newCodebook, setNewCodebook] = React.useState('');

  const load = React.useCallback(() => getStudy(studyId).then(setData).catch(setError), [studyId]);
  React.useEffect(() => { load(); }, [load]);

  if (!data) return <Container><ErrorAlert error={error} /></Container>;
  const { study, codebooks, datasets } = data;
  const isLead = study.myRole === 'lead';

  async function addCodebook(e) {
    e.preventDefault();
    try {
      const { codebook } = await createCodebook(studyId, { name: newCodebook });
      navigate(`/codebooks/${codebook.id}`);
    } catch (err) {
      setError(err);
    }
  }

  async function toggleStatus() {
    try {
      await updateStudy(studyId, { status: study.status === 'active' ? 'closed' : 'active' });
      await load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Container>
      <PageHeader
        title={study.name}
        crumbs={[{ label: 'Studies', to: '/' }]}
        subtitle={[study.irbNumber ? `IRB ${study.irbNumber}` : null, `You are a ${study.myRole}`].filter(Boolean).join(' · ')}
        actions={isLead ? (
          <>
            <Button variant="outline-secondary" size="sm" as={Link} to={`/studies/${studyId}/export`}>Export codings</Button>
            <Button variant="outline-secondary" size="sm" onClick={toggleStatus}>{study.status === 'active' ? 'Close study' : 'Reopen study'}</Button>
          </>
        ) : null}
      />
      <ErrorAlert error={error} onClose={() => setError(null)} />
      {study.description ? <p className="text-muted">{study.description}</p> : null}
      <Row className="g-3">
        <Col lg={8}>
          <Card className="mb-3">
            <Card.Header className="d-flex align-items-center">
              <span className="fw-semibold me-auto">Datasets</span>
              {isLead ? <Button size="sm" as={Link} to={`/studies/${studyId}/datasets`}>Import / manage</Button> : null}
            </Card.Header>
            <Table hover className="mb-0 align-middle">
              <thead><tr><th>Dataset</th><th>Units</th><th style={{ width: 200 }}>Coded by you</th><th>Imported</th></tr></thead>
              <tbody>
                {datasets.map((d) => (
                  <tr key={d.id}>
                    <td><Link to={`/datasets/${d.id}`}>{d.name}</Link><div className="small text-muted">{d.unitKind === 'question' ? 'one unit per question' : 'one unit per sent-back step'}</div></td>
                    <td>{d.unitCount}</td>
                    <td><ProgressBar now={d.unitCount ? (100 * d.codedByMe) / d.unitCount : 0} label={`${d.codedByMe}`} /></td>
                    <td className="small text-muted">{formatDate(d.importedAt)}</td>
                  </tr>
                ))}
                {!datasets.length ? <tr><td colSpan={4} className="text-muted text-center py-3">No datasets yet.</td></tr> : null}
              </tbody>
            </Table>
          </Card>

          <Card>
            <Card.Header className="fw-semibold">Codebooks</Card.Header>
            <Table hover className="mb-0 align-middle">
              <tbody>
                {codebooks.map((c) => (
                  <tr key={c.id}>
                    <td><Link to={`/codebooks/${c.id}`}>{c.name}</Link>{c.description ? <div className="small text-muted">{c.description}</div> : null}</td>
                    <td className="text-end">{c.publishedVersion ? <Badge bg="success">published v{c.publishedVersion}</Badge> : <Badge bg="secondary">draft only</Badge>}</td>
                  </tr>
                ))}
                {!codebooks.length ? <tr><td className="text-muted text-center py-3">No codebooks yet.</td></tr> : null}
              </tbody>
            </Table>
            {isLead ? (
              <Card.Footer>
                <Form onSubmit={addCodebook}>
                  <InputGroup size="sm">
                    <Form.Control placeholder="New codebook name, e.g. Revision quality" value={newCodebook} onChange={(e) => setNewCodebook(e.target.value)} />
                    <Button type="submit" disabled={!newCodebook.trim()}>Create</Button>
                  </InputGroup>
                </Form>
              </Card.Footer>
            ) : null}
          </Card>
        </Col>
        <Col lg={4}>
          <MembersPanel studyId={studyId} isLead={isLead} />
        </Col>
      </Row>
    </Container>
  );
}
