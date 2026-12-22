import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Switch, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { api, errorText } from '../api';
import { useAuth } from '../auth';

export default function Admin() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const load = useCallback(() => api('/admin/users').then(setUsers).catch((e) => setError(errorText(e))), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (u) => {
    try {
      await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } });
      setError('');
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const runReminders = async () => {
    try {
      setResult(await api('/admin/reminders/run', { method: 'POST' }));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <Typography variant="h4" gutterBottom data-testid="page-title">Administracja</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }} data-testid="admin-error">{error}</Alert>}

      <Box sx={{ mb: 3 }}>
        <Button variant="contained" onClick={runReminders} data-testid="run-reminders">Wyślij przypomnienia (24 h)</Button>
        {result && <Alert severity="info" sx={{ mt: 1 }} data-testid="reminders-result">Wysłano przypomnień: {result.sent}</Alert>}
      </Box>

      <Table size="small" data-testid="users-table">
        <TableHead>
          <TableRow><TableCell>E-mail</TableCell><TableCell>Imię i nazwisko</TableCell><TableCell>Rola</TableCell><TableCell>Aktywne</TableCell></TableRow>
        </TableHead>
        <TableBody>
          {users.map((u) => (
            <TableRow key={u.id} data-testid={`user-row-${u.id}`}>
              <TableCell>{u.email}</TableCell>
              <TableCell>{u.name}</TableCell>
              <TableCell>{u.role}</TableCell>
              <TableCell>
                <Switch checked={u.active} disabled={u.id === user.id} onChange={() => toggle(u)} inputProps={{ 'data-testid': `user-active-${u.id}` }} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
