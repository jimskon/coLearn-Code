import React from 'react';
import { Alert } from 'react-bootstrap';

/** Shows an error message and, when the server sent them, its detail lines. */
export default function ErrorAlert({ error, onClose }) {
  if (!error) return null;
  const details = Array.isArray(error.details) ? error.details : [];
  return (
    <Alert variant="danger" dismissible={!!onClose} onClose={onClose}>
      {error.message || String(error)}
      {details.length ? (
        <ul className="mb-0 mt-2 small">
          {details.slice(0, 20).map((d, i) => <li key={i}>{d}</li>)}
          {details.length > 20 ? <li>…and {details.length - 20} more</li> : null}
        </ul>
      ) : null}
    </Alert>
  );
}
