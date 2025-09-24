const fs = require('fs').promises;

const INTEGRATION_META_FILE = './data/integration_metadata.json';

async function readIntegrationMeta() {
  try {
    const raw = await fs.readFile(INTEGRATION_META_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return {
      processedStripeEventIds: [],
      processedSquarespaceOrderIds: [],
      processedPlaidTransactionIds: [],
      plaid: { access_token: null, item_id: null, last_sync: null }
    };
  }
}

async function writeIntegrationMeta(meta) {
  await fs.writeFile(INTEGRATION_META_FILE, JSON.stringify(meta, null, 2));
}

module.exports = { readIntegrationMeta, writeIntegrationMeta, INTEGRATION_META_FILE };
