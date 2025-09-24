// Income page logic
let editingIncomeId = null;

async function loadIncome() {
  try {
    const response = await fetch('/api/income');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const income = await response.json();
    const list = document.getElementById('incomeList');
    if (!Array.isArray(income) || income.length === 0) {
      list.innerHTML = '<div class="loading">No income entries found. Add your first income above!</div>';
      return;
    }
    list.innerHTML = income.slice(0, 10).map(inc => `
      <div class="item" id="income-${inc.id}">
        <div class="item-header">
          <div>
            <div class="amount">$${inc.amount.toFixed(2)}</div>
            <div class="vendor">${inc.source}</div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;">
            <div class="badge deductible">${inc.serviceType}</div>
            <button onclick="editIncome(${inc.id})" class="btn-small btn-edit">Edit</button>
            <button onclick="deleteIncome(${inc.id})" class="btn-small btn-delete">Delete</button>
          </div>
        </div>
        <div class="meta">
          <span>${inc.date}</span>
          <span>${inc.paymentMethod}</span>
          <span>${inc.description}</span>
        </div>
      </div>
    `).join('');
  } catch (e) {
    console.error('Income load failed', e);
    document.getElementById('incomeList').innerHTML = '<div class="loading">Error loading income. Please refresh the page.</div>';
  }
}

async function editIncome(id) {
  try {
    const res = await fetch(`/api/income/${id}`);
    const income = await res.json();
    document.getElementById('incomeDate').value = income.date;
    document.getElementById('incomeAmount').value = income.amount;
    document.getElementById('incomeSource').value = income.source;
    document.getElementById('serviceType').value = income.serviceType;
    document.getElementById('paymentMethod').value = income.paymentMethod;
    document.getElementById('incomeDescription').value = income.description;
    editingIncomeId = id;
    const submitBtn = document.querySelector('#incomeForm .btn');
    submitBtn.textContent = 'Update Income';
    submitBtn.style.background = '#f39c12';
    if (!document.getElementById('cancelIncomeEdit')) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.id = 'cancelIncomeEdit';
      cancelBtn.className = 'btn secondary';
      cancelBtn.textContent = 'Cancel Edit';
      cancelBtn.style.marginTop = '10px';
      cancelBtn.onclick = cancelIncomeEdit;
      submitBtn.parentNode.appendChild(cancelBtn);
    }
    showTab('income');
    document.getElementById('incomeForm').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    console.error('Error loading income for edit', e);
    alert('Error loading income data');
  }
}

function cancelIncomeEdit() {
  editingIncomeId = null;
  document.getElementById('incomeForm').reset();
  document.getElementById('incomeDate').value = new Date().toISOString().split('T')[0];
  const submitBtn = document.querySelector('#incomeForm .btn');
  submitBtn.textContent = 'Add Income';
  submitBtn.style.background = '';
  const cancelBtn = document.getElementById('cancelIncomeEdit');
  if (cancelBtn) cancelBtn.remove();
}

async function deleteIncome(id) {
  if (!confirm('Are you sure you want to delete this income entry?')) return;
  try {
    const response = await fetch(`/api/income/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete income');
    const element = document.getElementById(`income-${id}`);
    if (element) {
      element.style.transition = 'opacity 0.3s';
      element.style.opacity = '0';
      setTimeout(() => { element.remove(); loadDashboard(); }, 300);
    }
  } catch (e) {
    console.error('Error deleting income', e);
    alert('Error deleting income');
  }
}

function wireIncomeForm() {
  document.getElementById('incomeForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const income = {
      date: document.getElementById('incomeDate').value,
      amount: parseFloat(document.getElementById('incomeAmount').value),
      source: document.getElementById('incomeSource').value,
      serviceType: document.getElementById('serviceType').value,
      paymentMethod: document.getElementById('paymentMethod').value,
      description: document.getElementById('incomeDescription').value
    };
    try {
      let response;
      if (editingIncomeId) {
        response = await fetch(`/api/income/${editingIncomeId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(income) });
      } else {
        response = await fetch('/api/income', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(income) });
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      showMessage('incomeSuccess');
      if (editingIncomeId) cancelIncomeEdit(); else {
        this.reset();
        document.getElementById('incomeDate').value = new Date().toISOString().split('T')[0];
      }
      loadDashboard();
      loadIncome();
    } catch (err) {
      console.error('Error saving income', err);
      showMessage('incomeError');
    }
  });
}

window.loadIncome = loadIncome;
window.editIncome = editIncome;
window.cancelIncomeEdit = cancelIncomeEdit;
window.deleteIncome = deleteIncome;
window.wireIncomeForm = wireIncomeForm;
