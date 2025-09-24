const fs = require('fs').promises;

const DATA_FILE = './data/financial_data.json';

async function readData() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { expenses: [], income: [] };
  }
}

async function writeData(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

module.exports = { readData, writeData, DATA_FILE };
