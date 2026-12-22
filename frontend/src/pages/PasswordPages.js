import React, { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, Link, Paper, TextField, Typography } from '@mui/material';
import { api, errorText } from '../api';

const Shell = ({ title, children, onSubmit }) => (
  <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8, px: 2 }}>
    <Paper sx={{ p: 4, width: 380 }} component="form" onSubmit={onSubmit} noValidate>
      <Typography variant="h5" gutterBottom>
        {title}
      </Typography>
      {children}
      <Box sx={{ mt: 2 }}>
        <Link component={RouterLink} to="/login">
          Wróć do logowania
        </Link>
      </Box>
    </Paper>
  </Box>
);

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <Shell title="Reset hasła" onSubmit={submit}>
      {done && (
        <Alert severity="success" sx={{ mb: 2 }} data-testid="forgot-success">
          Jeśli konto istnieje, wysłaliśmy instrukcję resetu hasła.
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} data-testid="forgot-error">
          {error}
        </Alert>
      )}
      <TextField label="E-mail" type="email" fullWidth margin="normal" value={email} onChange={(e) => setEmail(e.target.value)} inputProps={{ 'data-testid': 'forgot-email' }} />
      <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }} data-testid="forgot-submit">
        Wyślij instrukcję
      </Button>
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token') || '', password } });
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <Shell title="Nowe hasło" onSubmit={submit}>
      {done && (
        <Alert severity="success" sx={{ mb: 2 }} data-testid="reset-success">
          Hasło zmienione. Przekierowanie do logowania…
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} data-testid="reset-error">
          {error}
        </Alert>
      )}
      <TextField label="Nowe hasło" type="password" fullWidth margin="normal" value={password} onChange={(e) => setPassword(e.target.value)} inputProps={{ 'data-testid': 'reset-password' }} />
      <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }} data-testid="reset-submit">
        Zapisz hasło
      </Button>
    </Shell>
  );
}
