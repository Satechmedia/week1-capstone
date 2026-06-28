'use strict';

const API = '/api';
const store = {
  get access() { return localStorage.getItem('accessToken'); },
  set access(v) { v ? localStorage.setItem('accessToken', v) : localStorage.removeItem('accessToken'); },
  get refresh() { return localStorage.getItem('refreshToken'); },
  set refresh(v) { v ? localStorage.setItem('refreshToken', v) : localStorage.removeItem('refreshToken'); },
};

/* ----------------------------- helpers ----------------------------------- */
const $ = (sel) => document.querySelector(sel);

function toast(message, ok = true) {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast ${ok ? 'ok' : 'err'}`;
  setTimeout(() => { el.className = 'toast hidden'; }, 3200);
}

function money(n) {
  return '₦' + Number(n).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

let lastBalance = 0;
/** Smoothly count the balance up/down to its new value. */
function animateMoney(el, target) {
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = lastBalance;
  const end = Number(target) || 0;
  lastBalance = end;
  if (reduce || start === end) { el.textContent = money(end); return; }
  const duration = 700;
  const t0 = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = money(start + (end - start) * eased);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

async function api(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && store.access) headers.Authorization = `Bearer ${store.access}`;
  const res = await fetch(API + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.errors?.[0]?.message || data.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

/* ----------------------------- views ------------------------------------- */
function showAuth() {
  $('#authView').classList.remove('hidden');
  $('#dashView').classList.add('hidden');
  $('#userBadge').classList.add('hidden');
}

function showDash() {
  $('#authView').classList.add('hidden');
  $('#dashView').classList.remove('hidden');
  $('#userBadge').classList.remove('hidden');
}

/* ----------------------------- tab switching ----------------------------- */
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const isLogin = tab.dataset.tab === 'login';
    $('#loginForm').classList.toggle('hidden', !isLogin);
    $('#registerForm').classList.toggle('hidden', isLogin);
  });
});

/* ----------------------------- auth -------------------------------------- */
$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const res = await api('/auth/register', {
      method: 'POST',
      body: {
        fullName: f.get('fullName'),
        email: f.get('email'),
        password: f.get('password'),
        bvn: f.get('bvn'),
        pin: f.get('pin'),
      },
    });
    store.access = res.data.tokens.accessToken;
    store.refresh = res.data.tokens.refreshToken;
    toast('Account created! Complete KYC to start transacting.');
    e.target.reset();
    await loadDashboard();
  } catch (err) {
    toast(err.message, false);
  }
});

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const res = await api('/auth/login', {
      method: 'POST',
      body: { email: f.get('email'), password: f.get('password') },
    });
    store.access = res.data.tokens.accessToken;
    store.refresh = res.data.tokens.refreshToken;
    toast('Welcome back!');
    e.target.reset();
    await loadDashboard();
  } catch (err) {
    toast(err.message, false);
  }
});

$('#logoutBtn').addEventListener('click', () => {
  store.access = null;
  store.refresh = null;
  showAuth();
  toast('Logged out');
});

/* ----------------------------- KYC --------------------------------------- */
$('#kycForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/kyc/verify', { method: 'POST', auth: true, body: { bvn: f.get('bvn') } });
    toast('KYC verified! Wallet operations unlocked.');
    e.target.reset();
    await loadDashboard();
  } catch (err) {
    toast(err.message, false);
  }
});

/* ----------------------------- wallet actions ---------------------------- */
$('#fundForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/wallets/fund', {
      method: 'POST', auth: true,
      body: { amount: Number(f.get('amount')), description: f.get('description') || undefined },
    });
    toast('Wallet funded');
    e.target.reset();
    await loadDashboard();
  } catch (err) { toast(err.message, false); }
});

$('#transferForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/wallets/transfer', {
      method: 'POST', auth: true,
      body: {
        recipientAccountNo: f.get('recipientAccountNo'),
        amount: Number(f.get('amount')),
        pin: f.get('pin'),
        description: f.get('description') || undefined,
      },
    });
    toast('Transfer successful');
    e.target.reset();
    await loadDashboard();
  } catch (err) { toast(err.message, false); }
});

$('#withdrawForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api('/wallets/withdraw', {
      method: 'POST', auth: true,
      body: {
        amount: Number(f.get('amount')),
        bankCode: f.get('bankCode'),
        accountNumber: f.get('accountNumber'),
        accountName: f.get('accountName'),
        pin: f.get('pin'),
        description: f.get('description') || undefined,
      },
    });
    toast('Withdrawal successful');
    e.target.reset();
    await loadDashboard();
  } catch (err) { toast(err.message, false); }
});

$('#refreshTx').addEventListener('click', () => loadTransactions());

/* ----------------------------- dashboard load ---------------------------- */
async function loadDashboard() {
  try {
    const res = await api('/users/me', { auth: true });
    const { user, wallet } = res.data;
    showDash();
    $('#badgeName').textContent = user.fullName;
    const avatar = $('#avatar');
    if (avatar) avatar.textContent = (user.fullName || '?').trim().charAt(0).toUpperCase();
    animateMoney($('#balance'), wallet.balance);
    $('#accountNo').textContent = user.accountNo;
    $('#debitLimit').textContent = money(wallet.debitLimit);
    $('#creditLimit').textContent = money(wallet.creditLimit);

    const pill = $('#kycPill');
    if (user.isKYCValidated) {
      pill.textContent = '● KYC verified';
      pill.className = 'pill pill-ok';
      $('#kycCard').classList.add('hidden');
    } else {
      pill.textContent = '● KYC pending';
      pill.className = 'pill pill-warn';
      $('#kycCard').classList.remove('hidden');
    }
    await loadTransactions();
  } catch (err) {
    // Token invalid/expired — fall back to auth view.
    store.access = null;
    store.refresh = null;
    showAuth();
  }
}

async function loadTransactions() {
  try {
    const res = await api('/transactions?limit=25', { auth: true });
    const list = $('#txList');
    const items = res.data.items;
    if (!items.length) {
      list.innerHTML = '<p class="muted">No transactions yet.</p>';
      return;
    }
    const icons = {
      FUNDING: '💰', WITHDRAWAL: '🏦', TRANSFER_IN: '⬇️', TRANSFER_OUT: '⬆️',
    };
    list.innerHTML = items.map((t, i) => {
      const credit = t.direction === 'CREDIT';
      const sign = credit ? '+' : '-';
      const date = new Date(t.createdAt).toLocaleString();
      const icon = icons[t.type] || (credit ? '⬇️' : '⬆️');
      return `<div class="tx" style="animation-delay:${i * 0.04}s">
        <div class="tx-left">
          <span class="tx-icon ${credit ? 'credit' : 'debit'}">${icon}</span>
          <span class="tx-text">
            <span class="tx-type">${t.type.replace(/_/g, ' ')}</span>
            <span class="tx-desc">${t.description || '—'} · ${date}</span>
          </span>
        </div>
        <span class="tx-amt ${credit ? 'credit' : 'debit'}">${sign}${money(t.amount)}</span>
      </div>`;
    }).join('');
  } catch (err) {
    /* ignore */
  }
}

/* ----------------------------- bootstrap --------------------------------- */
if (store.access) {
  loadDashboard();
} else {
  showAuth();
}
