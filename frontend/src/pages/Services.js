import React, { useEffect, useState } from 'react';
import { Alert, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { api, errorText } from '../api';

export default function Services() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/services').then(setItems).catch((e) => setError(errorText(e)));
  }, []);

  return (
    <>
      <Typography variant="h4" gutterBottom data-testid="page-title">Usługi</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Table size="small" data-testid="services-table">
        <TableHead>
          <TableRow>
            <TableCell>Nazwa</TableCell>
            <TableCell>Czas (min)</TableCell>
            <TableCell>Cena (PLN)</TableCell>
            <TableCell>Aktywna</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((s) => (
            <TableRow key={s.id} data-testid={`service-row-${s.id}`}>
              <TableCell>{s.name}</TableCell>
              <TableCell>{s.durationMin}</TableCell>
              <TableCell>{(s.priceCents / 100).toFixed(2)}</TableCell>
              <TableCell>{s.active ? 'Tak' : 'Nie'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
