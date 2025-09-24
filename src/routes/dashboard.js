const express = require('express');
const router = express.Router();
const { readData } = require('../utils/dataStore');

router.get('/', async (req, res) => {
  try {
    const data = await readData();
    const totalExpenses = (data.expenses || []).reduce((s, e) => s + e.amount, 0);
    const totalIncome = (data.income || []).reduce((s, i) => s + i.amount, 0);
    const deductibleExpenses = (data.expenses || [])
      .filter(e => e.deductible === 'Yes')
      .reduce((s, e) => s + e.amount, 0);
    const netProfit = totalIncome - totalExpenses;
    const estimatedTaxSavings = deductibleExpenses * 0.25;
    res.json({
      totalIncome,
      totalExpenses,
      netProfit,
      deductibleExpenses,
      estimatedTaxSavings,
      expenseCount: (data.expenses || []).length,
      incomeCount: (data.income || []).length
    });
  } catch (e) {
    res.status(500).json({ error: 'Failed to load dashboard data' });
  }
});

module.exports = router;
