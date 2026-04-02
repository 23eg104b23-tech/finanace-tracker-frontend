import { useState } from 'react';
import api from '../api/api';
import { Container, Box, Typography, TextField, Button, Alert, Paper, CircularProgress } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export default function ForgotPassword() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [resetToken, setResetToken] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    setTempPassword('');
    setResetToken('');

    try {
      const res = await api.post('/auth/forgot-password', { identifier });
      const { tempPassword: tp, resetToken: rt } = res.data || {};
      setTempPassword(tp || '');
      setResetToken(rt || '');
      setSuccess('Temporary password generated. Use it to sign in.');
    } catch (err) {
      console.error('Forgot password failed', err);
      setError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="xs">
      <Box sx={{ marginTop: 8, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Paper elevation={4} sx={{ p: 4, width: '100%', borderRadius: 3 }}>
          <Typography component="h1" variant="h5" align="center" gutterBottom fontWeight="bold">
            Reset Password
          </Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

          {tempPassword && (
            <Alert severity="info" sx={{ mb: 2, wordBreak: 'break-word' }}>
              Temporary password: <strong>{tempPassword}</strong>
            </Alert>
          )}

          {/* token is returned for demo; reset-password endpoint exists for future use */}
          {resetToken && (
            <Alert severity="info" sx={{ mb: 2, wordBreak: 'break-word' }}>
              Reset token: <strong>{resetToken}</strong>
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
            <TextField
              margin="normal"
              required
              fullWidth
              label="Email or Username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoFocus
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2, py: 1.5, fontWeight: 'bold' }}
              disabled={loading || !identifier.trim()}
            >
              {loading ? <CircularProgress size={22} sx={{ color: 'white' }} /> : 'Generate Temporary Password'}
            </Button>

            <Box textAlign="center" sx={{ mt: 1 }}>
              <Button variant="text" component={RouterLink} to="/login">
                Back to Login
              </Button>
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
}

