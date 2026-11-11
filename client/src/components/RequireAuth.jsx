import React from 'react';
import { Container, Spinner } from 'react-bootstrap';
import { Navigate, useLocation } from 'react-router-dom';
import { useUser } from '../context/UserContext';

export default function RequireAuth({ children, admin = false }) {
  const { user, loading } = useUser();
  const location = useLocation();
  if (loading) return <Container className="py-5 text-center"><Spinner animation="border" /></Container>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}
