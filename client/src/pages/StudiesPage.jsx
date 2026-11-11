import React from 'react';
import { Badge, Button, Card, Container, Form, Modal, Table } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { createStudy, listStudies } from '../api/studies';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate } from '../utils/format';

function NewStudyModal({ show, onHide, onCreated }) {
  const [form, setForm] = React.useState({ name: '', description: '', irbNumber: '' });
  const [error, setError] = React.useState(null);
  async function submit(e) {
    e.preventDefault();
    try {
      const { study } = await createStudy(form);
      onCreated(study);
    } catch (err) {
      setError(err);
    }
  }
  const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });
  return (
    <Modal show={show} onHide={onHide}>
      <Form onSubmit={submit}>
        <Modal.Header closeButton><Modal.Title>New study</Modal.Title></Modal.Header>
        <Modal.Body>
          <ErrorAlert error={error} />
          <Form.Group className="mb-3"><Form.Label>Name</Form.Label><Form.Control {...field('name')} required autoFocus /></Form.Group>
          <Form.Group className="mb-3"><Form.Label>Description</Form.Label><Form.Control as="textarea" rows={3} {...field('description')} /></Form.Group>
          <Form.Group><Form.Label>IRB number</Form.Label><Form.Control {...field('irbNumber')} /></Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>Cancel</Button>
          <Button type="submit">Create</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default function StudiesPage() {
  const [studies, setStudies] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [creating, setCreating] = React.useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    listStudies().then((d) => setStudies(d.studies)).catch(setError);
  }, []);

  return (
    <Container>
      <PageHeader title="Studies" actions={<Button onClick={() => setCreating(true)}>New study</Button>} />
      <ErrorAlert error={error} />
      <Card>
        <Table hover className="mb-0 align-middle">
          <thead><tr><th>Study</th><th>Your role</th><th>Members</th><th>Datasets</th><th>Created</th></tr></thead>
          <tbody>
            {(studies || []).map((s) => (
              <tr key={s.id}>
                <td>
                  <Link to={`/studies/${s.id}`}>{s.name}</Link>
                  {s.status === 'closed' ? <Badge bg="secondary" className="ms-2">closed</Badge> : null}
                  {s.irbNumber ? <div className="small text-muted">IRB {s.irbNumber}</div> : null}
                </td>
                <td>{s.myRole}</td>
                <td>{s.members}</td>
                <td>{s.datasets}</td>
                <td className="small text-muted">{formatDate(s.createdAt)}</td>
              </tr>
            ))}
            {studies && !studies.length ? (
              <tr><td colSpan={5} className="text-muted text-center py-4">No studies yet. Create one, or ask a study lead to add you.</td></tr>
            ) : null}
          </tbody>
        </Table>
      </Card>
      <NewStudyModal show={creating} onHide={() => setCreating(false)} onCreated={(s) => navigate(`/studies/${s.id}`)} />
    </Container>
  );
}
