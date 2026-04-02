/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import api from '../api/api';
import { Container, Typography, Box, Paper, Grid, Button } from '@mui/material';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Link as RouterLink } from 'react-router-dom';

export default function ReportsView() {
  const [monthlyData, setMonthlyData] = useState([]);
  const [yearlyData, setYearlyData] = useState([]);

  const formatINR = (value) => {
    const num = Number(value);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(Number.isFinite(num) ? num : 0);
  };

  async function fetchReports() {
    try {
      const [monthlyRes, yearlyRes] = await Promise.all([
        api.get('/reports/monthly'),
        api.get('/reports/yearly')
      ]);
      setMonthlyData(monthlyRes.data);
      setYearlyData(yearlyRes.data);
    } catch (err) {
      console.error("Failed to fetch reports", err);
    }
  }

  useEffect(() => {
    fetchReports();
  }, []);

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Financial Reports
        </Typography>
        <Button component={RouterLink} to="/" variant="contained" color="primary">
          Back to Dashboard
        </Button>
      </Box>

      <Grid container spacing={4}>
        <Grid item xs={12}>
          <Paper elevation={3} sx={{ p: 3, height: 400 }}>
            <Typography variant="h5" gutterBottom>Monthly Spending</Typography>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(value) => formatINR(value)} />
                <Legend />
                <Bar dataKey="income" fill="#4caf50" name="Income" />
                <Bar dataKey="expense" fill="#f44336" name="Expense" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Paper elevation={3} sx={{ p: 3, height: 400 }}>
            <Typography variant="h5" gutterBottom>Yearly Trends</Typography>
            <ResponsiveContainer width="100%" height="85%">
              <LineChart data={yearlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(value) => formatINR(value)} />
                <Legend />
                <Line type="monotone" dataKey="income" stroke="#4caf50" name="Income" strokeWidth={3} />
                <Line type="monotone" dataKey="expense" stroke="#f44336" name="Expense" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}
