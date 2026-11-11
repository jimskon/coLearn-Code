import React from 'react';
import { Badge, Button, Card, Col, Container, Form, Row, Table } from 'react-bootstrap';
import { createUser, listUsers, updateUser } from '../api/users';
import { useUser } from '../context/UserContext';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import { formatDate } from '../utils/format';

const EMPTY = { name: '', email: '', password: '', role: 'researcher' };

export default function UsersPage() {
  const { user: me } = useUser();
  const [users, setUsers] = React.useState([]);
  const [form, setForm] = React.useState(EMPTY);
  const [error, setError] = React.useState(null);

  const load = React.useCallback(() => listUsers().then((d) => setUsers(d.users)).catch(setError), []);
  React.useEffect(() => { load(); }, [load]);

  const act = (fn) => async (...args) => {
    setError(null);
    try { await fn(...args); await load(); } catch (err) { setError(err); }
  };
  const create = act(async (e) => { e.preventDefault(); await createUser(form); setForm(EMPTY); });
  const change = act((id, changes) => updateUser(id, changes));
  const resetPassword = act(async (u) => {
    const password = window.prompt(`New password for ${u.name} (10+ characters):`);
    if (password) await updateUser(u.id, { password });
  });
  const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  return (
    <Container>
      <PageHeader title="Users" />
      <ErrorAlert error={error} onClose={() => setError(null)} />
      <Row className="g-3">
        <Col lg={8}>
          <Card>
            <Table hover className="mb-0 align-middle">
              <thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th /></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.active ? '' : 'text-muted'}>
                    <td>{u.name} {u.active ? null : <Badge bg="secondary">inactive</Badge>}<div className="small text-muted">{u.email}</div></td>
                    <td style={{ width: 150 }}>
                      <Form.Select size="sm" value={u.role} disabled={u.id === me.id} onChange={(e) => change(u.id, { role: e.target.value })}>
                        <option value="researcher">researcher</option>
                        <option value="admin">admin</option>
                      </Form.Select>
                    </td>
                    <td className="small">{formatDate(u.lastLoginAt) || 'never'}</td>
                    <td className="text-end text-nowrap">
                      <Button size="sm" variant="link" onClick={() => resetPassword(u)}>Reset password</Button>
                      {u.id !== me.id ? (
                        <Button size="sm" variant="link" onClick={() => change(u.id, { active: !u.active })}>{u.active ? 'Deactivate' : 'Reactivate'}</Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Col>
        <Col lg={4}>
          <Card>
            <Card.Header className="fw-semibold">Add a user</Card.Header>
            <Card.Body>
              <Form onSubmit={create}>
                <Form.Group className="mb-2"><Form.Label className="small mb-0">Name</Form.Label><Form.Control size="sm" {...field('name')} required /></Form.Group>
                <Form.Group className="mb-2"><Form.Label className="small mb-0">Email</Form.Label><Form.Control size="sm" type="email" {...field('email')} required /></Form.Group>
                <Form.Group className="mb-2"><Form.Label className="small mb-0">Temporary password (10+ characters)</Form.Label><Form.Control size="sm" {...field('password')} required minLength={10} /></Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label className="small mb-0">Role</Form.Label>
                  <Form.Select size="sm" {...field('role')}>
                    <option value="researcher">researcher — creates and joins studies</option>
                    <option value="admin">admin — also manages accounts</option>
                  </Form.Select>
                </Form.Group>
                <Button type="submit" size="sm">Add user</Button>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
