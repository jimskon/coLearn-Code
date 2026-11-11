import React from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Col, Container, Form, ProgressBar, Row, Table } from 'react-bootstrap';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getDataset } from '../api/datasets';
import { listUnits } from '../api/units';
import usePublishedVersions from '../hooks/usePublishedVersions';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';
import { OUTCOME_LABELS } from '../utils/format';

const PAGE = 100;
const STATUS_BADGE = { coded: 'success', flagged: 'warning', uncoded: 'light' };

export default function CodingQueuePage() {
  const { datasetId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const versionId = Number(params.get('version')) || 0;
  const status = params.get('status') || 'all';
  const activity = params.get('activity') || '';
  const offset = Number(params.get('offset')) || 0;

  const [dataset, setDataset] = React.useState(null);
  const [activities, setActivities] = React.useState([]);
  const [list, setList] = React.useState(null);
  const [error, setError] = React.useState(null);
  const versions = usePublishedVersions(dataset?.studyId);

  React.useEffect(() => {
    getDataset(datasetId).then((d) => { setDataset(d.dataset); setActivities(d.activities); }).catch(setError);
  }, [datasetId]);

  // Default to the newest published version once they load.
  React.useEffect(() => {
    if (!versionId && versions?.length) setParams((p) => { p.set('version', String(versions[0].id)); return p; }, { replace: true });
  }, [versionId, versions, setParams]);

  React.useEffect(() => {
    if (!versionId) return;
    listUnits(datasetId, { versionId, status, activity, offset, limit: PAGE }).then(setList).catch(setError);
  }, [datasetId, versionId, status, activity, offset]);

  const set = (key, value) => setParams((p) => {
    if (value) p.set(key, value); else p.delete(key);
    if (key !== 'offset') p.delete('offset');
    return p;
  });

  async function startCoding() {
    const next = await listUnits(datasetId, { versionId, status: 'uncoded', activity, limit: 1 });
    if (next.units[0]) navigate(`/units/${next.units[0].id}?version=${versionId}`);
    else setError(new Error('Everything here is coded.'));
  }

  if (!dataset) return <Container><ErrorAlert error={error} /></Container>;
  const counts = list?.counts || { total: dataset.unitCount, coded: 0, flagged: 0 };

  return (
    <Container>
      <PageHeader
        title={dataset.name}
        crumbs={[{ label: 'Studies', to: '/' }, { label: 'Study', to: `/studies/${dataset.studyId}` }]}
        subtitle={`${dataset.unitCount} units · ${dataset.unitKind === 'question' ? 'one per question' : 'one per sent-back answer'} · from ${dataset.fileName}`}
        actions={versionId ? <Button onClick={startCoding}>Code next uncoded</Button> : null}
      />
      <ErrorAlert error={error} onClose={() => setError(null)} />
      {versions && !versions.length ? (
        <Alert variant="warning">No codebook is published in this study yet. A study lead must publish a codebook version before anyone can code.</Alert>
      ) : null}

      <Row className="g-2 align-items-end mb-3">
        <Col md={4}>
          <Form.Label className="small mb-0">Codebook version</Form.Label>
          <Form.Select value={versionId || ''} onChange={(e) => set('version', e.target.value)}>
            {(versions || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </Form.Select>
        </Col>
        <Col md={4}>
          <Form.Label className="small mb-0">Activity</Form.Label>
          <Form.Select value={activity} onChange={(e) => set('activity', e.target.value)}>
            <option value="">All activities</option>
            {activities.map((a) => <option key={a.title} value={a.title}>{a.title} ({a.units})</option>)}
          </Form.Select>
        </Col>
        <Col md={4}>
          <div className="small mb-1">You have coded {counts.coded} of {counts.total}{counts.flagged ? ` (${counts.flagged} flagged)` : ''}</div>
          <ProgressBar now={counts.total ? (100 * counts.coded) / counts.total : 0} />
        </Col>
      </Row>

      <ButtonGroup size="sm" className="mb-2">
        {['all', 'uncoded', 'coded', 'flagged'].map((s) => (
          <Button key={s} variant={status === s ? 'primary' : 'outline-primary'} onClick={() => set('status', s === 'all' ? '' : s)}>{s}</Button>
        ))}
      </ButtonGroup>

      <Card>
        <Table hover size="sm" className="mb-0 align-middle">
          <thead><tr><th>#</th><th>Activity</th><th>Group</th><th>Question</th><th>Steps</th><th>Outcome</th><th>You</th></tr></thead>
          <tbody>
            {(list?.units || []).map((u) => (
              <tr key={u.id} onClick={() => navigate(`/units/${u.id}?version=${versionId}`)} style={{ cursor: 'pointer' }}>
                <td><Link to={`/units/${u.id}?version=${versionId}`} onClick={(e) => e.stopPropagation()}>{u.sequence}</Link></td>
                <td className="small">{u.activityTitle}</td>
                <td className="small"><code>{u.groupRef}</code></td>
                <td>{u.questionId}{u.focusStep ? <span className="small text-muted"> · step {u.focusStep}</span> : null}</td>
                <td>{u.steps ?? ''}</td>
                <td className="small">{OUTCOME_LABELS[u.outcome] || u.outcome}</td>
                <td><Badge bg={STATUS_BADGE[u.status]} text={u.status === 'uncoded' ? 'dark' : undefined}>{u.status}</Badge></td>
              </tr>
            ))}
            {list && !list.units.length ? <tr><td colSpan={7} className="text-center text-muted py-3">Nothing here.</td></tr> : null}
          </tbody>
        </Table>
      </Card>
      {list && list.matching > PAGE ? (
        <div className="d-flex align-items-center gap-2 mt-2 small">
          <Button size="sm" variant="outline-secondary" disabled={offset === 0} onClick={() => set('offset', String(Math.max(0, offset - PAGE)))}>Previous</Button>
          <span>{offset + 1}–{Math.min(offset + PAGE, list.matching)} of {list.matching}</span>
          <Button size="sm" variant="outline-secondary" disabled={offset + PAGE >= list.matching} onClick={() => set('offset', String(offset + PAGE))}>Next</Button>
        </div>
      ) : null}
    </Container>
  );
}
