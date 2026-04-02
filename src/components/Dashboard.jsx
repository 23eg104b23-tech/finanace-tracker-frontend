/* eslint-disable react-hooks/set-state-in-effect */
import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContextBase';
import { ThemeModeContext } from '../context/ThemeModeContextBase';
import api from '../api/api';
import { Container, Typography, Box, Button, Grid, Paper, Card, CardContent, TextField } from '@mui/material';
import { PieChart, Pie, Cell, Tooltip as PieTooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as BarTooltip } from 'recharts';
import TransactionsView from './TransactionsView';
import { Link as RouterLink } from 'react-router-dom';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#AF19FF', '#FF19A3'];

export default function Dashboard() {
  const { currentUser, logout } = useContext(AuthContext);
  const { mode, toggleTheme } = useContext(ThemeModeContext);
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, balance: 0 });
  const [categoryData, setCategoryData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [topSpendingCategory, setTopSpendingCategory] = useState(null);
  const [monthlyAvgExpense, setMonthlyAvgExpense] = useState(0);
  const [monthlySpendingByCategory, setMonthlySpendingByCategory] = useState({});
  const [budgetsByCategory, setBudgetsByCategory] = useState({});
  const [aiInsights, setAiInsights] = useState(null);
  const [aiPredictions, setAiPredictions] = useState(null);

  const formatINR = (value) => {
    const num = Number(value);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(Number.isFinite(num) ? num : 0);
  };

  useEffect(() => {
    if (!currentUser?.id) return;
    try {
      const key = `budgets_${currentUser.id}`;
      const raw = localStorage.getItem(key);
      if (raw) setBudgetsByCategory(JSON.parse(raw));
    } catch (e) {
      console.warn('Failed to load budgets from localStorage', e);
    }
  }, [currentUser?.id]);

  async function fetchAiData() {
    try {
      const { data: insights } = await api.get('/ai/insights');
      setAiInsights(insights.message);
      const { data: preds } = await api.get('/ai/predictions');
      setAiPredictions(preds);
    } catch (err) {
      console.error("Failed to fetch AI insights", err);
    }
  }

  async function fetchDashboardData() {
    try {
      const summaryRes = await api.get('/dashboard/summary');
      setSummary(summaryRes.data);

      const transRes = await api.get('/transactions');
      const allTransactions = transRes.data || [];
      const expenses = allTransactions.filter(t => (t.type === 'EXPENSE' || t.category?.type === 'EXPENSE'));

      const catMap = {};
      expenses.forEach(t => {
        const catName = t.category?.name || 'Uncategorized';
        catMap[catName] = (catMap[catName] || 0) + (t.amount || 0);
      });
      const pieData = Object.keys(catMap).map(key => ({ name: key, value: catMap[key] }));
      setCategoryData(pieData);

      const topEntry = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];
      setTopSpendingCategory(topEntry ? { name: topEntry[0], amount: topEntry[1] } : null);

      // Monthly budget warnings: compute current-month expense by category.
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const spentByCat = {};
      allTransactions.forEach((t) => {
        const txType = t.type || t.category?.type;
        const txDate = t.date ? String(t.date) : '';
        if (txType !== 'EXPENSE' && txType !== 'Expense') return;
        if (!txDate.startsWith(monthKey)) return;
        const catName = t.category?.name || 'Uncategorized';
        spentByCat[catName] = (spentByCat[catName] || 0) + (t.amount || 0);
      });
      setMonthlySpendingByCategory(spentByCat);

      const monthRes = await api.get('/reports/monthly');
      setMonthlyData(monthRes.data);
      const months = Array.isArray(monthRes.data) ? monthRes.data : [];
      const avg = months.length
        ? months.reduce((sum, m) => sum + (m.expense || 0), 0) / months.length
        : 0;
      setMonthlyAvgExpense(avg);
    } catch (err) {
      console.error("Failed to fetch dashboard data", err);
    }
  }

  useEffect(() => {
    const handler = () => {
      if (!currentUser?.id) return;
      fetchDashboardData();
    };

    window.addEventListener('transactionsUpdated', handler);
    return () => window.removeEventListener('transactionsUpdated', handler);
  }, [currentUser?.id]);

  useEffect(() => {
    fetchDashboardData();
    fetchAiData();
  }, []);

  const saveBudgets = () => {
    if (!currentUser?.id) return;
    try {
      const key = `budgets_${currentUser.id}`;
      localStorage.setItem(key, JSON.stringify(budgetsByCategory));
    } catch (e) {
      console.warn('Failed to save budgets', e);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
        <Typography variant="h4" component="h1" fontWeight="bold">
          Welcome, {currentUser?.username}!
        </Typography>
        <Box>
           <Button
             component={RouterLink}
             to="/reports"
             variant="outlined"
             sx={{ mr: 2, transition: 'transform 0.2s', '&:hover': { transform: 'translateY(-1px)' } }}
           >
             View Reports
           </Button>
           <Button
             variant="outlined"
             sx={{ mr: 2, transition: 'transform 0.2s', '&:hover': { transform: 'translateY(-1px)' } }}
             onClick={toggleTheme}
           >
             {mode === 'dark' ? 'Light Mode' : 'Dark Mode'}
           </Button>
           <Button
             variant="contained"
             color="secondary"
             onClick={logout}
             sx={{ transition: 'transform 0.2s', '&:hover': { transform: 'translateY(-1px)' } }}
           >
             Logout
           </Button>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} md={4}>
          <Card elevation={3} sx={{ bgcolor: 'success.light', color: 'white', minHeight: 140 }}>
            <CardContent>
              <Typography variant="h6">Total Income</Typography>
              <Typography variant="h4" fontWeight="bold">{formatINR(summary.totalIncome)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card elevation={3} sx={{ bgcolor: 'error.light', color: 'white', minHeight: 140 }}>
            <CardContent>
              <Typography variant="h6">Total Expense</Typography>
              <Typography variant="h4" fontWeight="bold">{formatINR(summary.totalExpense)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card elevation={3} sx={{ bgcolor: 'info.main', color: 'white', minHeight: 140 }}>
            <CardContent>
              <Typography variant="h6">Current Balance</Typography>
              <Typography variant="h4" fontWeight="bold">{formatINR(summary.balance)}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* AI Insights Section */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} md={6}>
          <Paper
            elevation={3}
            sx={{
              p: 3,
              height: '100%',
              minHeight: 220,
              background: 'linear-gradient(to right, #dbeafe, #bfdbfe)',
              border: '1px solid #3b82f6',
              color: '#1e3a8a',
              borderRadius: 2,
            }}
          >
            <Typography variant="h6" gutterBottom sx={{ color: '#1e3a8a' }}>
              📊 AI Spending Insights
            </Typography>
            {aiInsights ? (
              <Typography variant="body1">{aiInsights}</Typography>
            ) : (
              <Typography variant="body2" color="textSecondary">Loading insights...</Typography>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper
            elevation={3}
            sx={{
              p: 3,
              height: '100%',
              minHeight: 220,
              background: 'linear-gradient(to right, #fee2e2, #fecaca)',
              border: '1px solid #ef4444',
              color: '#7f1d1d',
              borderRadius: 2,
            }}
          >
            <Typography variant="h6" gutterBottom sx={{ color: '#7f1d1d' }}>
              ⚠️ AI Budget Prediction
            </Typography>
            {aiPredictions ? (
              <Box>
                <Typography variant="body1" gutterBottom>{aiPredictions.warning}</Typography>
                <Typography variant="body2" color="textSecondary">
                  Predicted next month expense based on recent trends: <strong>{formatINR(aiPredictions.predictedExpense || 0)}</strong>
                </Typography>
                <Box sx={{ mt: 2 }}>
                  <Typography variant="body2" color="textSecondary">
                    Top spending category: <strong>{topSpendingCategory ? topSpendingCategory.name : '—'}</strong>
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Monthly average expense: <strong>{formatINR(monthlyAvgExpense)}</strong>
                  </Typography>
                </Box>
              </Box>
            ) : (
              <Typography variant="body2" color="textSecondary">Loading predictions...</Typography>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Charts section */}
      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} md={6}>
          <Paper elevation={3} sx={{ p: 2, height: 350, minHeight: 350 }}>
            <Typography variant="h6" gutterBottom>Category Wise Expenses</Typography>
            <ResponsiveContainer width="100%" height="85%">
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <PieTooltip formatter={(value) => formatINR(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={6}>
          <Paper elevation={3} sx={{ p: 2, height: 350 }}>
            <Typography variant="h6" gutterBottom>Monthly Trends</Typography>
            <ResponsiveContainer width="100%" height="85%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <BarTooltip formatter={(value) => formatINR(value)} />
                <Legend />
                <Bar dataKey="income" fill="#4caf50" name="Income" />
                <Bar dataKey="expense" fill="#f44336" name="Expense" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Transactions section triggers the same API under the hood */}
      <Box mb={2}>
        {/* Budget Limits (Demo: stored locally in browser) */}
        <Paper elevation={3} sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Budget Limits (Monthly)
          </Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Set a spending limit per category. Dashboard shows a warning when exceeded.
          </Typography>

          {categoryData.length === 0 ? (
            <Typography variant="body2" color="textSecondary">
              No expense data yet. Add a transaction first.
            </Typography>
          ) : (
            <Box sx={{ maxHeight: 260, overflowY: 'auto', pr: 1 }}>
              <Grid container spacing={2}>
                {categoryData.map((cat) => {
                  const spent = monthlySpendingByCategory[cat.name] || 0;
                  const budgetRaw = budgetsByCategory[cat.name];
                  const budget = budgetRaw === '' || budgetRaw == null ? null : Number(budgetRaw);
                  const exceeded = budget != null && Number.isFinite(budget) && budget > 0 && spent > budget;

                  return (
                    <Grid item xs={12} md={4} key={cat.name}>
                      <Paper variant="outlined" sx={{ p: 2 }}>
                        <Typography variant="subtitle1" fontWeight="bold">
                          {cat.name}
                        </Typography>
                        <TextField
                          label="Monthly Limit"
                          type="number"
                          value={budgetRaw ?? ''}
                          onChange={(e) =>
                            setBudgetsByCategory((prev) => ({
                              ...prev,
                              [cat.name]: e.target.value,
                            }))
                          }
                          fullWidth
                          sx={{ mt: 1 }}
                        />
                        {exceeded ? (
                          <Typography variant="caption" sx={{ color: 'error.main', display: 'block', mt: 1 }}>
                            Exceeded by {formatINR(Math.max(0, spent - budget))}
                          </Typography>
                        ) : (
                          <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>
                            Spent: {formatINR(spent)}
                          </Typography>
                        )}
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
            <Button variant="contained" onClick={saveBudgets} disabled={!currentUser?.id || categoryData.length === 0}>
              Save Budgets
            </Button>
          </Box>
        </Paper>

        <TransactionsView />
      </Box>
    </Container>
  );
}
