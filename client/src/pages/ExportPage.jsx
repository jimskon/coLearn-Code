import React from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { useParams } from 'react-router-dom';
import { getStudy } from '../api/studies';
import { codingsCsvUrl } from '../api/exports';
import usePublishedVersions from '../hooks/usePublishedVersions';
import PageHeader from '../components/PageHeader';
import ErrorAlert from '../components/ErrorAlert';

export default function ExportPage() {
  const { studyId } = useParams();
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [datasetId, setDatasetId] = React.useState('');
  const [versionId, setVersionId] = React.useState('');
  const versions = usePublishedVersions(studyId);

  React.useEffect(() => {
    getStudy(studyId).then((d) => { setData(d); setDatasetId(String(d.datasets[0]?.id || '')); }).catch(setError);
  }, [studyId]);
  React.useEffect(() => { if (!versionId && versions?.length) setVersionId(String(versions[0].id)); }, [versions, versionId]);

  if (!data) return <Container><ErrorAlert error={error} /></Container>;

  return (
    <Container style={{ maxWidth: 720 }}>
      <PageHeader title="Export codings" crumbs={[{ label: 'Studies', to: '/' }, { label: data.study.name, to: `/studies/${studyId}` }]} />
      <Card>
        <Card.Body>
          <p className="small text-muted">
            One row per coding: the unit (group pseudonym, question, step), the coder, then one column per code
            (multiple choices joined with <code>;</code>, yes/no as 1/0), the flag, and notes. The group and question
            columns join back to coLearn-AI&apos;s exports.
          </p>
          <Form.Group className="mb-3">
            <Form.Label>Dataset</Form.Label>
            <Form.Select value={datasetId} onChange={(e) => setDatasetId(e.target.value)}>
              {data.datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Codebook version</Form.Label>
            <Form.Select value={versionId} onChange={(e) => setVersionId(e.target.value)}>
              {(versions || []).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </Form.Select>
          </Form.Group>
          {datasetId && versionId ? (
            <Button as="a" href={codingsCsvUrl(datasetId, versionId)}>Download CSV</Button>
          ) : (
            <Alert variant="info" className="mb-0">A dataset and a published codebook version are needed.</Alert>
          )}
        </Card.Body>
      </Card>
    </Container>
  );
}
