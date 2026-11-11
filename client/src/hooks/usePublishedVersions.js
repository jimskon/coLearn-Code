import React from 'react';
import { listCodebooks } from '../api/codebooks';

/** Every published codebook version in a study, newest first within each codebook. */
export default function usePublishedVersions(studyId) {
  const [versions, setVersions] = React.useState(null);
  React.useEffect(() => {
    if (!studyId) return;
    listCodebooks(studyId)
      .then((d) => setVersions(d.codebooks.flatMap((cb) => cb.versions
        .filter((v) => v.status === 'published')
        .map((v) => ({ id: v.id, label: `${cb.name} — v${v.versionNumber}`, codebookId: cb.id })))))
      .catch(() => setVersions([]));
  }, [studyId]);
  return versions;
}
