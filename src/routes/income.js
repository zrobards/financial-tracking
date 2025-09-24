const express = require('express');
const router = express.Router();
const { readData, writeData } = require('../utils/dataStore');

// Get all income
router.get('/', async (req, res) => {
  try {
    const data = await readData();
    res.json(data.income || []);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load income' });
  }
});

// Get single income by ID
router.get('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const inc = (data.income || []).find(x => x.id === id);
    if (!inc) return res.status(404).json({ error: 'Income not found' });
    res.json(inc);
  } catch (e) {
    res.status(500).json({ error: 'Failed to get income' });
  }
});

// Add income
router.post('/', async (req, res) => {
  try {
    const data = await readData();
    const newIncome = {
      id: Date.now(),
      date: req.body.date,
      amount: parseFloat(req.body.amount),
      source: req.body.source,
      serviceType: req.body.serviceType,
      paymentMethod: req.body.paymentMethod,
      description: req.body.description,
      timestamp: new Date().toISOString()
    };
    data.income = data.income || [];
    data.income.unshift(newIncome);
    await writeData(data);
    res.json({ success: true, income: newIncome });
  } catch (e) {
    res.status(500).json({ error: 'Failed to save income' });
  }
});

// Update income
router.put('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const idx = (data.income || []).findIndex(x => x.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Income not found' });
    data.income[idx] = {
      ...data.income[idx],
      date: req.body.date,
      amount: parseFloat(req.body.amount),
      source: req.body.source,
      serviceType: req.body.serviceType,
      paymentMethod: req.body.paymentMethod,
      description: req.body.description,
      lastModified: new Date().toISOString()
    };
    await writeData(data);
    res.json({ success: true, income: data.income[idx] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update income' });
  }
});

// Delete income
router.delete('/:id', async (req, res) => {
  try {
    const data = await readData();
    const id = parseInt(req.params.id);
    const idx = (data.income || []).findIndex(x => x.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Income not found' });
    const deleted = data.income[idx];
    data.income.splice(idx, 1);
    await writeData(data);
    res.json({ success: true, deletedIncome: deleted });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete income' });
  }
});

module.exports = router;
