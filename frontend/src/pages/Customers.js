import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Pagination,
  Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Typography,
} from '@mui/material';
import { api, errorText, qs } from '../api';
import { useAuth } from '../auth';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', status: 'ACTIVE', notes: '' };
const STATUS_LABEL = { ACTIVE: 'Aktywny', INACTIVE: 'Nieaktywny', VIP: 'VIP' };

export default function Customers() {
  const { user } = useAuth();
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ field: 'lastName', dir: 'asc' });
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { id?, form }
  const [formError, setFormError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api(`/customers${qs({ q, status, page, pageSize: 10, sort: `${sort.field}:${sort.dir}` })}`));
      setError('');
    } catch (e) {
      setError(errorText(e));
    }
  }, [q, status, page, sort]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce wyszukiwarki
    return () => clearTimeout(t);
  }, [load]);

  const save = async () => {
    setFormError('');
    const { id, form } = dialog;
    const body = { ...form, phone: form.phone || null, notes: form.notes || null };
    try {
      await api(id ? `/customers/${id}` : '/customers', { method: id ? 'PUT' : 'POST', body });
      setDialog(null);
      setInfo(id ? 'Klient zaktualizowany' : 'Klient dodany');
      load();
    } catch (e) {
      setFormError(errorText(e));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Usunąć klienta ${c.firstName} ${c.lastName}?`)) return;
    try {
      await api(`/customers/${c.id}`, { method: 'DELETE' });
      setInfo('Klient usunięty');
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const sortBy = (field) => setSort((s) => ({ field, dir: s.field === field && s.dir === 'asc' ? 'desc' : 'asc' }));
  const setField = (k) => (e) => setDialog((d) => ({ ...d, form: { ...d.form, [k]: e.target.value } }));

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="h4" sx={{ flexGrow: 1 }} data-testid="page-title">
          Klienci
        </Typography>
        <Button variant="contained" data-testid="customer-add" onClick={() => { setFormError(''); setDialog({ form: EMPTY }); }}>
          Dodaj klienta
        </Button>
      </Box>

      {info && <Alert severity="success" onClose={() => setInfo('')} sx={{ mb: 2 }} data-testid="customers-info">{info}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} data-testid="customers-error">{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField size="small" label="Szukaj" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} inputProps={{ 'data-testid': 'customers-search' }} />
        <TextField size="small" select label="Status" value={status} sx={{ minWidth: 160 }} onChange={(e) => { setStatus(e.target.value); setPage(1); }} SelectProps={{ SelectDisplayProps: { 'data-testid': 'customers-status-filter' } }}>
          <MenuItem value="">Wszystkie</MenuItem>
          {Object.entries(STATUS_LABEL).map(([v, l]) => <MenuItem key={v} value={v} data-testid={`status-option-${v}`}>{l}</MenuItem>)}
        </TextField>
      </Box>

      <Table size="small" data-testid="customers-table">
        <TableHead>
          <TableRow>
            <TableCell sortDirection={sort.field === 'lastName' ? sort.dir : false}>
              <TableSortLabel active={sort.field === 'lastName'} direction={sort.dir} onClick={() => sortBy('lastName')} data-testid="sort-lastName">Nazwisko i imię</TableSortLabel>
            </TableCell>
            <TableCell>
              <TableSortLabel active={sort.field === 'email'} direction={sort.dir} onClick={() => sortBy('email')} data-testid="sort-email">E-mail</TableSortLabel>
            </TableCell>
            <TableCell>Telefon</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Akcje</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {data.items.map((c) => (
            <TableRow key={c.id} data-testid={`customer-row-${c.id}`}>
              <TableCell>{c.lastName} {c.firstName}</TableCell>
              <TableCell>{c.email}</TableCell>
              <TableCell>{c.phone}</TableCell>
              <TableCell>{STATUS_LABEL[c.status]}</TableCell>
              <TableCell align="right">
                <Button size="small" data-testid={`customer-edit-${c.id}`} onClick={() => { setFormError(''); setDialog({ id: c.id, form: { ...EMPTY, ...c, phone: c.phone || '', notes: c.notes || '' } }); }}>Edytuj</Button>
                {user.role === 'ADMIN' && <Button size="small" color="error" data-testid={`customer-delete-${c.id}`} onClick={() => remove(c)}>Usuń</Button>}
              </TableCell>
            </TableRow>
          ))}
          {data.items.length === 0 && (
            <TableRow><TableCell colSpan={5} data-testid="customers-empty">Brak wyników</TableCell></TableRow>
          )}
        </TableBody>
      </Table>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
        <Typography variant="body2" data-testid="customers-total">Razem: {data.total}</Typography>
        <Pagination count={data.totalPages} page={page} onChange={(_e, p) => setPage(p)} data-testid="customers-pagination" />
      </Box>

      <Dialog open={!!dialog} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle data-testid="customer-dialog-title">{dialog?.id ? 'Edycja klienta' : 'Nowy klient'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 1 }} data-testid="form-error">{formError}</Alert>}
          {dialog && (
            <>
              <TextField margin="dense" fullWidth label="Imię" value={dialog.form.firstName} onChange={setField('firstName')} inputProps={{ 'data-testid': 'cf-firstName' }} />
              <TextField margin="dense" fullWidth label="Nazwisko" value={dialog.form.lastName} onChange={setField('lastName')} inputProps={{ 'data-testid': 'cf-lastName' }} />
              <TextField margin="dense" fullWidth label="E-mail" value={dialog.form.email} onChange={setField('email')} inputProps={{ 'data-testid': 'cf-email' }} />
              <TextField margin="dense" fullWidth label="Telefon" value={dialog.form.phone} onChange={setField('phone')} inputProps={{ 'data-testid': 'cf-phone' }} />
              <TextField margin="dense" fullWidth select label="Status" value={dialog.form.status} onChange={setField('status')} SelectProps={{ SelectDisplayProps: { 'data-testid': 'cf-status' } }}>
                {Object.entries(STATUS_LABEL).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
              </TextField>
              <TextField margin="dense" fullWidth multiline minRows={2} label="Notatki" value={dialog.form.notes} onChange={setField('notes')} inputProps={{ 'data-testid': 'cf-notes' }} />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} data-testid="cf-cancel">Anuluj</Button>
          <Button variant="contained" onClick={save} data-testid="cf-save">Zapisz</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
