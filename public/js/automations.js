// Automations (Plaid)
async function connectBank() {
  const status = document.getElementById('plaidStatus');
  const result = document.getElementById('plaidResult');
  status.style.display = 'block';
  result.style.display = 'none';
  result.textContent = '';
  try {
    const r = await fetch('/api/plaid/create_link_token', { method: 'POST' });
    const data = await r.json();
    if (!data.link_token) throw new Error(data.error || 'No link token');

    // Support mock mode: show message if using mock link token
    if (window.PLAID_MOCK || data.link_token === 'mock-link-token') {
      // Immediately exchange a mock public token
      await fetch('/api/plaid/exchange_public_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public_token: 'public-sandbox-mock-token' })
      });
      result.textContent = 'Mock bank linked. You can now Sync to import mock transactions.';
      result.style.display = 'block';
      return;
    }

    const handler = Plaid.create({
      token: data.link_token,
      onSuccess: async (public_token) => {
        try {
          const ex = await fetch('/api/plaid/exchange_public_token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ public_token })
          });
          const exData = await ex.json();
          if (ex.ok) {
            result.textContent = 'Bank linked. You can now Sync to import transactions.';
            result.style.display = 'block';
          } else {
            throw new Error(exData.error || 'Exchange failed');
          }
        } catch (err) {
          alert('Failed to link bank: ' + err.message);
        }
      },
      onExit: (err) => {
        if (err) console.warn('Plaid exit:', err);
      }
    });
    handler.open();
  } catch (e) {
    alert('Plaid not configured or failed to create link token.');
  } finally {
    status.style.display = 'none';
  }
}

async function syncBank() {
  const status = document.getElementById('plaidStatus');
  const result = document.getElementById('plaidResult');
  status.style.display = 'block';
  result.style.display = 'none';
  result.textContent = '';
  try {
    const r = await fetch('/api/plaid/sync', { method: 'POST' });
    const data = await r.json();
    if (data.added != null) {
      result.textContent = `Synced. Added ${data.added} expenses under $75.`;
      result.style.display = 'block';
      // Refresh UI if functions are available
      if (typeof loadDashboard === 'function') loadDashboard();
      if (typeof loadExpenses === 'function') loadExpenses();
    } else {
      throw new Error(data.error || 'Sync failed');
    }
  } catch (e) {
    alert('Plaid sync failed or not configured.');
  } finally {
    status.style.display = 'none';
  }
}

// Square manual sync (mock mode supported via SQUARE_MOCK=true)
async function syncSquare() {
  const status = document.getElementById('squareStatus');
  const result = document.getElementById('squareResult');
  if (!status || !result) return;
  status.style.display = 'block';
  result.style.display = 'none';
  result.textContent = '';
  try {
    const r = await fetch('/api/square/sync', { method: 'POST' });
    const data = await r.json();
    if (r.ok && data.added != null) {
      result.textContent = `Synced. Added ${data.added} income entr${data.added === 1 ? 'y' : 'ies'}.`;
      result.style.display = 'block';
      if (typeof loadDashboard === 'function') loadDashboard();
      if (typeof loadIncome === 'function') loadIncome();
    } else {
      throw new Error(data.error || 'Sync failed');
    }
  } catch (e) {
    alert('Square sync failed or not configured.');
  } finally {
    status.style.display = 'none';
  }
}
