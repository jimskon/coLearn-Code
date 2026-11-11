import React from 'react';
import { Container, Nav, Navbar, NavDropdown } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';

export default function AppNavbar() {
  const { user, logout } = useUser();
  const navigate = useNavigate();
  return (
    <Navbar bg="dark" variant="dark" expand="md" className="mb-3">
      <Container fluid>
        <Navbar.Brand as={Link} to="/">coLearn-Code</Navbar.Brand>
        {user ? (
          <>
            <Navbar.Toggle aria-controls="main-nav" />
            <Navbar.Collapse id="main-nav">
              <Nav className="me-auto">
                <Nav.Link as={Link} to="/">Studies</Nav.Link>
                {user.role === 'admin' ? <Nav.Link as={Link} to="/users">Users</Nav.Link> : null}
              </Nav>
              <Nav>
                <NavDropdown title={user.name} align="end">
                  <NavDropdown.Item as={Link} to="/account">Change password</NavDropdown.Item>
                  <NavDropdown.Divider />
                  <NavDropdown.Item onClick={async () => { await logout(); navigate('/login'); }}>Sign out</NavDropdown.Item>
                </NavDropdown>
              </Nav>
            </Navbar.Collapse>
          </>
        ) : null}
      </Container>
    </Navbar>
  );
}
