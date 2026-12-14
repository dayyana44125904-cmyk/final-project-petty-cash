/* ==========================================================
   Petty Cash Book
   Data is stored in the 'transactions' array (lost on refresh).
   ========================================================== */

// ---------- Data and elements ----------
let accounts = [];            // loaded from data.json
const transactions = [];      // all recorded transactions
let currentFilter = 'all';    // 'all', 'in' (receipts), or 'out' (payments)

const form = document.getElementById('cashForm');
const fields = {
  date: document.getElementById('date'),
  type: document.getElementById('type'),
  account: document.getElementById('account'),
  description: document.getElementById('description'),
  amount: document.getElementById('amount')
};
const cashBody = document.getElementById('cashBody');
const formMessage = document.getElementById('formMessage');

// ---------- Helpers ----------
// Rupiah format, e.g. Rp 1.250.000
function formatRupiah(number) {
  const sign = number < 0 ? '-' : '';
  return sign + 'Rp ' + Math.abs(number).toLocaleString('id-ID');
}

// Format date YYYY-MM-DD -> DD/MM/YYYY
function formatDate(iso) {
  const parts = iso.split('-');
  return parts[2] + '/' + parts[1] + '/' + parts[0];
}

// Today's date (local time zone) as YYYY-MM-DD
function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

function accountName(code) {
  const acc = accounts.find(function (a) { return a.code === code; });
  return acc ? acc.name : code;
}

// ---------- Fetch API: load accounts from JSON ----------
async function loadAccounts() {
  try {
    const response = await fetch('data.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    accounts = data.accounts;
    fillAccountSelect();
    render();
  } catch (err) {
    fields.account.innerHTML = '<option value="">Failed to load accounts</option>';
    setError('account', 'Accounts failed to load. Open via http://localhost/..., not file://');
  }
}

// Fill the account <select> based on the selected transaction type
function fillAccountSelect() {
  const type = fields.type.value;
  fields.account.innerHTML = '';

  if (!type) {
    fields.account.innerHTML = '<option value="">-- Select type first --</option>';
    return;
  }

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '-- Select account --';
  fields.account.appendChild(placeholder);

  accounts
    .filter(function (acc) { return acc.type === type; })
    .forEach(function (acc) {
      const option = document.createElement('option');
      option.value = acc.code;
      option.textContent = acc.code + ' - ' + acc.name;
      fields.account.appendChild(option);
    });
}

// ---------- Calculation ----------
function getTotals() {
  let totalIn = 0;
  let totalOut = 0;
  transactions.forEach(function (t) {
    if (t.type === 'in') totalIn += t.amount;
    else totalOut += t.amount;
  });
  return { totalIn: totalIn, totalOut: totalOut, balance: totalIn - totalOut };
}

// ---------- Validation ----------
// Show (or clear) the error message below an input
function setError(name, message) {
  document.getElementById(name + 'Error').textContent = message;
  document.getElementById(name).classList.toggle('invalid', message !== '');
}

function clearErrors() {
  Object.keys(fields).forEach(function (name) { setError(name, ''); });
}

function validate() {
  clearErrors();
  let valid = true;

  const date = fields.date.value;
  const type = fields.type.value;
  const account = fields.account.value;
  const description = fields.description.value.trim();
  const amount = Number(fields.amount.value);
  const balance = getTotals().balance;

  // Date: required and not in the future
  if (!date) {
    setError('date', 'Date is required.');
    valid = false;
  } else if (date > todayISO()) {
    setError('date', 'Transaction date cannot be in the future.');
    valid = false;
  }

  // Transaction type
  if (!type) {
    setError('type', 'Select a transaction type.');
    valid = false;
  }

  // Account: required and must match the transaction type
  if (!account) {
    setError('account', 'Select an account.');
    valid = false;
  } else {
    const acc = accounts.find(function (a) { return a.code === account; });
    if (!acc || acc.type !== type) {
      setError('account', 'Account does not match the transaction type.');
      valid = false;
    }
  }

  // Description
  if (description === '') {
    setError('description', 'Description is required.');
    valid = false;
  }

  // Amount: positive whole number; a payment cannot exceed the cash balance
  if (fields.amount.value === '' || isNaN(amount)) {
    setError('amount', 'Amount is required and must be a number.');
    valid = false;
  } else if (amount <= 0) {
    setError('amount', 'Amount must be greater than 0.');
    valid = false;
  } else if (!Number.isInteger(amount)) {
    setError('amount', 'Amount must be a whole number (Rupiah).');
    valid = false;
  } else if (type === 'out' && amount > balance) {
    setError('amount', 'Payment exceeds the cash balance (' + formatRupiah(balance) + ').');
    valid = false;
  }

  return valid;
}

// ---------- Display (DOM) ----------
function addCell(row, text, className) {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  row.appendChild(td);
}

// Summary numbers count up/down smoothly instead of jumping
const shownValues = { totalIn: 0, totalOut: 0, balance: 0 };
const animationFrames = {};

function animateNumber(id, target) {
  const el = document.getElementById(id);
  const from = shownValues[id];
  shownValues[id] = target;
  cancelAnimationFrame(animationFrames[id]);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (from === target || reduceMotion) {
    el.textContent = formatRupiah(target);
    return;
  }

  const start = performance.now();
  const duration = 500;
  function step(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);   // ease-out
    el.textContent = formatRupiah(Math.round(from + (target - from) * eased));
    if (progress < 1) animationFrames[id] = requestAnimationFrame(step);
  }
  animationFrames[id] = requestAnimationFrame(step);
}

// Rebuild the table rows and update every total
function render() {
  cashBody.innerHTML = '';
  let shown = 0;

  // The running balance is calculated over ALL transactions, then filtered for display
  let running = 0;
  transactions.forEach(function (t) {
    running += t.type === 'in' ? t.amount : -t.amount;
    if (currentFilter !== 'all' && t.type !== currentFilter) return;
    shown++;

    const row = document.createElement('tr');
    addCell(row, formatDate(t.date));
    addCell(row, accountName(t.account));
    addCell(row, t.description);
    addCell(row, t.type === 'in' ? formatRupiah(t.amount) : '', 'num in');
    addCell(row, t.type === 'out' ? formatRupiah(t.amount) : '', 'num out');
    addCell(row, formatRupiah(running), 'num');
    cashBody.appendChild(row);
  });

  if (shown === 0) {
    const message = transactions.length === 0
      ? 'No transactions yet. Fill in the form to start recording.'
      : 'No transactions of this type yet.';
    cashBody.innerHTML = '<tr class="empty-row"><td colspan="6">' + message + '</td></tr>';
  }

  const totals = getTotals();
  animateNumber('totalIn', totals.totalIn);
  animateNumber('totalOut', totals.totalOut);
  animateNumber('balance', totals.balance);
  document.getElementById('footIn').textContent = formatRupiah(totals.totalIn);
  document.getElementById('footOut').textContent = formatRupiah(totals.totalOut);
  document.getElementById('footBalance').textContent = formatRupiah(totals.balance);
}

// Highlight the active card and show which filter is on
function syncCards() {
  document.querySelectorAll('.summary-item').forEach(function (card) {
    if (card.dataset.filter === 'all') return;
    const active = card.dataset.filter === currentFilter;
    card.classList.toggle('active', active);
    card.setAttribute('aria-pressed', active);
    card.querySelector('.card-hint').textContent = active ? 'Click again to show all' : card.dataset.hint;
  });

  const labels = { in: 'receipts only', out: 'payments only' };
  document.getElementById('filterInfo').textContent =
    currentFilter === 'all' ? '' : 'Showing ' + labels[currentFilter] + '. Running balances still include all transactions.';
}

// ---------- Events ----------
// Clear a field's error message as soon as the user edits it
Object.keys(fields).forEach(function (name) {
  ['input', 'change'].forEach(function (eventName) {
    fields[name].addEventListener(eventName, function () { setError(name, ''); });
  });
});

// Changing the type reloads the account list
fields.type.addEventListener('change', function () {
  fillAccountSelect();
  setError('account', '');
});

form.addEventListener('submit', function (event) {
  event.preventDefault();
  formMessage.textContent = '';
  if (!validate()) return;

  // Save the record
  transactions.push({
    date: fields.date.value,
    type: fields.type.value,
    account: fields.account.value,
    description: fields.description.value.trim(),
    amount: Number(fields.amount.value)
  });

  render();
  form.reset();
  fillAccountSelect();
  fields.date.value = todayISO();
  formMessage.textContent = 'Transaction saved.';
});

// Click a summary card to filter the table (click again to show all)
document.querySelector('.summary').addEventListener('click', function (event) {
  const card = event.target.closest('.summary-item');
  if (!card) return;

  const wanted = card.dataset.filter;
  currentFilter = (wanted === currentFilter) ? 'all' : wanted;
  syncCards();
  render();
  document.getElementById('table-section').scrollIntoView({ behavior: 'smooth' });
});

// ---------- Start ----------
fields.date.value = todayISO();
fields.date.max = todayISO();
loadAccounts();
render();