import { useState, useEffect, useRef } from 'react';
import api from '../api/api';
import {
  Typography, Box, Button, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, MenuItem, Select, FormControl, InputLabel,
  Snackbar, Alert, CircularProgress
} from '@mui/material';

export default function TransactionsView() {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState('');
  const [initCategoriesLoading, setInitCategoriesLoading] = useState(false);
  const [filters, setFilters] = useState({ date: '', categoryId: '', minAmount: '', maxAmount: '' });
  const [open, setOpen] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [formData, setFormData] = useState({ id: null, amount: '', date: '', description: '', categoryId: '', aiCategory: null, predictionConfidence: null });
  const [saveError, setSaveError] = useState('');
  const [categoryManuallySelected, setCategoryManuallySelected] = useState(false);
  const [descriptionDirty, setDescriptionDirty] = useState(false);

  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const showToast = (severity, message) => {
    setToast({ open: true, severity, message });
  };

  const getToday = () => new Date().toISOString().split('T')[0];

  const formatINR = (value) => {
    const num = Number(value);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(Number.isFinite(num) ? num : 0);
  };

  useEffect(() => {
    fetchTransactions();
    fetchCategories();
  }, []);

  const autoCategorizeRequestIdRef = useRef(0);
  const lastAutoFailDescriptionRef = useRef('');
  const categoryIdRef = useRef(formData.categoryId);

  useEffect(() => {
    categoryIdRef.current = formData.categoryId;
  }, [formData.categoryId]);

  useEffect(() => {
    const rawDesc = formData.description || '';
    const desc = rawDesc.trim();

    if (!open) return;
    if (!descriptionDirty) return;
    if (!desc) return;
    if (categoryManuallySelected) return;
    if (categoriesLoading || categories.length === 0) return;

    const requestId = ++autoCategorizeRequestIdRef.current;
    const timeoutId = window.setTimeout(async () => {
      // Rule-based suggestions first (faster and cheaper than AI).
      const descLower = desc.toLowerCase();
      const keywordToCategory = [
        { keywords: ['rent'], name: 'Rent' },
        { keywords: ['uber', 'lyft', 'taxi', 'flight', 'airline', 'hotel', 'train'], name: 'Travel' },
        { keywords: ['electric', 'water', 'internet', 'wifi', 'gas', 'utility'], name: 'Utilities' },
        { keywords: ['netflix', 'movie', 'concert', 'game', 'spotify', 'entertainment'], name: 'Entertainment' },
        { keywords: ['grocery', 'food', 'restaurant', 'cafe', 'coffee', 'supermarket', 'pizza', 'burger'], name: 'Food' },
      ];

      const rule = keywordToCategory.find((r) => r.keywords.some((k) => descLower.includes(k)));
      if (rule) {
        const match = categories.find(
          (c) => c.name && c.name.toLowerCase() === rule.name.toLowerCase()
        );
        if (match) {
          setFormData((prev) => ({
            ...prev,
            categoryId: match.id,
            aiCategory: match.name,
            predictionConfidence: 1.0,
          }));
        }
        if (autoCategorizeRequestIdRef.current === requestId) {
          setIsPredicting(false);
        }
        return;
      }

      setIsPredicting(true);
      try {
        const res = await api.post('/ai/categorize', { description: desc });
        const suggested = res.data?.category;

        if (suggested && typeof suggested === 'string' && suggested !== 'Other') {
          const match = categories.find(
            (c) => c.name && c.name.toLowerCase() === suggested.toLowerCase()
          );

          if (match) {
            setFormData((prev) => ({
              ...prev,
              categoryId: match.id,
              aiCategory: match.name,
              predictionConfidence: 0.95,
            }));
            return;
          }
        }

        // Auto category failed -> ask user to select manually (do not block saving).
        const shouldToast =
          !categoryIdRef.current && lastAutoFailDescriptionRef.current !== desc;
        if (shouldToast) {
          lastAutoFailDescriptionRef.current = desc;
          showToast('error', 'Auto category failed, please select manually');
        }
      } catch (err) {
        console.error('Auto category failed', err);
        const shouldToast =
          !categoryIdRef.current && lastAutoFailDescriptionRef.current !== desc;
        if (shouldToast) {
          lastAutoFailDescriptionRef.current = desc;
          showToast('error', 'Auto category failed, please select manually');
        }
      } finally {
        if (autoCategorizeRequestIdRef.current === requestId) {
          setIsPredicting(false);
        }
      }
    }, 700);

    return () => window.clearTimeout(timeoutId);
  }, [formData.description, categoryManuallySelected, categoriesLoading, categories, open, descriptionDirty]);

  const fetchTransactions = async () => {
    try {
      const transRes = await api.get('/transactions');
      setTransactions(transRes.data || []);
    } catch (err) {
      console.error('Failed to fetch transactions', err);
    }
  };

  const fetchCategories = async () => {
    setCategoriesLoading(true);
    setCategoriesError('');
    try {
      const catRes = await api.get('/categories');
      setCategories(catRes.data || []);
    } catch (err) {
      console.error('Failed to load categories', err);
      setCategoriesError('Failed to load categories');
      setCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const handleOpen = (tx = null) => {
    const today = getToday();
    if (tx) {
      setFormData({ id: tx.id, amount: tx.amount, date: tx.date || today, description: tx.description || '', categoryId: tx.category?.id || '', aiCategory: tx.aiCategory || null, predictionConfidence: tx.predictionConfidence || null });
    } else {
      setFormData({ id: null, amount: '', date: today, description: '', categoryId: '', aiCategory: null, predictionConfidence: null });
    }
    setSaveError('');
    setCategoryManuallySelected(false);
    setDescriptionDirty(false);
    lastAutoFailDescriptionRef.current = '';
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setSaveError('');
    setIsPredicting(false);
    setCategoryManuallySelected(false);
    setDescriptionDirty(false);
    setFormData({ id: null, amount: '', date: getToday(), description: '', categoryId: '', aiCategory: null, predictionConfidence: null });
  };

  const handleSave = async () => {
    setSaveError('');

    const amountNumber =
      typeof formData.amount === 'number' ? formData.amount : parseFloat(formData.amount);
    const categoryIdNumber =
      typeof formData.categoryId === 'number' ? formData.categoryId : parseFloat(formData.categoryId);

    if (!Number.isFinite(amountNumber)) {
      setSaveError('Please enter a valid amount');
      return;
    }
    if (!formData.date) {
      setSaveError('Please select a date');
      return;
    }
    if (!Number.isFinite(categoryIdNumber)) {
      setSaveError('Please select category');
      return;
    }

    setSaveLoading(true);

    // Backend expects a Transaction object: include `category` but do not send `categoryId`.
    const payload = {
      amount: amountNumber,
      date: formData.date,
      description: formData.description,
      category: { id: categoryIdNumber },
      aiCategory: formData.aiCategory,
      predictionConfidence: formData.predictionConfidence
    };

    try {
      if (formData.id) {
        await api.put(`/transactions/${formData.id}`, payload);
      } else {
        await api.post('/transactions', payload);
      }

      showToast('success', 'Transaction saved successfully');
      fetchTransactions();
      window.dispatchEvent(new Event('transactionsUpdated'));
      handleClose();
    } catch (err) {
      console.error("Failed to save transaction", err);
      showToast('error', err.response?.data?.message || 'Failed to save transaction');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/transactions/${id}`);
      fetchTransactions();
      window.dispatchEvent(new Event('transactionsUpdated'));
    } catch (err) {
      console.error("Failed to delete", err);
    }
  };

  // Add default categories if empty
  const handleAddDefaultCategories = async () => {
    try {
      setInitCategoriesLoading(true);
      await api.post('/categories/init');
      showToast('success', 'Categories initialized successfully');
      await fetchCategories();
      window.dispatchEvent(new Event('transactionsUpdated'));
    } catch (err) {
      console.error(err);
      showToast('error', err.response?.data?.message || 'Failed to initialize categories');
    } finally {
      setInitCategoriesLoading(false);
    }
  };

  const isSaveDisabled =
    isPredicting || saveLoading;

  const filteredTransactions = transactions.filter((tx) => {
    const txDate = tx.date ? String(tx.date) : '';
    const txCategoryId = tx.category?.id != null ? String(tx.category.id) : '';
    const txAmount = Number(tx.amount);

    if (filters.date && txDate !== filters.date) return false;
    if (filters.categoryId && txCategoryId !== String(filters.categoryId)) return false;
    if (filters.minAmount && Number.isFinite(Number(filters.minAmount)) && txAmount < Number(filters.minAmount)) return false;
    if (filters.maxAmount && Number.isFinite(Number(filters.maxAmount)) && txAmount > Number(filters.maxAmount)) return false;
    return true;
  });

  const downloadCSV = () => {
    const escapeCsv = (value) => {
      const str = value == null ? '' : String(value);
      if (str.includes('"') || str.includes(',') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = ['id', 'date', 'amount', 'type', 'category', 'description'];
    const rows = filteredTransactions.map((tx) => ([
      tx.id,
      tx.date,
      tx.amount,
      tx.category?.type || tx.type,
      tx.category?.name,
      tx.description
    ]));

    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'transactions.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const calculateBalance = () => {
    let balance = 0;
    transactions.forEach(tx => {
       if(tx.category?.type === 'INCOME') balance += tx.amount;
       else if(tx.category?.type === 'EXPENSE') balance -= tx.amount;
    });
    return balance;
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" mb={2}>
        <Typography variant="h5" fontWeight="bold">Balance: {formatINR(calculateBalance())}</Typography>
        <Box>
          {categoriesError && (
            <Alert severity="error" sx={{ mb: 2, mt: 1 }}>
              {categoriesError}
            </Alert>
          )}

          {categories.length === 0 && !categoriesLoading && (
            <Button
              variant="outlined"
              sx={{ mr: 2 }}
              onClick={handleAddDefaultCategories}
              disabled={initCategoriesLoading}
            >
              {initCategoriesLoading ? 'Initializing...' : 'Init Categories'}
            </Button>
          )}
          <Button variant="contained" color="primary" onClick={() => handleOpen()}>
            + New Transaction
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper} elevation={3}>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <TextField
          label="Date"
          type="date"
          value={filters.date}
          onChange={(e) => setFilters((prev) => ({ ...prev, date: e.target.value }))}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 180 }}
        />

        <FormControl sx={{ minWidth: 220 }}>
          <InputLabel>Category</InputLabel>
          <Select
            value={filters.categoryId}
            label="Category"
            onChange={(e) => setFilters((prev) => ({ ...prev, categoryId: e.target.value }))}
            disabled={categoriesLoading || categories.length === 0}
          >
            <MenuItem value="">All</MenuItem>
            {categories.map((cat) => (
              <MenuItem key={cat.id} value={cat.id}>{cat.name} ({cat.type})</MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          label="Min Amount"
          type="number"
          value={filters.minAmount}
          onChange={(e) => setFilters((prev) => ({ ...prev, minAmount: e.target.value }))}
          sx={{ minWidth: 140 }}
        />

        <TextField
          label="Max Amount"
          type="number"
          value={filters.maxAmount}
          onChange={(e) => setFilters((prev) => ({ ...prev, maxAmount: e.target.value }))}
          sx={{ minWidth: 140 }}
        />

        <Button
          variant="outlined"
          onClick={downloadCSV}
          disabled={filteredTransactions.length === 0}
          sx={{ alignSelf: 'center', ml: 'auto' }}
        >
          Export CSV
        </Button>
      </Box>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredTransactions.map((tx) => (
              <TableRow key={tx.id}>
                <TableCell>{tx.date}</TableCell>
                <TableCell sx={{ color: tx.category?.type === 'INCOME' ? 'success.main' : 'error.main', fontWeight: 'bold' }}>
                  {tx.category?.type === 'INCOME' ? '+' : '-'}
                  {formatINR(Math.abs(tx.amount || 0))}
                </TableCell>
                <TableCell>{tx.category?.name}</TableCell>
                <TableCell>{tx.description}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="primary" onClick={() => handleOpen(tx)}>Edit</Button>
                  <Button size="small" color="error" onClick={() => handleDelete(tx.id)}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
            {filteredTransactions.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>No transactions found. Add a new one to get started!</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{formData.id ? 'Edit Transaction' : 'Add Transaction'}</DialogTitle>
        <DialogContent>
          <TextField
            margin="dense" label="Amount" type="number" fullWidth
            value={formData.amount}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              setFormData((prev) => ({
                ...prev,
                amount: Number.isFinite(parsed) ? parsed : ''
              }));
            }}
          />
          <TextField
            margin="dense" label="Date" type="date" fullWidth InputLabelProps={{ shrink: true }}
            value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })}
          />
          <FormControl fullWidth margin="dense">
            <InputLabel>Category</InputLabel>
            <Select
              value={formData.categoryId}
              label="Category"
              onChange={(e) => {
                setCategoryManuallySelected(true);
                setFormData((prev) => ({
                  ...prev,
                  categoryId: e.target.value,
                  aiCategory: null,
                  predictionConfidence: null,
                }));
              }}
            >
              {categories.map((cat) => (
                <MenuItem key={cat.id} value={cat.id}>{cat.name} ({cat.type})</MenuItem>
              ))}
            </Select>
          </FormControl>
          {categoriesLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
              <CircularProgress size={24} />
            </Box>
          )}
          <TextField
            margin="dense"
            label={isPredicting ? "Auto categorizing..." : "Description"}
            type="text"
            fullWidth
            multiline
            rows={2}
            value={formData.description}
            onChange={(e) => {
              lastAutoFailDescriptionRef.current = '';
              setDescriptionDirty(true);
              setFormData((prev) => ({ ...prev, description: e.target.value }));
            }}
          />

          {saveError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {saveError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} variant="outlined" disabled={saveLoading}>Back</Button>
          <Button onClick={handleSave} variant="contained" color="primary" disabled={isSaveDisabled}>
            {saveLoading ? <CircularProgress size={18} sx={{ color: 'white', mr: 1 }} /> : null}
            {saveLoading ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={() => setToast(t => ({ ...t, open: false }))}
      >
        <Alert
          onClose={() => setToast(t => ({ ...t, open: false }))}
          severity={toast.severity}
          sx={{ width: '100%' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
