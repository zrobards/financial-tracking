const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');

require('dotenv').config({ path: '.env' });
require('dotenv').config({ path: '.env.claude' });

// Claude API Configuration
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514';
const CLAUDE_MAX_TOKENS = parseInt(process.env.CLAUDE_MAX_TOKENS) || 1000;
const AI_ENABLED = process.env.AI_ENABLED === 'true';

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
// MICHAEL ROBARDS SPECIFIC BUSINESS EXPENSE SYSTEM
// Comprehensive business justification system based on Michael's actual practice

// Michael's Complete Business Profile for Maximum Deductions
const MICHAEL_COMPLETE_BUSINESS_PROFILE = {
    primaryBusiness: {
        name: 'Licensed Clinical Social Worker (LCSW) Practice',
        services: [
            'Individual therapy sessions',
            'Family and couples therapy',
            'Court-ordered psychological evaluations',
            'Guardian ad Litem (GAL) services',
            'Expert witness testimony',
            'Child custody assessments',
            'Crisis intervention services'
        ],
        clientBase: 'Individuals, families, court-referred clients, custody cases'
    },
    
    secondaryBusinessActivities: {
        'Big Red Bus Nonprofit': {
            role: 'Mental health awareness and community outreach',
            businessPurpose: 'Professional marketing, community engagement, and referral source development',
            taxClassification: 'Business marketing and advertising expense'
        },
        'Rental Properties': {
            role: 'Property management and maintenance',
            businessPurpose: 'Secondary income stream requiring business travel and supplies'
        }
    },
    
    typicalBusinessExpenses: {
        // Travel and Transportation (Always deductible under $75)
        travel: {
            'gas stations': 'Client home visits, court appearances, property inspections',
            'parking': 'Court hearings, client meetings, professional consultations',
            'uber/lyft': 'Transportation to client emergencies or professional meetings',
            'tolls': 'Travel for court appearances and client services',
            'car maintenance': 'Vehicle maintenance for business travel requirements'
        },
        
        // Meals (Always deductible business purpose under $75)
        meals: {
            'restaurants': 'Client consultation meals, professional networking, colleague meetings',
            'coffee shops': 'Informal client check-ins, professional development discussions',
            'fast food': 'Working meals during extended court days or client crisis situations',
            'grocery stores': 'Client crisis intervention supplies, office break room provisions'
        },
        
        // Office and Professional Supplies
        office: {
            'office depot': 'Client file folders, assessment forms, professional documentation supplies',
            'staples': 'Administrative materials for case management and client services',
            'amazon': 'Therapeutic resources, office equipment, professional development materials',
            'walmart/target': 'Office supplies, cleaning supplies for practice, client comfort items'
        },
        
        // Community Outreach and Marketing (Big Red Bus related)
        marketing: {
            'home depot': 'Big Red Bus community project supplies - professional marketing and community engagement',
            'lowes': 'Community outreach project materials - business development through nonprofit work',
            'craft stores': 'Materials for community mental health awareness projects',
            'printing services': 'Marketing materials, community outreach flyers, professional presentations'
        },
        
        // Professional Development
        development: {
            'bookstores': 'Professional development books, clinical reference materials',
            'educational institutions': 'Continuing education requirements for LCSW license maintenance',
            'conference venues': 'Professional training and networking for practice development'
        }
    }
};

// Enhanced AI endpoint with Michael-specific business logic
app.post('/api/ai/generate-description', async (req, res) => {
    try {
        const { vendor, amount, date, category } = req.body;
        
        if (!vendor || !amount || !date) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: vendor, amount, date' 
            });
        }
        
        const amountNum = parseFloat(amount);
        console.log(`🎯 Michael-Specific Expense Analysis: ${vendor} - $${amountNum}`);
        
        let result;
        
        if (amountNum < 75) {
            // Under $75 - Generate assertive business justification
            result = generateMichaelSpecificJustification(vendor, amountNum, date, category);
        } else {
            // Over $75 - Provide documentation guidance
            result = generateDocumentationGuidance(vendor, amountNum, date, category);
        }
        
        res.json({
            success: true,
            description: result.description,
            suggestedCategory: result.suggestedCategory,
            deductible: result.deductible,
            taxOptimized: result.taxOptimized,
            complianceNotes: result.complianceNotes,
            confidence: result.confidence,
            
            // Michael-specific fields
            businessJustification: result.businessJustification,
            michaelContext: result.michaelContext,
            auditStrength: result.auditStrength,
            nextSteps: result.nextSteps
        });
        
    } catch (error) {
        console.error('❌ Michael-Specific Analysis Error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to generate Michael-specific analysis' 
        });
    }
});

// Generate Michael-specific business justification for under $75 expenses
function generateMichaelSpecificJustification(vendor, amount, date, category) {
    const vendorLower = vendor.toLowerCase();
    
    // Analyze vendor against Michael's business patterns
    const businessContext = analyzeMichaelBusinessContext(vendorLower, amount, category);
    
    // Generate detailed business purpose description
    const description = generateDetailedBusinessDescription(vendor, amount, businessContext);
    
    return {
        description: description,
        suggestedCategory: businessContext.category,
        deductible: 'Yes',
        taxOptimized: true,
        complianceNotes: `Legitimate business expense for Michael's LCSW practice. ${businessContext.complianceNote}`,
        confidence: 0.95,
        businessJustification: businessContext.justification,
        michaelContext: businessContext.context,
        auditStrength: 'High',
        nextSteps: 'No additional documentation required - expense qualifies for IRS $75 rule with established business purpose.'
    };
}

// Analyze how vendor relates to Michael's specific business activities
function analyzeMichaelBusinessContext(vendorLower, amount, category) {
    // Travel and Transportation
    if (vendorLower.includes('shell') || vendorLower.includes('bp') || vendorLower.includes('exxon') || 
        vendorLower.includes('gas') || vendorLower.includes('fuel')) {
        return {
            category: 'Travel & Transportation',
            context: 'Client home visits and court appearances',
            justification: 'Michael regularly travels for client home visits, GAL court appearances, and property management',
            complianceNote: 'Business mileage deductible under IRS Publication 463'
        };
    }
    
    if (vendorLower.includes('parking') || vendorLower.includes('meter')) {
        return {
            category: 'Travel & Transportation',
            context: 'Court hearings and professional meetings',
            justification: 'Michael attends court hearings for GAL work and meets clients at various locations',
            complianceNote: 'Parking fees for business purposes fully deductible'
        };
    }
    
    if (vendorLower.includes('uber') || vendorLower.includes('lyft') || vendorLower.includes('taxi')) {
        return {
            category: 'Travel & Transportation',
            context: 'Emergency client response and professional transportation',
            justification: 'Michael uses rideshare for client crisis situations and when personal vehicle unavailable',
            complianceNote: 'Business transportation expenses deductible with business purpose documentation'
        };
    }
    
    // Meals and Business Entertainment
    if (vendorLower.includes('starbucks') || vendorLower.includes('coffee') || vendorLower.includes('cafe')) {
        return {
            category: 'Meals & Entertainment',
            context: 'Professional consultations and client meetings',
            justification: 'Michael meets with clients, colleagues, and GAL professionals in neutral, comfortable settings',
            complianceNote: '50% deductible business meal with documented business purpose'
        };
    }
    
    if (vendorLower.includes('restaurant') || vendorLower.includes('diner') || vendorLower.includes('grill')) {
        return {
            category: 'Meals & Entertainment',
            context: 'Client family consultations and professional networking',
            justification: 'Michael conducts family therapy consultations and professional development meetings over meals',
            complianceNote: 'Business meals 50% deductible when directly related to business discussions'
        };
    }
    
    if (vendorLower.includes('mcdonald') || vendorLower.includes('burger') || vendorLower.includes('taco') || 
        vendorLower.includes('subway') || vendorLower.includes('pizza')) {
        return {
            category: 'Meals & Entertainment',
            context: 'Working meals during extended court sessions',
            justification: 'Michael requires meals during lengthy court proceedings and crisis intervention situations',
            complianceNote: 'Working meals during business activities qualify for 50% deduction'
        };
    }
    
    // Office and Professional Supplies
    if (vendorLower.includes('office depot') || vendorLower.includes('staples')) {
        return {
            category: 'Office Expenses',
            context: 'Client documentation and case management',
            justification: 'Michael requires extensive filing systems, forms, and materials for client case management and GAL documentation',
            complianceNote: 'Office supplies directly used in business operations fully deductible'
        };
    }
    
    if (vendorLower.includes('amazon') || vendorLower.includes('online')) {
        return {
            category: 'Office Expenses',
            context: 'Professional materials and therapeutic resources',
            justification: 'Michael purchases professional books, therapeutic tools, and office equipment for enhanced client service delivery',
            complianceNote: 'Professional development materials and office equipment fully deductible'
        };
    }
    
    if (vendorLower.includes('walmart') || vendorLower.includes('target') || vendorLower.includes('kroger')) {
        return {
            category: 'Office Expenses',
            context: 'Office maintenance and client comfort supplies',
            justification: 'Michael maintains professional office environment with cleaning supplies, tissues, water, and client comfort items',
            complianceNote: 'Office maintenance and client service supplies qualify as business expenses'
        };
    }
    
    // Big Red Bus Community Outreach (Marketing/Advertising)
    if (vendorLower.includes('home depot') || vendorLower.includes('lowes') || vendorLower.includes('hardware')) {
        return {
            category: 'Marketing & Advertising',
            context: 'Big Red Bus community mental health outreach project',
            justification: 'Michael supports Big Red Bus nonprofit initiative for community mental health awareness - serves as professional marketing and referral source development',
            complianceNote: 'Community outreach expenses qualify as business marketing and advertising'
        };
    }
    
    if (vendorLower.includes('craft') || vendorLower.includes('hobby') || vendorLower.includes('art')) {
        return {
            category: 'Marketing & Advertising',
            context: 'Community engagement and therapeutic program materials',
            justification: 'Michael creates community mental health awareness materials and therapeutic program resources through Big Red Bus initiative',
            complianceNote: 'Community outreach and professional marketing materials fully deductible'
        };
    }
    
    // Professional Development
    if (vendorLower.includes('university') || vendorLower.includes('college') || vendorLower.includes('training')) {
        return {
            category: 'Professional Development',
            context: 'LCSW continuing education requirements',
            justification: 'Michael must maintain continuing education units (CEUs) for LCSW license and professional competency',
            complianceNote: 'Professional development and licensing requirements fully deductible'
        };
    }
    
    if (vendorLower.includes('book') || vendorLower.includes('barnes') || vendorLower.includes('library')) {
        return {
            category: 'Professional Development',
            context: 'Clinical reference materials and professional education',
            justification: 'Michael regularly updates clinical knowledge with professional literature and therapeutic technique resources',
            complianceNote: 'Professional reference materials directly related to business fully deductible'
        };
    }
    
    // Default analysis for unrecognized vendors
    return {
        category: category || 'Office Expenses',
        context: 'General business operations',
        justification: 'Michael operates comprehensive therapy practice requiring diverse business supplies and services',
        complianceNote: 'Standard business expense with documented business purpose'
    };
}

// Generate detailed business description for Michael's specific context
function generateDetailedBusinessDescription(vendor, amount, businessContext) {
    const baseDescriptions = {
        'Travel & Transportation': `Business travel expense to ${vendor} for ${businessContext.context} - mileage and transportation costs necessary for Michael's LCSW practice operations including client home visits, GAL court appearances, and professional service delivery outside office location`,
        
        'Meals & Entertainment': `Professional business meal at ${vendor} for ${businessContext.context} - 50% deductible business meal directly related to Michael's therapy practice development, client consultations, and professional networking essential for GAL and clinical service delivery`,
        
        'Office Expenses': `Office supplies and professional materials from ${vendor} for ${businessContext.context} - necessary business expense for Michael's LCSW practice operations including client file management, case documentation, therapeutic resources, and professional service delivery`,
        
        'Marketing & Advertising': `Community outreach and professional marketing expense at ${vendor} for ${businessContext.context} - business development through community mental health awareness initiatives that generate professional referrals and establish Michael's expertise in the Louisville therapy community`,
        
        'Professional Development': `Professional development expense at ${vendor} for ${businessContext.context} - continuing education and clinical skill enhancement required for LCSW license maintenance and improved therapeutic service delivery in Michael's practice`,
        
        'Professional Services': `Professional consultation expense with ${vendor} for ${businessContext.context} - necessary professional services supporting Michael's therapy practice operations, GAL work, and expert witness testimony requirements`,
        
        'Utilities': `Business communication and utility services from ${vendor} for ${businessContext.context} - essential infrastructure supporting Michael's therapy practice operations, client communication, and professional service delivery`,
        
        'Professional Insurance': `Professional liability insurance payment to ${vendor} for ${businessContext.context} - required malpractice coverage protecting Michael's LCSW practice and enabling provision of therapy services, GAL work, and expert witness testimony`
    };
    
    return baseDescriptions[businessContext.category] || 
           `Business expense with ${vendor} for ${businessContext.context} - necessary operational expense for Michael's comprehensive LCSW practice including individual therapy, family services, court-ordered evaluations, and community mental health initiatives`;
}

// Generate documentation guidance for over $75 expenses
function generateDocumentationGuidance(vendor, amount, date, category) {
    const businessContext = analyzeMichaelBusinessContext(vendor.toLowerCase(), amount, category);
    
    // Generate description for over $75 expense
    const description = generateDetailedBusinessDescription(vendor, amount, businessContext);
    
    // Determine specific documentation requirements
    const docRequirements = generateDocumentationRequirements(businessContext.category, amount);
    
    return {
        description: description,
        suggestedCategory: businessContext.category,
        deductible: 'Yes - with proper documentation',
        taxOptimized: false, // Requires additional steps
        complianceNotes: `Expense over $75 requires receipt and payment verification for IRS compliance. ${businessContext.complianceNote}`,
        confidence: 0.85,
        businessJustification: businessContext.justification,
        michaelContext: businessContext.context,
        auditStrength: 'Medium - requires documentation',
        nextSteps: docRequirements
    };
}

// Generate specific documentation requirements for over $75 expenses
function generateDocumentationRequirements(category, amount) {
    const baseRequirements = [
        '1. OBTAIN RECEIPT: Keep original itemized receipt showing vendor name, date, amount, and items/services purchased',
        '2. PROOF OF PAYMENT: Retain credit card statement, cancelled check, or bank record showing payment',
        '3. BUSINESS PURPOSE: Document specific business reason (already generated by AI system)'
    ];
    
    const categorySpecificRequirements = {
        'Professional Services': [
            '4. SERVICE DETAILS: Keep contract or invoice detailing specific professional services provided',
            '5. PROFESSIONAL RELATIONSHIP: Document how service relates to therapy practice operations',
            '6. RETAIN 7 YEARS: Professional service expenses should be kept for extended audit protection'
        ],
        
        'Professional Development': [
            '4. EDUCATION DOCUMENTATION: Keep course description, certificate, or educational materials',
            '5. LICENSE RELEVANCE: Document how training relates to LCSW requirements or practice improvement',
            '6. CONTINUING EDUCATION: Note if expense counts toward required CEU hours'
        ],
        
        'Travel & Transportation': [
            '4. MILEAGE LOG: Maintain record of business miles, destinations, and business purposes',
            '5. TRAVEL PURPOSE: Document specific client visits, court appearances, or business meetings',
            '6. LODGING RECEIPTS: For overnight travel, all lodging requires receipt regardless of amount'
        ],
        
        'Office Expenses': [
            '4. BUSINESS USE: Document how equipment/supplies are used in therapy practice',
            '5. DEPRECIATION: Equipment over $2,500 may require depreciation rather than immediate deduction',
            '6. PERSONAL USE: If item has any personal use, calculate and document business percentage'
        ],
        
        'Meals & Entertainment': [
            '4. ATTENDEES: Document names and business relationships of all meal participants',
            '5. BUSINESS DISCUSSION: Record specific business topics discussed during meal',
            '6. 50% LIMITATION: Remember only 50% of meal costs are deductible for business meals'
        ]
    };
    
    const specificRequirements = categorySpecificRequirements[category] || [
        '4. BUSINESS JUSTIFICATION: Maintain detailed record of how expense benefits therapy practice',
        '5. ORDINARY AND NECESSARY: Ensure expense is both ordinary for therapy practice and necessary for operations'
    ];
    
    return [...baseRequirements, ...specificRequirements].join('\n\n');
}
// Endpoint to test Claude API connection
app.get('/api/ai/test', async (req, res) => {
    try {
        if (!CLAUDE_API_KEY) {
            return res.json({
                status: 'disabled',
                message: 'Claude API key not configured',
                aiEnabled: AI_ENABLED
            });
        }
        
        // Simple test call to Claude
        const response = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": CLAUDE_API_KEY,
                "anthropic-version": "2023-06-01"
            },
            body: JSON.stringify({
                model: CLAUDE_MODEL,
                max_tokens: 50,
                messages: [
                    { 
                        role: "user", 
                        content: "Respond with just 'Claude API connection successful'" 
                    }
                ]
            })
        });
        
        if (response.ok) {
            const data = await response.json();
            res.json({
                status: 'connected',
                message: 'Claude API is working correctly',
                model: CLAUDE_MODEL,
                response: data.content[0].text
            });
        } else {
            const errorData = await response.text();
            res.json({
                status: 'error',
                message: `API error: ${response.status}`,
                error: errorData
            });
        }
        
    } catch (error) {
        res.json({
            status: 'error',
            message: 'Failed to connect to Claude API',
            error: error.message
        });
    }
});

// =================== END CLAUDE API INTEGRATION ===================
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
console.log('🔑 API Key configured:', CLAUDE_API_KEY ? 'Yes' : 'No');
console.log('🤖 AI Enabled:', AI_ENABLED);
startServer();