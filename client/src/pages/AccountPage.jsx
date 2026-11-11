import React from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { changePassword } from '../api/auth';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';

export default function AccountPage() {
  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [repeat, setRepeat] = React.useState('');
  const [error, setError] = React.useState(null);
  const [done, setDone] = React.useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (next !== repeat) { setError(new Error('The new passwords do not match')); return; }
    try {
      await changePassword(current, next);
      setDone(true);
      setCurrent(''); setNext(''); setRepeat('');
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Container style={{ maxWidth: 480 }}>
      <PageHeader title="Change password" />
      <ErrorAlert error={error} />
      {done ? <Alert variant="success">Password changed.</Alert> : null}
      <Card>
        <Card.Body>
          <Form onSubmit={submit}>
            <Form.Group className="mb-3"><Form.Label>Current password</Form.Label><Form.Control type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></Form.Group>
            <Form.Group className="mb-3"><Form.Label>New password (10+ characters)</Form.Label><Form.Control type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={10} /></Form.Group>
            <Form.Group className="mb-3"><Form.Label>New password again</Form.Label><Form.Control type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required /></Form.Group>
            <Button type="submit">Change password</Button>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
}
