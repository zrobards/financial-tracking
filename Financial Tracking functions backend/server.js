const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;
const DATA_FILE = './data/financial_data.json';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialize data file and directory
async function initializeData() {
    try {
        // Create data directory if it doesn't exist
        await fs.access('./data');
        console.log('✅ Data directory exists');
    } catch (error) {
        await fs.mkdir('./data', { recursive: true });
        console.log('✅ Created data directory');
    }
    
    try {
        // Check if data file exists
        await fs.access(DATA_FILE);
        console.log('📊 Financial data file exists');
    } catch (error) {
        // Create initial sample data
        const initialData = {
            expenses: [
                {
                    id: 1,
                    date: '2025-09-09',
                    amount: 450.00,
                    vendor: 'State Farm Insurance',
                    category: 'Professional Insurance',
                    deductible: 'Yes',
                    description: 'Professional liability insurance - quarterly payment'
                },
                {
                    id: 2,
                    date: '2025-09-08',
                    amount: 89.99,
                    vendor: 'Verizon Wireless',
                    category: 'Office Expenses',
                    deductible: 'Yes',
                    description: 'Business phone and internet service'
                },
                {
                    id: 3,
                    date: '2025-09-07',
                    amount: 200.00,
                    vendor: 'Big Red Bus Fund',
                    category: 'Marketing & Advertising',
                    deductible: 'Yes',
                    description: 'Mental health awareness community outreach project'
                },
                {
                    id: 4,
                    date: '2025-09-06',
                    amount: 75.50,
                    vendor: 'Office Depot',
                    category: 'Office Expenses',
                    deductible: 'Yes',
                    description: 'Paper, folders, and office supplies for client files'
                }
            ],
            income: [
                {
                    id: 1,
                    date: '2025-09-09',
                    amount: 150.00,
                    source: 'Private Pay Client',
                    serviceType: 'Individual Therapy',
                    paymentMethod: 'Square',
                    description: 'Individual therapy session - 50 minutes'
                },
                {
                    id: 2,
                    date: '2025-09-08',
                    amount: 200.00,
                    source: 'Court-Ordered Services',
                    serviceType: 'Family Therapy',
                    paymentMethod: 'Check',
                    description: 'Court-mandated family therapy evaluation'
                },
                {
                    id: 3,
                    date: '2025-09-07',
                    amount: 120.00,
                    source: 'Insurance Reimbursement',
                    serviceType: 'Individual Therapy',
                    paymentMethod: 'ACH/Direct Deposit',
                    description: 'Blue Cross reimbursement for therapy sessions'
                }
            ]
        };
        
        await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        console.log('📊 Created sample financial data');
    }
}

// Helper functions for data operations
async function readData() {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading data:', error);
        return { expenses: [], income: [] };
    }
}

async function writeData(data) {
    try {
        await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error writing data:', error);
        throw error;
    }
}

// API Routes

// Dashboard data endpoint
app.get('/api/dashboard', async (req, res) => {
    try {
        const data = await readData();
        
        // Calculate totals
        const totalExpenses = data.expenses.reduce((sum, exp) => sum + exp.amount, 0);
        const totalIncome = data.income.reduce((sum, inc) => sum + inc.amount, 0);
        const deductibleExpenses = data.expenses
            .filter(exp => exp.deductible === 'Yes')
            .reduce((sum, exp) => sum + exp.amount, 0);
        
        const netProfit = totalIncome - totalExpenses;
        const estimatedTaxSavings = deductibleExpenses * 0.25; // 25% tax bracket assumption
        
        const dashboardData = {
            totalIncome: totalIncome,
            totalExpenses: totalExpenses,
            netProfit: netProfit,
            deductibleExpenses: deductibleExpenses,
            estimatedTaxSavings: estimatedTaxSavings,
            expenseCount: data.expenses.length,
            incomeCount: data.income.length
        };
        
        console.log('📊 Dashboard data requested');
        res.json(dashboardData);
        
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ error: 'Failed to load dashboard data' });
    }
});

// EXPENSE ENDPOINTS

// Get all expenses
app.get('/api/expenses', async (req, res) => {
    try {
        const data = await readData();
        console.log(`📋 Expenses requested: ${data.expenses.length} items`);
        res.json(data.expenses || []);
    } catch (error) {
        console.error('Expenses error:', error);
        res.status(500).json({ error: 'Failed to load expenses' });
    }
});

// Get single expense by ID (for editing)
app.get('/api/expenses/:id', async (req, res) => {
    try {
        const data = await readData();
        const expenseId = parseInt(req.params.id);
        const expense = data.expenses.find(exp => exp.id === expenseId);
        
        if (!expense) {
            return res.status(404).json({ error: 'Expense not found' });
        }
        
        console.log(`📋 Single expense requested: ID ${expenseId}`);
        res.json(expense);
    } catch (error) {
        console.error('Get expense error:', error);
        res.status(500).json({ error: 'Failed to get expense' });
    }
});

// Add new expense
app.post('/api/expenses', async (req, res) => {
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
        
        // Add to beginning of array (most recent first)
        data.expenses.unshift(newExpense);
        await writeData(data);
        
        console.log(`✅ Added expense: ${newExpense.vendor} - $${newExpense.amount}`);
        res.json({ success: true, expense: newExpense });
        
    } catch (error) {
        console.error('Add expense error:', error);
        res.status(500).json({ error: 'Failed to save expense' });
    }
});

// Update expense
app.put('/api/expenses/:id', async (req, res) => {
    try {
        const data = await readData();
        const expenseId = parseInt(req.params.id);
        const expenseIndex = data.expenses.findIndex(exp => exp.id === expenseId);
        
        if (expenseIndex === -1) {
            return res.status(404).json({ error: 'Expense not found' });
        }
        
        // Update the expense
        data.expenses[expenseIndex] = {
            ...data.expenses[expenseIndex],
            date: req.body.date,
            amount: parseFloat(req.body.amount),
            vendor: req.body.vendor,
            category: req.body.category,
            deductible: req.body.deductible,
            description: req.body.description,
            lastModified: new Date().toISOString()
        };
        
        await writeData(data);
        
        console.log(`✏️ Updated expense: ${data.expenses[expenseIndex].vendor} - $${data.expenses[expenseIndex].amount}`);
        res.json({ success: true, expense: data.expenses[expenseIndex] });
        
    } catch (error) {
        console.error('Update expense error:', error);
        res.status(500).json({ error: 'Failed to update expense' });
    }
});

// Delete expense
app.delete('/api/expenses/:id', async (req, res) => {
    try 
    {
        const data = await readData();
        const expenseId = parseInt(req.params.id);
        const expenseIndex = data.expenses.findIndex(exp => exp.id === expenseId);

        if (expenseIndex === -1) 
        {
            return res.status(404).json({ error: 'Expense not found' });
        }

        const deletedExpense = data.expenses[expenseIndex];
        data.expenses.splice(expenseIndex, 1);
        await writeData(data);

        console.log(`🗑️ Deleted expense: ${deletedExpense.vendor} - $${deletedExpense.amount}`);
        res.json({ success: true, deletedExpense });
    } 
    catch (error) 
    {
        console.error('Delete expense error:', error);
        res.status(500).json({ error: 'Failed to delete expense' });
    }
});

// INCOME ENDPOINTS

// Get all income
app.get('/api/income', async (req, res) => {
    try {
        const data = await readData();
        console.log(`💰 Income requested: ${data.income.length} items`);
        res.json(data.income || []);
    } catch (error) {
        console.error('Income error:', error);
        res.status(500).json({ error: 'Failed to load income' });
    }
});

// Get single income by ID (for editing)
app.get('/api/income/:id', async (req, res) => {
    try {
        const data = await readData();
        const incomeId = parseInt(req.params.id);
        const income = data.income.find(inc => inc.id === incomeId);
        
        if (!income) {
            return res.status(404).json({ error: 'Income not found' });
        }
        
        console.log(`💰 Single income requested: ID ${incomeId}`);
        res.json(income);
    } catch (error) {
        console.error('Get income error:', error);
        res.status(500).json({ error: 'Failed to get income' });
    }
});

// Add new income
app.post('/api/income', async (req, res) => {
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
        
        // Ensure income array exists
        if (!data.income) data.income = [];
        
        // Add to beginning of array (most recent first)
        data.income.unshift(newIncome);
        await writeData(data);
        
        console.log(`✅ Added income: ${newIncome.source} - $${newIncome.amount}`);
        res.json({ success: true, income: newIncome });
        
    } catch (error) {
        console.error('Add income error:', error);
        res.status(500).json({ error: 'Failed to save income' });
    }
});

// Update income
app.put('/api/income/:id', async (req, res) => {
    try {
        const data = await readData();
        const incomeId = parseInt(req.params.id);
        const incomeIndex = data.income.findIndex(inc => inc.id === incomeId);
        
        if (incomeIndex === -1) {
            return res.status(404).json({ error: 'Income not found' });
        }
        
        // Update the income
        data.income[incomeIndex] = {
            ...data.income[incomeIndex],
            date: req.body.date,
            amount: parseFloat(req.body.amount),
            source: req.body.source,
            serviceType: req.body.serviceType,
            paymentMethod: req.body.paymentMethod,
            description: req.body.description,
            lastModified: new Date().toISOString()
        };
        
        await writeData(data);
        
        console.log(`✏️ Updated income: ${data.income[incomeIndex].source} - $${data.income[incomeIndex].amount}`);
        res.json({ success: true, income: data.income[incomeIndex] });
        
    } catch (error) {
        console.error('Update income error:', error);
        res.status(500).json({ error: 'Failed to update income' });
    }
});

// Delete income
app.delete('/api/income/:id', async (req, res) => {
    try {
        const data = await readData();
        const incomeId = parseInt(req.params.id);
        const incomeIndex = data.income.findIndex(inc => inc.id === incomeId);
        
        if (incomeIndex === -1) {
            return res.status(404).json({ error: 'Income not found' });
        }
        
        const deletedIncome = data.income[incomeIndex];
        data.income.splice(incomeIndex, 1);
        await writeData(data);
        
        console.log(`🗑️ Deleted income: ${deletedIncome.source} - $${deletedIncome.amount}`);
        res.json({ success: true, deletedIncome });
        
    } catch (error) {
        console.error('Delete income error:', error);
        res.status(500).json({ error: 'Failed to delete income' });
    }
});

// Export data for tax preparation
app.get('/api/export/csv', async (req, res) => {
    try {
        const data = await readData();
        const year = req.query.year || new Date().getFullYear();
        
        // Filter expenses for the specified year and only deductible ones
        const yearExpenses = data.expenses.filter(exp => 
            new Date(exp.date).getFullYear() == year && exp.deductible === 'Yes'
        );
        
        // Create CSV content
        const csvHeaders = 'Date,Amount,Vendor,Category,Description\n';
        const csvData = yearExpenses.map(exp => 
            `"${exp.date}","${exp.amount}","${exp.vendor}","${exp.category}","${exp.description}"`
        ).join('\n');
        
        const csvContent = csvHeaders + csvData;
        
        // Set response headers for file download
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="business_expenses_${year}.csv"`);
        
        console.log(`📥 CSV export requested for ${year}: ${yearExpenses.length} deductible expenses`);
        res.send(csvContent);
        
    } catch (error) {
        console.error('Export error:', error);
        res.status(500).json({ error: 'Failed to export data' });
    }
});

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Handle 404 for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});

// Start server
async function startServer() {
    try {
        console.log('🚀 Starting Dad\'s Financial Tracking System...');
        console.log('');
        
        // Initialize data
        await initializeData();
        
        // Start listening
        app.listen(PORT, () => {
            console.log('');
            console.log('=====================================');
            console.log('✅ SERVER RUNNING SUCCESSFULLY!');
            console.log('=====================================');
            console.log(`🌐 URL: http://localhost:${PORT}`);
            console.log('💼 Features Ready:');
            console.log('   • Complete expense tracking');
            console.log('   • Income management'); 
            console.log('   • Tax optimization calculations');
            console.log('   • CSV export for tax preparation');
            console.log('   • Real-time profit/loss tracking');
            console.log('   • ✨ Edit & Delete functionality');
            console.log('=====================================');
            console.log('💡 Open your browser to: http://localhost:3000');
            console.log('📱 Ready to track your dad\'s business finances!');
            console.log('');
        });
        
    } catch (error) {
        console.error('❌ Server failed to start:', error);
        process.exit(1);
    }
}

// Error handling for unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Error handling for uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    process.exit(1);
});

// Start the server
startServer();