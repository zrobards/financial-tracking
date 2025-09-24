const express = require('express');
const router = express.Router();
const { readData, writeData } = require('../utils/dataStore');

// Get all expenses
router.get('/', async (req, res) => {
  try {
    const data = await readData();
    res.json(data.expenses || []);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load expenses' });
  }
});

// Get single expense by ID
router.get('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const expense = (data.expenses || []).find(x => x.id === id);
    if (!expense) return res.status(404).json({ error: 'Expense not found' });
    res.json(expense);
  } catch (e) {
    res.status(500).json({ error: 'Failed to get expense' });
  }
});

// Add expense
router.post('/', async (req, res) => {
  try {
    const data = await readData();
    const newExpense = {
      id: Date.now(),
      date: req.body.date,
      amount: parseFloat(req.body.amount),
      vendor: req.body.vendor,
      category: req.body.category,
      deductible: req.body.deductible,
      description: req.body.description,
      timestamp: new Date().toISOString()
    };
    data.expenses = data.expenses || [];
    data.expenses.unshift(newExpense);
    await writeData(data);
    res.json({ success: true, expense: newExpense });
  } catch (e) {
    res.status(500).json({ error: 'Failed to save expense' });
  }
});

// Update expense
router.put('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const idx = (data.expenses || []).findIndex(x => x.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Expense not found' });
    data.expenses[idx] = {
      ...data.expenses[idx],
      date: req.body.date,
      amount: parseFloat(req.body.amount),
      vendor: req.body.vendor,
      category: req.body.category,
      deductible: req.body.deductible,
      description: req.body.description,
      lastModified: new Date().toISOString()
    };
    await writeData(data);
    res.json({ success: true, expense: data.expenses[idx] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

// Delete expense
router.delete('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const idx = (data.expenses || []).findIndex(x => x.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Expense not found' });
    const deleted = data.expenses[idx];
    data.expenses.splice(idx, 1);
    await writeData(data);
    res.json({ success: true, deletedExpense: deleted });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});

module.exports = router;
