import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Alert, Box, Button, Link, List, ListItem, ListItemText, Paper, Typography } from '@mui/material';
import { api, download, errorText } from '../api';
import { useAuth } from '../auth';
import { STATUS_LABEL, fmt } from './Bookings';

export default function BookingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const staffLike = user.role !== 'CLIENT';
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      setB(await api(`/bookings/${id}`));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (status) => {
    try {
      setB({ ...b, ...(await api(`/bookings/${id}`, { method: 'PATCH', body: { status } })) });
      setInfo(`Status zmieniony na: ${STATUS_LABEL[status]}`);
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      await api(`/bookings/${id}/attachments`, { method: 'POST', form });
      setInfo('Załącznik dodany');
      setError('');
      load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      fileRef.current.value = '';
    }
  };

  const removeAttachment = async (attId) => {
    try {
      await api(`/attachments/${attId}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  if (!b) return error ? <Alert severity="error" data-testid="detail-error">{error}</Alert> : <Typography>Ładowanie…</Typography>;

  const actions = [];
  if (staffLike && b.status === 'PENDING') actions.push(['CONFIRMED', 'Potwierdź', 'primary']);
  if (staffLike && b.status === 'CONFIRMED') actions.push(['DONE', 'Zakończ', 'success']);
  if (['PENDING', 'CONFIRMED'].includes(b.status)) actions.push(['CANCELLED', 'Anuluj rezerwację', 'error']);

  return (
    <>
      <Link component={RouterLink} to="/bookings" data-testid="back-to-list">← Rezerwacje</Link>
      <Typography variant="h4" sx={{ my: 2 }} data-testid="page-title">Rezerwacja #{b.id}</Typography>
      {info && <Alert severity="success" onClose={() => setInfo('')} sx={{ mb: 2 }} data-testid="detail-info">{info}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} data-testid="detail-error">{error}</Alert>}

      <Paper sx={{ p: 2, mb: 2 }} data-testid="booking-details">
        <Typography data-testid="d-customer">Klient: {b.customer.firstName} {b.customer.lastName}</Typography>
        <Typography data-testid="d-service">Usługa: {b.service.name}</Typography>
        <Typography data-testid="d-staff">Pracownik: {b.staff.name}</Typography>
        <Typography data-testid="d-time">Termin: {fmt(b.startsAt)} – {fmt(b.endsAt)}</Typography>
        <Typography data-testid="d-status">Status: {STATUS_LABEL[b.status]}</Typography>
        {b.notes && <Typography data-testid="d-notes">Uwagi: {b.notes}</Typography>}
      </Paper>

      <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
        {actions.map(([status, label, color]) => (
          <Button key={status} variant="contained" color={color} onClick={() => setStatus(status)} data-testid={`action-${status}`}>{label}</Button>
        ))}
        <Button variant="outlined" data-testid="download-pdf" onClick={() => download(`/bookings/${b.id}/protocol.pdf`, `protokol-${b.id}.pdf`).catch((e) => setError(errorText(e)))}>
          Pobierz protokół PDF
        </Button>
      </Box>

      <Typography variant="h6">Załączniki</Typography>
      <List dense data-testid="attachments-list">
        {b.attachments.length === 0 && <ListItem data-testid="attachments-empty"><ListItemText primary="Brak załączników" /></ListItem>}
        {b.attachments.map((a) => (
          <ListItem key={a.id} data-testid={`attachment-${a.id}`} secondaryAction={
            <>
              <Button size="small" onClick={() => download(`/attachments/${a.id}/download`, a.originalName)} data-testid={`attachment-download-${a.id}`}>Pobierz</Button>
              {staffLike && <Button size="small" color="error" onClick={() => removeAttachment(a.id)} data-testid={`attachment-delete-${a.id}`}>Usuń</Button>}
            </>
          }>
            <ListItemText primary={a.originalName} secondary={`${(a.size / 1024).toFixed(1)} KB`} />
          </ListItem>
        ))}
      </List>
      <Button component="label" variant="outlined" data-testid="upload-button">
        Dodaj plik (JPG, PNG, PDF do 2 MB)
        <input ref={fileRef} type="file" hidden onChange={upload} data-testid="upload-input" accept=".jpg,.jpeg,.png,.pdf" />
      </Button>
    </>
  );
}
