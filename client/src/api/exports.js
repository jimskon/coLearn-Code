// Downloads are plain links (the session cookie goes with them).
export const codingsCsvUrl = (datasetId, versionId) => `/api/exports/dataset/${datasetId}/codings.csv?versionId=${versionId}`;
