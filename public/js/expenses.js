// Expenses page logic
let editingExpenseId = null;

async function loadExpenses() {
  try {
    const response = await fetch('/api/expenses');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const expenses = await response.json();
    const list = document.getElementById('expensesList');
    if (!Array.isArray(expenses) || expenses.length === 0) {
      list.innerHTML = '<div class="loading">No expenses found. Add your first expense above!</div>';
      return;
    }
    list.innerHTML = expenses.slice(0, 10).map(exp => `
      <div class="item" id="expense-${exp.id}">
        <div class="item-header">
          <div>
            <div class="amount">$${exp.amount.toFixed(2)}</div>
            <div class="vendor">${exp.vendor}</div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;">
            <div class="badge ${exp.deductible === 'Yes' ? 'deductible' : 'personal'}">${exp.deductible === 'Yes' ? 'Deductible' : 'Personal'}</div>
            <button onclick="editExpense(${exp.id})" class="btn-small btn-edit">Edit</button>
            <button onclick="deleteExpense(${exp.id})" class="btn-small btn-delete">Delete</button>
          </div>
        </div>
        <div class="meta">
          <span>${exp.date}</span>
          <span>${exp.category}</span>
          <span>${exp.description}</span>
        </div>
      </div>
    `).join('');
  } catch (e) {
    console.error('Expenses load failed', e);
    document.getElementById('expensesList').innerHTML = '<div class="loading">Error loading expenses. Please refresh the page.</div>';
  }
}

async function editExpense(id) {
  try {
    const res = await fetch(`/api/expenses/${id}`);
    const expense = await res.json();
    document.getElementById('expenseDate').value = expense.date;
    document.getElementById('expenseAmount').value = expense.amount;
    document.getElementById('expenseVendor').value = expense.vendor;
    document.getElementById('expenseCategory').value = expense.category;
    document.getElementById('expenseDeductible').value = expense.deductible;
    document.getElementById('expenseDescription').value = expense.description;
    editingExpenseId = id;
    const submitBtn = document.querySelector('#expenseForm .btn');
    submitBtn.textContent = 'Update Expense';
    submitBtn.style.background = '#f39c12';
    if (!document.getElementById('cancelExpenseEdit')) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.id = 'cancelExpenseEdit';
      cancelBtn.className = 'btn secondary';
      cancelBtn.textContent = 'Cancel Edit';
      cancelBtn.style.marginTop = '10px';
      cancelBtn.onclick = cancelExpenseEdit;
      submitBtn.parentNode.appendChild(cancelBtn);
    }
    showTab('expenses');
    document.getElementById('expenseForm').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    console.error('Error loading expense for edit', e);
    alert('Error loading expense data');
  }
}

function cancelExpenseEdit() {
  editingExpenseId = null;
  document.getElementById('expenseForm').reset();
  document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
  const submitBtn = document.querySelector('#expenseForm .btn');
  submitBtn.textContent = 'Add Expense';
  submitBtn.style.background = '';
  const cancelBtn = document.getElementById('cancelExpenseEdit');
  if (cancelBtn) cancelBtn.remove();
}

async function deleteExpense(id) {
  if (!confirm('Are you sure you want to delete this expense?')) return;
  try {
    const response = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete expense');
    const element = document.getElementById(`expense-${id}`);
    if (element) {
      element.style.transition = 'opacity 0.3s';
      element.style.opacity = '0';
      setTimeout(() => { element.remove(); loadDashboard(); }, 300);
    }
  } catch (e) {
    console.error('Error deleting expense', e);
    alert('Error deleting expense');
  }
}

function wireExpenseForm() {
  const deductibleSelect = document.getElementById('expenseCategory');
  deductibleSelect.addEventListener('change', function() {
    const deductible = document.getElementById('expenseDeductible');
    if (this.value === 'Personal Expense') deductible.value = 'No';
    else if (this.value) deductible.value = 'Yes';
  });

  document.getElementById('expenseForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const expense = {
      date: document.getElementById('expenseDate').value,
      amount: parseFloat(document.getElementById('expenseAmount').value),
      vendor: document.getElementById('expenseVendor').value,
      category: document.getElementById('expenseCategory').value,
      deductible: document.getElementById('expenseDeductible').value,
      description: document.getElementById('expenseDescription').value,
      michaelContext: window.lastMichaelData?.michaelContext || 'General business expense',
      businessJustification: window.lastMichaelData?.businessJustification || 'LCSW practice operations',
      auditStrength: window.lastMichaelData?.auditStrength || 'Medium',
      documentationRequired: window.lastMichaelData?.documentationRequired || false,
      under75Eligible: window.lastMichaelData?.under75 || false,
      timestamp: new Date().toISOString()
    };
    try {
      let response;
      if (editingExpenseId) {
        response = await fetch(`/api/expenses/${editingExpenseId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(expense) });
      } else {
        response = await fetch('/api/expenses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(expense) });
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      showMessage('expenseSuccess');
      if (!editingExpenseId) {
        this.reset();
        document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
        const disp = document.getElementById('michaelSpecificDisplay'); if (disp) disp.style.display = 'none';
        const ind = document.getElementById('taxComplianceIndicator'); if (ind) ind.style.display = 'none';
        window.lastMichaelData = null;
      } else {
        cancelExpenseEdit();
      }
      loadDashboard();
      loadExpenses();
    } catch (err) {
      console.error('Error saving expense', err);
      showMessage('expenseError');
    }
  });
}

window.loadExpenses = loadExpenses;
window.editExpense = editExpense;
window.cancelExpenseEdit = cancelExpenseEdit;
window.deleteExpense = deleteExpense;
window.wireExpenseForm = wireExpenseForm;
