import React from 'react';
import { Button, Card, Form, InputGroup, Table } from 'react-bootstrap';
import { listMembers, removeMember, setMember } from '../api/studies';
import { directory } from '../api/users';
import ErrorAlert from './ErrorAlert';

/** Study members; leads can add people, change roles, and remove members. */
export default function MembersPanel({ studyId, isLead }) {
  const [members, setMembers] = React.useState([]);
  const [people, setPeople] = React.useState([]);
  const [pick, setPick] = React.useState('');
  const [role, setRole] = React.useState('coder');
  const [error, setError] = React.useState(null);

  const load = React.useCallback(() => listMembers(studyId).then((d) => setMembers(d.members)).catch(setError), [studyId]);
  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => { if (isLead) directory().then((d) => setPeople(d.users)).catch(() => {}); }, [isLead]);

  const act = (fn) => async (...args) => {
    setError(null);
    try { await fn(...args); await load(); } catch (err) { setError(err); }
  };
  const add = act(async () => { if (pick) { await setMember(studyId, pick, role); setPick(''); } });
  const changeRole = act((userId, newRole) => setMember(studyId, userId, newRole));
  const remove = act((userId) => removeMember(studyId, userId));
  const memberIds = new Set(members.map((m) => m.id));

  return (
    <Card className="mb-3">
      <Card.Header className="fw-semibold">Members</Card.Header>
      <Card.Body className="p-0">
        <ErrorAlert error={error} onClose={() => setError(null)} />
        <Table size="sm" className="mb-0 align-middle">
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td className="ps-3">{m.name}<div className="small text-muted">{m.email}</div></td>
                <td style={{ width: 120 }}>
                  {isLead ? (
                    <Form.Select size="sm" value={m.role} onChange={(e) => changeRole(m.id, e.target.value)}>
                      <option value="lead">lead</option>
                      <option value="coder">coder</option>
                    </Form.Select>
                  ) : m.role}
                </td>
                {isLead ? (
                  <td style={{ width: 40 }}>
                    <Button size="sm" variant="link" className="text-danger" onClick={() => remove(m.id)} aria-label={`Remove ${m.name}`}>✕</Button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card.Body>
      {isLead ? (
        <Card.Footer>
          <InputGroup size="sm">
            <Form.Select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Add a person…</option>
              {people.filter((p) => !memberIds.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.email})</option>)}
            </Form.Select>
            <Form.Select value={role} onChange={(e) => setRole(e.target.value)} style={{ maxWidth: 110 }}>
              <option value="coder">coder</option>
              <option value="lead">lead</option>
            </Form.Select>
            <Button onClick={add} disabled={!pick}>Add</Button>
          </InputGroup>
        </Card.Footer>
      ) : null}
    </Card>
  );
}
