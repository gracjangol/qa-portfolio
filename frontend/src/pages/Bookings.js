import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, MenuItem, Pagination,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { api, download, errorText, qs } from '../api';
import { useAuth } from '../auth';

export const STATUS_LABEL = { PENDING: 'Oczekująca', CONFIRMED: 'Potwierdzona', CANCELLED: 'Anulowana', DONE: 'Zrealizowana' };
export const fmt = (iso) => new Date(iso).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' });

export default function Bookings() {
  const { user } = useAuth();
  const staffLike = user.role !== 'CLIENT';
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [dialog, setDialog] = useState(null);
  const [formError, setFormError] = useState('');
  const [lookups, setLookups] = useState({ customers: [], services: [], staff: [] });

  const load = useCallback(async () => {
    try {
      setData(await api(`/bookings${qs({ status, from: from && new Date(from).toISOString(), to: to && new Date(`${to}T23:59:59`).toISOString(), page, pageSize: 10, sort: 'startsAt:desc' })}`));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }, [status, from, to, page]);

  useEffect(() => { load(); }, [load]);

  const openDialog = async () => {
    setFormError('');
    const [services, staff, customers] = await Promise.all([
      api('/services?active=true'),
      api('/staff'),
      staffLike ? api('/customers?pageSize=100&sort=lastName:asc') : Promise.resolve({ items: [] }),
    ]);
    setLookups({ services, staff, customers: customers.items });
    setDialog({ customerId: '', serviceId: '', staffId: '', startsAt: '', notes: '' });
  };

  const setField = (k) => (e) => setDialog((d) => ({ ...d, [k]: e.target.value }));

  const save = async () => {
    setFormError('');
    try {
      const body = {
        serviceId: Number(dialog.serviceId),
        staffId: Number(dialog.staffId),
        startsAt: dialog.startsAt ? new Date(dialog.startsAt).toISOString() : '',
        notes: dialog.notes || null,
      };
      if (staffLike) body.customerId = Number(dialog.customerId);
      await api('/bookings', { method: 'POST', body });
      setDialog(null);
      setInfo('Rezerwacja utworzona');
      setPage(1);
      load();
    } catch (e) {
      setFormError(errorText(e));
    }
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ flexGrow: 1 }} data-testid="page-title">Rezerwacje</Typography>
        {staffLike && (
          <Button variant="outlined" data-testid="bookings-export" onClick={() => download(`/bookings/export.csv${qs({ status })}`, 'rezerwacje.csv').catch((e) => setError(errorText(e)))}>
            Eksport CSV
          </Button>
        )}
        <Button variant="contained" data-testid="booking-add" onClick={openDialog}>Nowa rezerwacja</Button>
      </Box>

      {info && <Alert severity="success" onClose={() => setInfo('')} sx={{ mb: 2 }} data-testid="bookings-info">{info}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} data-testid="bookings-error">{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField size="small" select label="Status" value={status} sx={{ minWidth: 180 }} onChange={(e) => { setStatus(e.target.value); setPage(1); }} SelectProps={{ SelectDisplayProps: { 'data-testid': 'bookings-status-filter' } }}>
          <MenuItem value="">Wszystkie</MenuItem>
          {Object.entries(STATUS_LABEL).map(([v, l]) => <MenuItem key={v} value={v} data-testid={`bstatus-option-${v}`}>{l}</MenuItem>)}
        </TextField>
        <TextField size="small" type="date" label="Od" InputLabelProps={{ shrink: true }} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} inputProps={{ 'data-testid': 'bookings-from' }} />
        <TextField size="small" type="date" label="Do" InputLabelProps={{ shrink: true }} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} inputProps={{ 'data-testid': 'bookings-to' }} />
      </Box>

      <Table size="small" data-testid="bookings-table">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell><TableCell>Termin</TableCell><TableCell>Klient</TableCell>
            <TableCell>Usługa</TableCell><TableCell>Pracownik</TableCell><TableCell>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {data.items.map((b) => (
            <TableRow key={b.id} data-testid={`booking-row-${b.id}`}>
              <TableCell><Link component={RouterLink} to={`/bookings/${b.id}`} data-testid={`booking-link-${b.id}`}>{b.id}</Link></TableCell>
              <TableCell>{fmt(b.startsAt)}</TableCell>
              <TableCell>{b.customer.firstName} {b.customer.lastName}</TableCell>
              <TableCell>{b.service.name}</TableCell>
              <TableCell>{b.staff.name}</TableCell>
              <TableCell data-testid={`booking-status-${b.id}`}>{STATUS_LABEL[b.status]}</TableCell>
            </TableRow>
          ))}
          {data.items.length === 0 && <TableRow><TableCell colSpan={6} data-testid="bookings-empty">Brak rezerwacji</TableCell></TableRow>}
        </TableBody>
      </Table>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
        <Typography variant="body2" data-testid="bookings-total">Razem: {data.total}</Typography>
        <Pagination count={data.totalPages} page={page} onChange={(_e, p) => setPage(p)} data-testid="bookings-pagination" />
      </Box>

      <Dialog open={!!dialog} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>Nowa rezerwacja</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 1 }} data-testid="form-error">{formError}</Alert>}
          {dialog && (
            <>
              {staffLike && (
                <TextField margin="dense" fullWidth select label="Klient" value={dialog.customerId} onChange={setField('customerId')} SelectProps={{ SelectDisplayProps: { 'data-testid': 'bf-customer' } }}>
                  {lookups.customers.map((c) => <MenuItem key={c.id} value={c.id} data-testid={`bf-customer-${c.id}`}>{c.lastName} {c.firstName}</MenuItem>)}
                </TextField>
              )}
              <TextField margin="dense" fullWidth select label="Usługa" value={dialog.serviceId} onChange={setField('serviceId')} SelectProps={{ SelectDisplayProps: { 'data-testid': 'bf-service' } }}>
                {lookups.services.map((s) => <MenuItem key={s.id} value={s.id} data-testid={`bf-service-${s.id}`}>{s.name} ({s.durationMin} min)</MenuItem>)}
              </TextField>
              <TextField margin="dense" fullWidth select label="Pracownik" value={dialog.staffId} onChange={setField('staffId')} SelectProps={{ SelectDisplayProps: { 'data-testid': 'bf-staff' } }}>
                {lookups.staff.map((s) => <MenuItem key={s.id} value={s.id} data-testid={`bf-staff-${s.id}`}>{s.name}</MenuItem>)}
              </TextField>
              <TextField margin="dense" fullWidth type="datetime-local" label="Termin" InputLabelProps={{ shrink: true }} value={dialog.startsAt} onChange={setField('startsAt')} inputProps={{ 'data-testid': 'bf-startsAt' }} />
              <TextField margin="dense" fullWidth multiline minRows={2} label="Uwagi" value={dialog.notes} onChange={setField('notes')} inputProps={{ 'data-testid': 'bf-notes' }} />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} data-testid="bf-cancel">Anuluj</Button>
          <Button variant="contained" onClick={save} data-testid="bf-save">Zapisz</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
