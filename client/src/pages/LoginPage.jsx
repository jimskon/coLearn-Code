import React from 'react';
import { Button, Card, Container, Form } from 'react-bootstrap';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import ErrorAlert from '../components/ErrorAlert';

export default function LoginPage() {
  const { user, login } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const to = location.state?.from || '/';

  if (user) return <Navigate to={to} replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(to, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container style={{ maxWidth: 420 }} className="py-4">
      <Card>
        <Card.Body>
          <h1 className="h4 mb-3">Sign in</h1>
          <ErrorAlert error={error} />
          <Form onSubmit={submit}>
            <Form.Group className="mb-3" controlId="email">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Form.Group>
            <Form.Group className="mb-3" controlId="password">
              <Form.Label>Password</Form.Label>
              <Form.Control type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Form.Group>
            <Button type="submit" className="w-100" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </Form>
          <div className="small text-muted mt-3">Accounts are created by an administrator.</div>
        </Card.Body>
      </Card>
    </Container>
  );
}
