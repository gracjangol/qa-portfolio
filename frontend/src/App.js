import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import { ForgotPassword, ResetPassword } from './pages/PasswordPages';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Services from './pages/Services';
import Bookings from './pages/Bookings';
import BookingDetail from './pages/BookingDetail';
import Admin from './pages/Admin';

function Protected({ roles, children }) {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <CircularProgress />
      </Box>
    );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user } = useAuth();
  const home = user?.role === 'CLIENT' ? <Navigate to="/bookings" replace /> : <Dashboard />;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/" element={<Protected>{home}</Protected>} />
      <Route path="/customers" element={<Protected roles={['ADMIN', 'STAFF']}><Customers /></Protected>} />
      <Route path="/services" element={<Protected><Services /></Protected>} />
      <Route path="/bookings" element={<Protected><Bookings /></Protected>} />
      <Route path="/bookings/:id" element={<Protected><BookingDetail /></Protected>} />
      <Route path="/admin" element={<Protected roles={['ADMIN']}><Admin /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
