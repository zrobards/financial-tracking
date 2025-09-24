const express = require('express');
const fs = require('fs').promises;
const fssync = require('fs');
const path = require('path');
const crypto = require('crypto');
const cors = require('cors');
let SquareClient = null;
let SquareEnvironment = null;

require('dotenv').config({ path: '.env' });
require('dotenv').config({ path: '.env.claude' });

// Claude API Configuration
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514';
const CLAUDE_MAX_TOKENS = parseInt(process.env.CLAUDE_MAX_TOKENS) || 1000;
const AI_ENABLED = process.env.AI_ENABLED === 'true';

const app = express();
const PORT = 3000;
const { readData, writeData, DATA_FILE } = require('./src/utils/dataStore');
const { readIntegrationMeta, writeIntegrationMeta, INTEGRATION_META_FILE } = require('./src/utils/integrationMeta');
const { mapPlaidCategory } = require('./src/utils/categoryMap');

// Middleware
// NOTE: Stripe and Squarespace webhooks require raw body for signature verification; register raw parser for those routes only.
app.use(cors());
app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/webhooks/stripe') || req.originalUrl.startsWith('/webhooks/squarespace') || req.originalUrl.startsWith('/webhooks/square')) {
        // raw body for webhook signature verification
        express.raw({ type: '*/*' })(req, res, next);
    } else {
        express.json()(req, res, next);
    }
});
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

    // Initialize integration metadata file if missing
    try {
        await fs.access(INTEGRATION_META_FILE);
        console.log('🔗 Integration metadata file exists');
    } catch (error) {
        const defaultMeta = {
            processedStripeEventIds: [],
            processedSquarespaceOrderIds: [],
            processedPlaidTransactionIds: [],
            processedSquarePaymentIds: [],
            plaid: { access_token: null, item_id: null, last_sync: null }
        };
        await fs.writeFile(INTEGRATION_META_FILE, JSON.stringify(defaultMeta, null, 2));
        console.log('🔗 Created integration metadata file');
    }
}

function centsToDollars(cents) {
    return Math.round(cents) / 100;
}

// ============ Square Webhook (payments) ============
// Env: SQUARE_WEBHOOK_SIGNATURE_KEY, SQUARE_WEBHOOK_NOTIFICATION_URL (exact URL configured in Square), optional
function verifySquareSignature(rawBody, signatureFromHeader) {
    try {
        const signatureKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
        const notificationUrl = process.env.SQUARE_WEBHOOK_NOTIFICATION_URL; // must match exactly
        if (!signatureKey || !notificationUrl) {
            console.warn('Square webhook verification skipped: missing SQUARE_WEBHOOK_SIGNATURE_KEY or SQUARE_WEBHOOK_NOTIFICATION_URL');
            return true;
        }
        const hmac = crypto.createHmac('sha1', signatureKey);
        hmac.update(notificationUrl + rawBody);
        const expected = hmac.digest('base64');
        return expected === signatureFromHeader;
    } catch (e) {
        console.error('Square signature verify error', e);
        return false;
    }
}

app.post('/webhooks/square', async (req, res) => {
    try {
        const rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : (Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body);
        const sig = req.headers['x-square-signature'];
        if (!verifySquareSignature(rawBody || '', sig)) {
            return res.status(400).send('Invalid Square signature');
        }
        const event = JSON.parse(rawBody || '{}');
        // Square v2 webhooks structure
        const type = event?.type || event?.event_type;
        const data = event?.data?.object || event?.data;
        if (!type || !data) return res.status(200).send('Ignored');

        // Handle only completed payments
        if (type.includes('payment') && (type.endsWith('created') || type.endsWith('updated'))) {
            const payment = data?.payment || data?.object || data;
            if (!payment) return res.status(200).send('No payment in event');
            if (payment.status && payment.status !== 'COMPLETED') return res.status(200).send('Payment not completed');
            const meta = await readIntegrationMeta();
            meta.processedSquarePaymentIds = meta.processedSquarePaymentIds || [];
            if (payment.id && meta.processedSquarePaymentIds.includes(payment.id)) {
                return res.status(200).send('Duplicate');
            }
            const amount = payment.amount_money?.amount != null ? payment.amount_money.amount / 100 : (payment.total_money?.amount || 0) / 100;
            const date = payment.created_at ? payment.created_at.substring(0, 10) : new Date().toISOString().substring(0, 10);
            const description = payment.note || `Square payment ${payment.id}`;

            const dataStore = await readData();
            dataStore.income = dataStore.income || [];
            const incomeEntry = {
                id: Date.now(),
                date,
                amount: Number(amount || 0),
                source: 'Square Payment',
                serviceType: 'Individual Therapy',
                paymentMethod: 'Square',
                description,
                external: { provider: 'square', id: payment.id }
            };
            dataStore.income.unshift(incomeEntry);
            await writeData(dataStore);
            if (payment.id) meta.processedSquarePaymentIds.push(payment.id);
            await writeIntegrationMeta(meta);
            return res.status(200).json({ received: true, imported: 1 });
        }
        return res.status(200).send('Event ignored');
    } catch (e) {
        console.error('Square webhook error', e);
        return res.status(200).send('OK'); // prevent retries storm
    }
});

// Initialize Square SDK client if credentials present (with env auto-detect)
let squareClient = null;
let selectedSquareEnv = null; // 'sandbox' | 'production'
async function initSquareClient() {
    try {
        ({ Client: SquareClient, Environment: SquareEnvironment } = require('square'));
    } catch (e) {
        console.warn('Square SDK not available or failed to load:', e.message);
        return;
    }
    const token = process.env.SQUARE_ACCESS_TOKEN;
    if (!token) {
        console.log('ℹ️ Square client not configured (SQUARE_ACCESS_TOKEN missing). Webhook may still be used.');
        return;
    }

    const desired = (process.env.SQUARE_ENV || 'auto').toLowerCase();

    async function tryEnv(envName) {
        const envObj = envName === 'production' ? SquareEnvironment.Production : SquareEnvironment.Sandbox;
        const client = new SquareClient({ environment: envObj, accessToken: token });
        try {
            // probe
            await client.locationsApi.listLocations();
            return client;
        } catch (e) {
            // Auth errors are expected if wrong env; return null and try other
            return null;
        }
    }

    if (desired === 'production' || desired === 'sandbox') {
        const envObj = desired === 'production' ? 'production' : 'sandbox';
        const client = await tryEnv(envObj);
        if (client) {
            squareClient = client;
            selectedSquareEnv = envObj;
            console.log(`💳 Square client initialized (${envObj})`);
        } else {
            console.warn(`⚠️ Failed to initialize Square client for ${envObj}. Check SQUARE_ACCESS_TOKEN and permissions.`);
        }
        return;
    }

    // Auto-detect: try sandbox then production
    let client = await tryEnv('sandbox');
    if (client) {
        squareClient = client;
        selectedSquareEnv = 'sandbox';
        console.log('💳 Square client initialized (auto: sandbox)');
        return;
    }
    client = await tryEnv('production');
    if (client) {
        squareClient = client;
        selectedSquareEnv = 'production';
        console.log('💳 Square client initialized (auto: production)');
        return;
    }
    console.warn('⚠️ Could not initialize Square client in sandbox or production. Verify the access token.');
}

// Manual Square sync: real when configured, else mock when SQUARE_MOCK=true
app.post('/api/square/sync', async (req, res) => {
    try {
        const meta = await readIntegrationMeta();
        meta.processedSquarePaymentIds = meta.processedSquarePaymentIds || [];

        // Real sync if client configured
    if (squareClient) {
            const paymentsApi = squareClient.paymentsApi;
            const end = new Date();
            const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const beginTime = start.toISOString();
            const endTime = end.toISOString();
            let cursor = undefined;
            let added = 0;
            const locationIds = (process.env.SQUARE_LOCATION_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
            let page = 0;
            do {
                page++;
                const params = { beginTime, endTime, sortOrder: 'DESC', locationId: locationIds[0], cursor };
                // Remove undefined keys
                Object.keys(params).forEach(k => params[k] === undefined && delete params[k]);
                const resp = await paymentsApi.listPayments(params);
                const list = resp.result?.payments || resp.body?.payments || [];
                const dataStore = await readData();
                dataStore.income = dataStore.income || [];
                for (const p of list) {
                    if ((p.status && p.status !== 'COMPLETED') || (p.cardDetails && p.cardDetails.status && p.cardDetails.status !== 'CAPTURED')) continue;
                    if (p.id && meta.processedSquarePaymentIds.includes(p.id)) continue;
                    const amount = p.amountMoney?.amount != null ? p.amountMoney.amount / 100 : 0;
                    const date = p.createdAt ? p.createdAt.substring(0, 10) : new Date().toISOString().substring(0,10);
                    const description = p.note || `Square payment ${p.id}`;
                    const entry = {
                        id: Date.now() + Math.floor(Math.random()*1000),
                        date,
                        amount: Number(amount || 0),
                        source: 'Square Payment',
                        serviceType: 'Individual Therapy',
                        paymentMethod: 'Square',
                        description,
                        external: { provider: 'square', id: p.id }
                    };
                    dataStore.income.unshift(entry);
                    if (p.id) meta.processedSquarePaymentIds.push(p.id);
                    added++;
                }
                await writeData(dataStore);
                cursor = resp.result?.cursor || resp.body?.cursor;
            } while (cursor && page < 5); // cap pages for safety
            await writeIntegrationMeta(meta);
            return res.json({ added });
        }

        // Mock fallback
        if (process.env.SQUARE_MOCK === 'true') {
            const mockId = 'sq-mock-' + new Date().getTime();
            if (meta.processedSquarePaymentIds.includes(mockId)) {
                return res.json({ added: 0, message: 'No new payments' });
            }
            const dataStore = await readData();
            dataStore.income = dataStore.income || [];
            dataStore.income.unshift({
                id: Date.now(),
                date: new Date().toISOString().substring(0,10),
                amount: 150.00,
                source: 'Square Payment',
                serviceType: 'Individual Therapy',
                paymentMethod: 'Square',
                description: 'Mock Square payment import',
                external: { provider: 'square', id: mockId }
            });
            meta.processedSquarePaymentIds.push(mockId);
            await writeData(dataStore);
            await writeIntegrationMeta(meta);
            return res.json({ added: 1 });
        }

        return res.status(400).json({ error: 'Square not configured. Set SQUARE_ACCESS_TOKEN or SQUARE_MOCK=true.' });
    } catch (e) {
        console.error('Square sync error', e);
        return res.status(500).json({ error: 'Square sync failed' });
    }
});

// Helper: list Square locations (useful to set SQUARE_LOCATION_IDS)
app.get('/api/square/locations', async (req, res) => {
    try {
        if (!squareClient) return res.status(400).json({ error: 'Square client not configured' });
        const resp = await squareClient.locationsApi.listLocations();
        const locations = resp.result?.locations || resp.body?.locations || [];
        return res.json(locations.map(l => ({ id: l.id, name: l.name, status: l.status, country: l.country })));
    } catch (e) {
        console.error('List locations error', e);
        return res.status(500).json({ error: 'Failed to list locations' });
    }
});

// Helper: Square status
app.get('/api/square/status', (req, res) => {
    res.json({ configured: !!squareClient, env: selectedSquareEnv || null });
});

// API Routes
app.use('/api/dashboard', require('./src/routes/dashboard'));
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
app.use('/api/expenses', require('./src/routes/expenses'));

app.use('/api/income', require('./src/routes/income'));

app.use('/api/export', require('./src/routes/export'));

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============ AUTOMATIONS & WEBHOOKS ============
// Stripe webhook for payments (Squarespace often uses Stripe under the hood)
let stripe = null;
try {
    const Stripe = require('stripe');
    if (process.env.STRIPE_SECRET_KEY) {
        stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
            apiVersion: '2024-06-20',
        });
    }
} catch (e) {
    console.warn('Stripe not initialized:', e.message);
}

// Stripe webhook endpoint
app.post('/webhooks/stripe', async (req, res) => {
    if (!stripe) return res.status(200).send('Stripe not configured');
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!endpointSecret) return res.status(200).send('No webhook secret configured');

    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
        console.error('⚠️  Webhook signature verification failed.', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    const meta = await readIntegrationMeta();
    if (meta.processedStripeEventIds.includes(event.id)) {
        return res.status(200).send('Duplicate event ignored');
    }

    try {
        if (event.type === 'payment_intent.succeeded' || event.type === 'charge.succeeded' || event.type === 'checkout.session.completed') {
            // Normalize
            let amount = 0;
            let description = '';
            let source = 'Stripe Payment';
            let paymentMethod = 'Card';
            let date = new Date().toISOString().split('T')[0];

            const dataObj = event.data.object;
            if (event.type === 'payment_intent.succeeded') {
                amount = centsToDollars(dataObj.amount_received || dataObj.amount || 0);
                description = dataObj.description || (dataObj.metadata && dataObj.metadata.note) || 'Payment received';
            } else if (event.type === 'charge.succeeded') {
                amount = centsToDollars(dataObj.amount || 0);
                description = dataObj.description || (dataObj.metadata && dataObj.metadata.note) || 'Charge captured';
            } else if (event.type === 'checkout.session.completed') {
                amount = centsToDollars(dataObj.amount_total || 0);
                description = dataObj.metadata && (dataObj.metadata.description || dataObj.metadata.note) || 'Checkout payment';
            }

            const data = await readData();
            const newIncome = {
                id: Date.now(),
                date,
                amount,
                source: dataObj.metadata?.source || source,
                serviceType: dataObj.metadata?.serviceType || 'Consultation',
                paymentMethod,
                description,
                timestamp: new Date().toISOString(),
                integration: { provider: 'stripe', eventId: event.id }
            };
            if (!data.income) data.income = [];
            data.income.unshift(newIncome);
            await writeData(data);

            meta.processedStripeEventIds.push(event.id);
            await writeIntegrationMeta(meta);
            console.log(`💳 Stripe income logged: $${amount} | event ${event.id}`);
        }
        res.json({ received: true });
    } catch (e) {
        console.error('Stripe webhook processing error:', e);
        res.status(500).send('Webhook handling error');
    }
});

// Squarespace Orders webhook (if using Squarespace Commerce)
// Accepts JSON: https://developers.squarespace.com/commerce-webhooks
app.post('/webhooks/squarespace', async (req, res) => {
    try {
        // Optional signature verification using shared secret
        const secret = process.env.SQUARESPACE_WEBHOOK_SECRET;
        if (secret) {
            const signature = req.headers['x-signature'];
            const computed = crypto.createHmac('sha256', secret).update(req.body).digest('hex');
            if (!signature || signature !== computed) {
                console.warn('Squarespace signature verification failed');
                return res.status(401).send('Invalid signature');
            }
        }

        // Parse JSON from raw body
        const parsed = JSON.parse(req.body.toString('utf8'));
        const eventType = req.headers['x-squarespace-event'] || 'order.updated';
        const order = parsed?.data || parsed?.entity || parsed;
        if (!order || !order.id) return res.status(200).send('No order');

        const meta = await readIntegrationMeta();
        if (meta.processedSquarespaceOrderIds.includes(order.id)) {
            return res.status(200).send('Duplicate order ignored');
        }

        // Compute total paid
        const amount = typeof order.grandTotal === 'number' ? order.grandTotal : (order.totals?.total || 0);
        const date = (order.fulfillments?.[0]?.createdOn || order.createdOn || new Date().toISOString()).slice(0,10);
        const description = `Squarespace order ${order.orderNumber || order.id}`;

        const data = await readData();
        const newIncome = {
            id: Date.now(),
            date,
            amount,
            source: 'Squarespace',
            serviceType: 'Online Sale',
            paymentMethod: order.channel || 'Card',
            description,
            timestamp: new Date().toISOString(),
            integration: { provider: 'squarespace', orderId: order.id, eventType }
        };
        if (!data.income) data.income = [];
        data.income.unshift(newIncome);
        await writeData(data);

        meta.processedSquarespaceOrderIds.push(order.id);
        await writeIntegrationMeta(meta);
        console.log(`🛍️ Squarespace income logged: $${amount} | order ${order.id}`);
    res.json({ success: true });
    } catch (e) {
        console.error('Squarespace webhook error:', e);
        res.status(500).json({ error: 'Failed to process Squarespace webhook' });
    }
});

// Plaid integration for PNC bank
let plaidClient = null;
const PLAID_MOCK = process.env.PLAID_MOCK === 'true';
try {
    const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
    if (process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET) {
        const config = new Configuration({
            basePath: PlaidEnvironments[process.env.PLAID_ENV || 'sandbox'],
            baseOptions: {
                headers: {
                    'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
                    'PLAID-SECRET': process.env.PLAID_SECRET,
                },
            },
        });
        plaidClient = new PlaidApi(config);
    }
} catch (e) {
    console.warn('Plaid not initialized:', e.message);
}

// Create link token
app.post('/api/plaid/create_link_token', async (req, res) => {
    if (PLAID_MOCK) {
        return res.json({ link_token: 'mock-link-token' });
    }
    if (!plaidClient) return res.status(400).json({ error: 'Plaid not configured' });
    try {
        const response = await plaidClient.linkTokenCreate({
            user: { client_user_id: 'user-' + (process.env.USER || 'local') },
            client_name: 'Financial Tracking',
            products: ['transactions'],
            country_codes: ['US'],
            language: 'en',
        });
        res.json(response.data);
    } catch (e) {
        console.error('Plaid link token error:', e);
        res.status(500).json({ error: 'Failed to create link token' });
    }
});

// Exchange public token
app.post('/api/plaid/exchange_public_token', async (req, res) => {
    try {
        const { public_token } = req.body || {};
        const meta = await readIntegrationMeta();
        if (PLAID_MOCK) {
            meta.plaid.access_token = 'mock-access-token';
            meta.plaid.item_id = 'mock-item-id';
            await writeIntegrationMeta(meta);
            return res.json({ status: 'linked' });
        }
        if (!plaidClient) return res.status(400).json({ error: 'Plaid not configured' });
        const tokenResponse = await plaidClient.itemPublicTokenExchange({ public_token });
        meta.plaid.access_token = tokenResponse.data.access_token;
        meta.plaid.item_id = tokenResponse.data.item_id;
        await writeIntegrationMeta(meta);
        res.json({ status: 'linked' });
    } catch (e) {
        console.error('Plaid exchange token error:', e);
        res.status(500).json({ error: 'Failed to exchange public token' });
    }
});

// Sync transactions and auto-log < $75 expenses
app.post('/api/plaid/sync', async (req, res) => {
    try {
        const meta = await readIntegrationMeta();
        if (!meta.plaid.access_token) return res.status(400).json({ error: 'No Plaid access token' });

        let transactions = [];
        if (PLAID_MOCK) {
            transactions = [
                { transaction_id: 'mock1', amount: 12.45, date: new Date().toISOString().slice(0,10), merchant_name: 'Starbucks', category: ['Food and Drink'] },
                { transaction_id: 'mock2', amount: 54.99, date: new Date(Date.now()-86400000).toISOString().slice(0,10), merchant_name: 'Office Depot', category: ['Shops'] },
                { transaction_id: 'mock3', amount: 102.50, date: new Date(Date.now()-172800000).toISOString().slice(0,10), merchant_name: 'Verizon', category: ['Service'] }
            ];
        } else {
            if (!plaidClient) return res.status(400).json({ error: 'Plaid not configured' });
            const endDate = new Date();
            const startDate = new Date();
            startDate.setMonth(endDate.getMonth() - 1);
            const txResponse = await plaidClient.transactionsGet({
                access_token: meta.plaid.access_token,
                start_date: startDate.toISOString().slice(0,10),
                end_date: endDate.toISOString().slice(0,10),
                options: { count: 100, offset: 0 }
            });
            transactions = txResponse.data.transactions || [];
        }

        const data = await readData();
        let added = 0;
        for (const tx of transactions) {
            if (meta.processedPlaidTransactionIds.includes(tx.transaction_id)) continue;
            const amountAbs = Math.abs(tx.amount);
            const isExpense = tx.amount > 0;
            if (!isExpense) continue;
            if (amountAbs <= 75) {
                const vendor = tx.merchant_name || tx.name || 'Unknown Vendor';
                const categoryGuess = (tx.category && tx.category[0]) || 'Office Expenses';
                const expense = {
                    id: Date.now() + Math.floor(Math.random()*1000),
                    date: tx.date,
                    amount: amountAbs,
                    vendor,
                    category: mapPlaidCategory(categoryGuess),
                    deductible: 'Yes',
                    description: `Auto-logged from Bank via ${PLAID_MOCK ? 'Mock' : 'Plaid'} (${categoryGuess})`,
                    timestamp: new Date().toISOString(),
                    integration: { provider: PLAID_MOCK ? 'plaid-mock' : 'plaid', transaction_id: tx.transaction_id }
                };
                data.expenses.unshift(expense);
                meta.processedPlaidTransactionIds.push(tx.transaction_id);
                added++;
            }
        }
        await writeData(data);
        meta.plaid.last_sync = new Date().toISOString();
        await writeIntegrationMeta(meta);
        console.log(`🏦 Plaid ${PLAID_MOCK ? 'mock ' : ''}sync complete. Added ${added} expenses under $75.`);
        res.json({ added, last_sync: meta.plaid.last_sync });
    } catch (e) {
        console.error('Plaid sync error:', e);
        res.status(500).json({ error: 'Failed to sync transactions' });
    }
});

// mapPlaidCategory now imported from utils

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
    // Initialize Square (auto-detect env if needed)
    await initSquareClient();
        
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