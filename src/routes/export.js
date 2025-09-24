const express = require('express');
const router = express.Router();
const { readData } = require('../utils/dataStore');

router.get('/csv', async (req, res) => {
  try {
    const data = await readData();
    const year = req.query.year || new Date().getFullYear();
    const yearExpenses = (data.expenses || []).filter(exp =>
      new Date(exp.date).getFullYear() == year && exp.deductible === 'Yes'
    );
    const csvHeaders = 'Date,Amount,Vendor,Category,Description\n';
    const csvData = yearExpenses.map(exp =>
      `"${exp.date}","${exp.amount}","${exp.vendor}","${exp.category}","${exp.description}"`
    ).join('\n');
    const csvContent = csvHeaders + csvData;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="business_expenses_${year}.csv"`);
    res.send(csvContent);
  } catch (e) {
    res.status(500).json({ error: 'Failed to export data' });
  }
});

module.exports = router;
