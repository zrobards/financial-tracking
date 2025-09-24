// App bootstrap and tab navigation
function showTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(tabName).classList.add('active');
  // Try to set active on the clicked button if available
  if (window.event && window.event.target && window.event.target.classList) {
    window.event.target.classList.add('active');
  } else {
    // Fallback: set active by id
    const btn = Array.from(document.querySelectorAll('.tab')).find(b => b.getAttribute('onclick')?.includes(`'${tabName}'`));
    if (btn) btn.classList.add('active');
  }
}

function initializeApp() {
  console.log('Financial Tracking System starting...');
  const today = new Date().toISOString().split('T')[0];
  const expenseDate = document.getElementById('expenseDate');
  const incomeDate = document.getElementById('incomeDate');
  if (expenseDate) expenseDate.value = today;
  if (incomeDate) incomeDate.value = today;
  // Wire forms
  if (typeof wireExpenseForm === 'function') wireExpenseForm();
  if (typeof wireIncomeForm === 'function') wireIncomeForm();
  // Initial loads
  if (typeof loadDashboard === 'function') loadDashboard();
  if (typeof loadExpenses === 'function') loadExpenses();
  if (typeof loadIncome === 'function') loadIncome();
}

document.addEventListener('DOMContentLoaded', initializeApp);
window.showTab = showTab;
