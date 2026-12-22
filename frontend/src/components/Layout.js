import React from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Button, Container, Box, Chip } from '@mui/material';
import { useAuth } from '../auth';

const NAV = [
  { to: '/', label: 'Panel', id: 'nav-dashboard', roles: ['ADMIN', 'STAFF'] },
  { to: '/customers', label: 'Klienci', id: 'nav-customers', roles: ['ADMIN', 'STAFF'] },
  { to: '/services', label: 'Usługi', id: 'nav-services', roles: ['ADMIN', 'STAFF', 'CLIENT'] },
  { to: '/bookings', label: 'Rezerwacje', id: 'nav-bookings', roles: ['ADMIN', 'STAFF', 'CLIENT'] },
  { to: '/admin', label: 'Administracja', id: 'nav-admin', roles: ['ADMIN'] },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <AppBar position="static" elevation={1}>
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h6" sx={{ mr: 2 }} data-testid="app-title">
            ReservaDesk
          </Typography>
          {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
            <Button key={n.to} color="inherit" component={RouterLink} to={n.to} data-testid={n.id}>
              {n.label}
            </Button>
          ))}
          <Box sx={{ flexGrow: 1 }} />
          <Chip size="small" label={user.role} data-testid="user-role" sx={{ bgcolor: 'rgba(255,255,255,.2)', color: 'inherit' }} />
          <Typography variant="body2" data-testid="user-name">
            {user.name}
          </Typography>
          <Button
            color="inherit"
            data-testid="logout"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Wyloguj
          </Button>
        </Toolbar>
      </AppBar>
      <Container sx={{ py: 3 }}>{children}</Container>
    </>
  );
}
