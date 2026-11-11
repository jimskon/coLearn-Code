import React from 'react';
import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <Container className="py-5 text-center">
      <h1 className="h4">Page not found</h1>
      <Link to="/">Back to studies</Link>
    </Container>
  );
}
