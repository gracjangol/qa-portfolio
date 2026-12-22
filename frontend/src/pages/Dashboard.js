import React, { useEffect, useState } from 'react';
import { Alert, Card, CardContent, Grid, Typography } from '@mui/material';
import { api, errorText } from '../api';

const TILES = [
  { key: 'customers', label: 'Klienci' },
  { key: 'upcoming', label: 'Nadchodzące wizyty' },
  { key: 'pending', label: 'Oczekujące na potwierdzenie' },
  { key: 'done', label: 'Zrealizowane' },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/dashboard').then(setData).catch((e) => setError(errorText(e)));
  }, []);

  return (
    <>
      <Typography variant="h4" gutterBottom data-testid="page-title">
        Panel
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Grid container spacing={2}>
        {TILES.map((t) => (
          <Grid item xs={12} sm={6} md={3} key={t.key}>
            <Card>
              <CardContent>
                <Typography color="text.secondary">{t.label}</Typography>
                <Typography variant="h3" data-testid={`tile-${t.key}`}>
                  {data ? data[t.key] : '…'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </>
  );
}
