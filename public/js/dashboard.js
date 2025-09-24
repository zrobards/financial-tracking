// Dashboard API and UI updater
async function loadDashboard() {
  try {
    const response = await fetch('/api/dashboard');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    document.getElementById('totalIncome').textContent = `$${data.totalIncome.toFixed(2)}`;
    document.getElementById('totalExpenses').textContent = `$${data.totalExpenses.toFixed(2)}`;
    document.getElementById('netProfit').textContent = `$${data.netProfit.toFixed(2)}`;
    document.getElementById('taxSavings').textContent = `$${data.estimatedTaxSavings.toFixed(2)}`;
  } catch (e) {
    console.error('Dashboard load failed', e);
    document.getElementById('totalIncome').textContent = '$0.00';
    document.getElementById('totalExpenses').textContent = '$0.00';
    document.getElementById('netProfit').textContent = '$0.00';
    document.getElementById('taxSavings').textContent = '$0.00';
  }
}

window.loadDashboard = loadDashboard;
