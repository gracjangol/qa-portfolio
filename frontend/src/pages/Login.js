import React, { useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Link, Paper, TextField, Typography } from '@mui/material';
import { useAuth } from '../auth';
import { errorText } from '../api';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8, px: 2 }}>
      <Paper sx={{ p: 4, width: 380 }} component="form" onSubmit={submit} noValidate>
        <Typography variant="h5" gutterBottom data-testid="login-title">
          Logowanie do ReservaDesk
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} data-testid="login-error">
            {error}
          </Alert>
        )}
        <TextField label="E-mail" type="email" fullWidth margin="normal" value={email} onChange={(e) => setEmail(e.target.value)} inputProps={{ 'data-testid': 'login-email' }} />
        <TextField label="Hasło" type="password" fullWidth margin="normal" value={password} onChange={(e) => setPassword(e.target.value)} inputProps={{ 'data-testid': 'login-password' }} />
        <Button type="submit" variant="contained" fullWidth sx={{ mt: 2 }} disabled={busy} data-testid="login-submit">
          Zaloguj
        </Button>
        <Box sx={{ mt: 2 }}>
          <Link component={RouterLink} to="/forgot-password" data-testid="forgot-link">
            Nie pamiętam hasła
          </Link>
        </Box>
      </Paper>
    </Box>
  );
}
