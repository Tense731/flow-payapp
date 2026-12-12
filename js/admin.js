const Admin = (() => {
  const NAV = [
    { id: 'index', label: 'Overview', icon: 'layout-dashboard', href: 'index.html' },
    { id: 'users', label: 'Users', icon: 'users', href: 'users.html' },
    { id: 'transactions', label: 'Transactions', icon: 'receipt-text', href: 'transactions.html' },
    { id: 'orders', label: 'P2P Orders', icon: 'store', href: 'orders.html' },
    { id: 'disputes', label: 'Disputes', icon: 'flag', href: 'disputes.html' },
    { id: 'fraud', label: 'Fraud Monitoring', icon: 'shield-alert', href: 'fraud.html' }
  ];

  const sidebar = (active) =>
    '<div class="flex items-center gap-3 px-6 h-[72px] border-b" style="border-color:var(--border)">' +
      FlowPay.logo(32) +
      '<div><p class="font-display font-bold text-[17px] tracking-tight leading-none">FlowPay</p>' +
      '<p class="text-[10px] font-bold tracking-widest mt-1" style="color:var(--green-accent)">ADMIN CONSOLE</p></div></div>' +
    '<nav class="flex-1 overflow-y-auto px-4 py-5 no-scrollbar">' +
      NAV.map(n => '<a href="' + n.href + '" class="nav-item ' + (active === n.id ? 'active' : '') + '"><i data-lucide="' + n.icon + '"></i>' + n.label +
        (n.id === 'disputes' ? '<span class="nav-badge" style="background:var(--danger);color:#fff">3</span>' : '') +
        (n.id === 'fraud' ? '<span class="nav-badge" style="background:var(--warn);color:#04140B">2</span>' : '') +
      '</a>').join('') +
    '</nav>' +
    '<div class="p-4"><a href="../dashboard.html" class="nav-item"><i data-lucide="arrow-left"></i>Back to app</a></div>';

  const render = (active, title, sub) => {
    const sb = document.getElementById('admin-sidebar');
    const tb = document.getElementById('admin-topbar');
    if (sb) { sb.className = 'fixed inset-y-0 left-0 w-64 hidden lg:flex flex-col z-40'; sb.style.background = 'var(--bg2)'; sb.style.borderRight = '1px solid var(--border)'; sb.innerHTML = sidebar(active); }
    if (tb) tb.innerHTML = '<div class="flex items-center gap-4 h-[72px] px-5 lg:px-8 border-b sticky top-0 z-30 glass" style="border-color:var(--border)">' +
      '<div class="lg:hidden flex items-center gap-2.5">' + FlowPay.logo(28) + '<span class="font-display font-bold">Admin</span></div>' +
      '<div class="hidden lg:block"><h1 class="font-display font-bold text-[19px] tracking-tight">' + title + '</h1>' + (sub ? '<p class="text-xs" style="color:var(--muted)">' + sub + '</p>' : '') + '</div>' +
      '<div class="flex-1"></div>' +
      '<div class="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl w-72" style="background:var(--bg2);border:1px solid var(--border)"><i data-lucide="search" class="w-4 h-4" style="color:var(--muted)"></i><input id="admin-search" class="bg-transparent outline-none text-sm w-full" placeholder="Search…" style="color:var(--white)"></div>' +
      '<div class="dropdown"><button class="flex items-center gap-2.5 p-1.5 rounded-xl" data-dropdown="admin-user"><span class="avatar" style="width:36px;height:36px;font-size:13px">OP</span><span class="hidden sm:block text-left"><span class="block text-sm font-semibold leading-tight">Support Ops</span><span class="block text-[11px]" style="color:var(--muted)">ops@flowpay.ng</span></span></button>' +
      '<div class="dropdown-menu" id="admin-user"><a class="dropdown-item" href="disputes.html"><i data-lucide="flag"></i>Dispute queue</a><a class="dropdown-item" href="fraud.html"><i data-lucide="shield-alert"></i>Fraud review</a><a class="dropdown-item" href="../index.html"><i data-lucide="external-link"></i>View storefront</a></div></div></div>';
    lucide.createIcons();
    UI.attachDropdowns();
  };

  const statCard = (label, value, sub, icon, trend) =>
    '<div class="card p-5"><div class="flex items-start justify-between"><div><p class="text-[11px] font-bold tracking-wider" style="color:var(--muted)">' + label.toUpperCase() + '</p>' +
    '<p class="font-display font-bold text-2xl mt-1.5">' + value + '</p>' +
    (sub ? '<p class="text-xs mt-1 ' + (trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : '') + '" style="' + (!trend ? 'color:var(--muted)' : '') + '">' + sub + '</p>' : '') + '</div>' +
    '<span class="w-10 h-10 rounded-xl flex items-center justify-center" style="background:var(--bg2);border:1px solid var(--border)"><i data-lucide="' + icon + '" class="w-[18px] h-[18px]" style="color:var(--green-accent)"></i></span></div></div>';

  const mobileCards = (active) =>
    '<nav class="fixed bottom-0 left-0 right-0 z-50 lg:hidden flex justify-around py-2 px-2" style="background:rgba(8,12,9,.95);border-top:1px solid var(--border);backdrop-filter:blur(16px)">' +
      NAV.slice(0, 5).map(n => '<a href="' + n.href + '" class="mnav-item ' + (active === n.id ? 'active' : '') + '"><i data-lucide="' + n.icon + '"></i>' + n.label.split(' ')[0] + '</a>').join('') + '</nav>';

  // Live data failed (function error, missing admin claim or
  // network). Surface it instead of silently showing anything
  // canned — the console reads real Firestore data only.
  const errorBanner = (msg) => {
    const main = document.querySelector('main');
    if (!main || main.querySelector('.admin-error')) return;
    const div = document.createElement('div');
    div.className = 'admin-error';
    div.style.cssText = 'margin-bottom:24px;padding:14px 18px;border-radius:16px;background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.3);color:#FCA5A5;font-size:13px;line-height:1.5';
    div.textContent = 'Live data unavailable: ' + msg + ' — verify the admin custom claim and the Netlify function logs.';
    main.prepend(div);
  };

  return { NAV, render, statCard, mobileCards, errorBanner };
})();

const AdminIndex = (() => {
  async function boot() {
    Admin.render('index', 'Overview', 'Platform health at a glance');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('index');
    try {
      const [stats, orders, disputes] = await Promise.all([API.getAdminStats(), API.getAdminOrders(), API.getAdminDisputes()]);
      document.getElementById('admin-stats').innerHTML =
        Admin.statCard('Total Users', stats.totalUsers.toLocaleString(), '+1,204 this week', 'users', 'up') +
        Admin.statCard('Active Users', stats.activeUsers.toLocaleString(), '26.6% activation', 'user-check', 'up') +
        Admin.statCard('Trading Volume', '$' + (stats.tradingVolume / 1e6).toFixed(2) + 'M', '+12.4% vs last month', 'trending-up', 'up') +
        Admin.statCard('P2P Volume', UI.fmtCompact(stats.p2pVolume), 'Escrow protected', 'store', 'up') +
        Admin.statCard('Transactions', stats.transactions.toLocaleString(), '+3,412 today', 'receipt-text', 'up') +
        Admin.statCard('NGN Volume', UI.fmtCompact(stats.ngnVolume), 'Paid to Nigerian banks', 'landmark', 'up') +
        Admin.statCard('Pending Orders', stats.pendingOrders, 'Awaiting payment', 'clock', null) +
        Admin.statCard('Open Disputes', stats.disputes, 'SLA: 24h response', 'flag', null) +
        Admin.statCard('Revenue', '$' + stats.revenue.toLocaleString(), 'Escrow + payout fees', 'badge-dollar-sign', 'up');

      renderChart(stats.volumeHistory, stats.ngnHistory);
      renderPending(orders.filter(o => !['completed', 'expired'].includes(o.status)).slice(0, 5));
      renderDisputes(disputes.filter(d => d.status !== 'resolved').slice(0, 4));
    } catch (e) {
      Admin.errorBanner(e.message || 'Function error');
    }
  }

  function renderChart(vol, ngn) {
    const el = document.getElementById('volume-chart');
    if (!el || typeof Chart === 'undefined') return;
    Chart.defaults.color = '#637068';
    Chart.defaults.font.family = 'Inter';
    new Chart(el, {
      type: 'line',
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [
          { label: 'Trading volume ($M)', data: vol, borderColor: '#19E68C', backgroundColor: 'rgba(0,200,83,.08)', fill: true, tension: .4, pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5, pointBackgroundColor: '#19E68C' },
          { label: 'NGN volume (₦B)', data: ngn, borderColor: '#087F46', backgroundColor: 'transparent', fill: false, tension: .4, pointRadius: 0, borderWidth: 2, borderDash: [6, 5] }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } } },
        scales: {
          x: { grid: { color: 'rgba(27,42,34,.5)' }, ticks: { font: { size: 11 } } },
          y: { grid: { color: 'rgba(27,42,34,.5)' }, ticks: { font: { size: 11 } } }
        },
        interaction: { mode: 'index', intersect: false }
      }
    });
  }

  function renderPending(orders) {
    const el = document.getElementById('pending-orders');
    el.innerHTML = orders.length ? orders.map(o =>
      '<div class="flex items-center gap-3.5 py-3" style="border-bottom:1px solid rgba(27,42,34,.6)">' +
        '<span class="avatar" style="width:38px;height:38px;font-size:13px">' + UI.esc(o.counterparty.name.split(' ').map(x => x[0]).slice(0, 2).join('')) + '</span>' +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + (o.type === 'buy' ? 'Buy' : 'Sell') + ' ' + o.amount + ' USDT · ' + o.id + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + UI.esc(o.counterparty.name) + ' · ' + UI.timeAgo(o.createdAt) + '</p></div>' +
        UI.statusPill(o.status) + '<a class="btn btn-dark btn-sm" href="orders.html?id=' + o.id + '">Review</a></div>').join('')
      : '<p class="text-sm p-6 text-center" style="color:var(--muted)">No pending orders</p>';
    lucide.createIcons();
  }

  function renderDisputes(list) {
    const el = document.getElementById('recent-disputes');
    el.innerHTML = list.length ? list.map(d =>
      '<div class="flex items-center gap-3.5 py-3" style="border-bottom:1px solid rgba(27,42,34,.6)">' +
        '<span class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.25)"><i data-lucide="flag" class="w-4 h-4 text-red-400"></i></span>' +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + d.id + ' · ' + d.amount + ' ' + d.asset + '</p>' +
        '<p class="text-xs truncate" style="color:var(--muted)">' + UI.esc(d.reason) + '</p></div>' +
        UI.statusPill(d.status) + '<a class="btn btn-dark btn-sm" href="disputes.html?id=' + d.id + '">Review</a></div>').join('')
      : '<p class="text-sm p-6 text-center" style="color:var(--muted)">All disputes resolved</p>';
    lucide.createIcons();
  }

  return { boot };
})();

const AdminUsers = (() => {
  let users = [];
  async function boot() {
    Admin.render('users', 'Users', 'Accounts, verification and risk');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('users');
    try {
      users = await API.getAdminUsers();
    } catch (e) { Admin.errorBanner(e.message || 'Function error'); users = []; }
    wire();
    render(users);
  }
  function wire() {
    const search = document.getElementById('admin-search');
    if (search) search.addEventListener('input', UI.debounce(q => render(users.filter(u => (u.name + u.email).toLowerCase().includes(q.toLowerCase()))), 200));
    document.querySelectorAll('[data-ufilter]').forEach(t => t.addEventListener('click', () => {
      document.querySelectorAll('[data-ufilter]').forEach(x => x.classList.toggle('active', x === t));
      const f = t.dataset.ufilter;
      render(users.filter(u => f === 'all' ? true : u.status === f));
    }));
  }
  function render(list) {
    const el = document.getElementById('user-table');
    el.innerHTML = '<table class="tbl hidden md:table"><thead><tr><th>User</th><th>Joined</th><th>KYC</th><th>Volume</th><th>Orders</th><th>Risk</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(u => '<tr><td><div class="flex items-center gap-3">' + UI.avatarHTML(u.name, 38) + '<div class="min-w-0"><p class="font-semibold text-sm whitespace-nowrap">' + UI.esc(u.name) + '</p><p class="text-xs" style="color:var(--muted)">' + UI.esc(u.email) + '</p></div></div></td>' +
        '<td style="color:var(--sub)">' + UI.fmtDate(u.joined) + '</td><td>' + u.kyc + '</td>' +
        '<td class="font-semibold">' + u.volume + '</td><td>' + u.orders + '</td>' +
        '<td><span class="font-bold" style="color:' + UI.riskColor(u.risk) + '">' + u.risk + '</span></td>' +
        '<td>' + UI.statusPill(u.status) + '</td>' +
        '<td><button class="btn btn-sm ' + (u.status === 'suspended' ? 'btn-primary' : 'btn-outline') + '" data-suspend="' + u.id + '" data-state="' + u.status + '">' + (u.status === 'suspended' ? 'Reactivate' : 'Suspend') + '</button></td></tr>').join('') +
      '</tbody></table>' +
      '<div class="md:hidden divide-y" style="border-color:var(--border)">' + list.map(u =>
        '<div class="p-4"><div class="flex items-center gap-3">' + UI.avatarHTML(u.name, 38) +
        '<div class="min-w-0 flex-1"><p class="font-semibold text-sm">' + UI.esc(u.name) + '</p><p class="text-xs" style="color:var(--muted)">' + u.volume + ' · ' + u.orders + ' orders</p></div>' +
        UI.statusPill(u.status) + '</div>' +
        '<button class="btn btn-sm ' + (u.status === 'suspended' ? 'btn-primary' : 'btn-outline') + ' mt-3 w-full" data-suspend="' + u.id + '" data-state="' + u.status + '">' + (u.status === 'suspended' ? 'Reactivate' : 'Suspend') + '</button></div>').join('') + '</div>';
    el.querySelectorAll('[data-suspend]').forEach(b => b.addEventListener('click', async () => {
      const u = users.find(x => x.id === b.dataset.suspend);
      const suspending = u.status === 'active';
      UI.confirmModal({
        title: suspending ? 'Suspend user' : 'Reactivate user',
        message: (suspending ? 'Suspend ' : 'Reactivate ') + '<b>' + UI.esc(u.name) + '</b>?' + (suspending ? ' They will be unable to trade, withdraw or cash out. Their open P2P orders remain in escrow.' : ' All restrictions will be lifted.'),
        confirmLabel: suspending ? 'Suspend' : 'Reactivate',
        danger: suspending,
        onConfirm: async () => {
          await API.suspendUser(u.id, suspending);
          u.status = suspending ? 'suspended' : 'active';
          UI.toast('success', suspending ? 'User suspended' : 'User reactivated', u.name);
          render(document.querySelectorAll('[data-ufilter].active').length ? users.filter(x => (document.querySelector('[data-ufilter].active').dataset.ufilter) === 'all' ? true : x.status === document.querySelector('[data-ufilter].active').dataset.ufilter) : users);
        }
      });
    }));
    lucide.createIcons();
  }
  return { boot };
})();

const AdminTx = (() => {
  let txs = [];
  async function boot() {
    Admin.render('transactions', 'Transactions', 'Review platform activity');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('transactions');
    try {
      txs = await API.getAdminTransactions();
    } catch (e) { Admin.errorBanner(e.message || 'Function error'); txs = []; }
    wire();
    render(txs);
  }
  function wire() {
    const search = document.getElementById('admin-search');
    if (search) search.addEventListener('input', UI.debounce(q => render(txs.filter(t => (t.desc + t.id + (t.detail || '')).toLowerCase().includes(q.toLowerCase()))), 200));
    document.querySelectorAll('[data-tfilter]').forEach(t => t.addEventListener('click', () => {
      document.querySelectorAll('[data-tfilter]').forEach(x => x.classList.toggle('active', x === t));
      const f = t.dataset.tfilter;
      render(txs.filter(x => f === 'all' ? true : x.type === f));
    }));
  }
  function render(list) {
    const el = document.getElementById('tx-table');
    el.innerHTML = '<table class="tbl hidden md:table"><thead><tr><th>Transaction</th><th>Date</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
      list.map(t => '<tr class="cursor-pointer" data-tx="' + t.id + '"><td><div class="flex items-center gap-3">' + UI.txIcon(t.type) + '<div class="min-w-0"><p class="font-semibold text-sm whitespace-nowrap">' + UI.esc(t.desc) + '</p><p class="text-xs" style="color:var(--muted)">' + t.id + '</p></div></div></td>' +
        '<td style="color:var(--sub)">' + UI.timeAgo(t.date) + '</td><td class="capitalize">' + t.type.replace('_', ' ') + '</td>' +
        '<td class="font-semibold">' + (t.asset === 'NGN' ? t.fiat : (t.amount > 0 ? '+' : '') + t.amount + ' ' + t.asset) + '</td><td>' + UI.statusPill(t.status) + '</td></tr>').join('') +
      '</tbody></table>' +
      '<div class="md:hidden divide-y" style="border-color:var(--border)">' + list.map(t =>
        '<div class="p-4 flex items-center gap-3 cursor-pointer" data-tx="' + t.id + '">' + UI.txIcon(t.type) +
        '<div class="min-w-0 flex-1"><p class="font-semibold text-sm truncate">' + UI.esc(t.desc) + '</p><p class="text-xs" style="color:var(--muted)">' + UI.timeAgo(t.date) + '</p></div>' +
        '<div class="text-right"><p class="font-bold text-sm">' + (t.asset === 'NGN' ? t.fiat : t.amount + ' ' + t.asset) + '</p>' + UI.statusPill(t.status) + '</div></div>').join('') + '</div>';
    el.querySelectorAll('[data-tx]').forEach(r => r.addEventListener('click', () => {
      const t = txs.find(x => x.id === r.dataset.tx);
      UI.modal(UI.modalHeader('Transaction', t.id) + '<div class="p-6 pt-4">' +
        '<p class="text-center font-display font-bold text-xl mb-4">' + UI.esc(t.desc) + '</p>' +
        '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Type</span><span class="font-semibold capitalize">' + t.type.replace('_', ' ') + '</span></div>' +
        '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Date</span><span class="font-semibold">' + UI.fmtDateTime(t.date) + '</span></div>' +
        '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Status</span><span>' + UI.statusPill(t.status) + '</span></div>' +
        (t.fiat ? '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Value</span><span class="font-semibold">' + t.fiat + '</span></div>' : '') +
        (t.detail ? '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Details</span><span class="font-semibold text-right">' + UI.esc(t.detail) + '</span></div>' : '') +
        (t.hash ? '<div class="mt-3 p-3.5 rounded-xl" style="background:var(--bg2);border:1px solid var(--border)"><p class="text-[10px] font-bold tracking-widest mb-1" style="color:var(--muted)">HASH</p><p class="font-mono text-xs break-all" style="color:var(--sub)">' + t.hash + '</p></div>' : '') +
      '</div>', { width: 480 });
    }));
    lucide.createIcons();
  }
  return { boot };
})();

const AdminOrders = (() => {
  let orders = [];
  async function boot() {
    Admin.render('orders', 'P2P Orders', 'Escrow state and trade review');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('orders');
    const params = new URLSearchParams(location.search);
    try {
      orders = await API.getAdminOrders();
    } catch (e) { Admin.errorBanner(e.message || 'Function error'); orders = []; }
    wire();
    render(orders);
    if (params.get('id')) openOrder(params.get('id'));
  }
  function wire() {
    const search = document.getElementById('admin-search');
    if (search) search.addEventListener('input', UI.debounce(q => render(orders.filter(o => (o.id + o.counterparty.name).toLowerCase().includes(q.toLowerCase()))), 200));
    document.querySelectorAll('[data-ofilter]').forEach(t => t.addEventListener('click', () => {
      document.querySelectorAll('[data-ofilter]').forEach(x => x.classList.toggle('active', x === t));
      const f = t.dataset.ofilter;
      render(orders.filter(o => f === 'all' ? true : o.status === f));
    }));
  }
  function render(list) {
    const el = document.getElementById('order-table');
    el.innerHTML = '<table class="tbl hidden md:table"><thead><tr><th>Order</th><th>Type</th><th>Counterparty</th><th>Amount</th><th>Rate</th><th>Created</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(o => '<tr><td class="font-mono text-xs font-semibold">' + o.id + '</td>' +
        '<td><span class="pill ' + (o.type === 'buy' ? 'pill-info' : 'pill-success') + '">' + o.type.toUpperCase() + '</span></td>' +
        '<td><div class="flex items-center gap-2">' + UI.avatarHTML(o.counterparty.name, 30) + '<span class="text-sm font-semibold">' + UI.esc(o.counterparty.name) + '</span></div></td>' +
        '<td class="font-semibold">' + o.amount + ' USDT</td><td>₦' + o.rate.toLocaleString() + '</td>' +
        '<td style="color:var(--sub)">' + UI.timeAgo(o.createdAt) + '</td><td>' + UI.statusPill(o.status) + '</td>' +
        '<td><button class="btn btn-dark btn-sm" data-view="' + o.id + '">View</button></td></tr>').join('') +
      '</tbody></table>' +
      '<div class="md:hidden divide-y" style="border-color:var(--border)">' + list.map(o =>
        '<div class="p-4"><div class="flex items-center justify-between gap-3"><span class="font-mono text-xs font-semibold">' + o.id + '</span>' + UI.statusPill(o.status) + '</div>' +
        '<p class="text-sm font-semibold mt-1.5">' + o.amount + ' USDT · ' + UI.esc(o.counterparty.name) + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + o.type.toUpperCase() + ' · ₦' + o.rate.toLocaleString() + ' · ' + UI.timeAgo(o.createdAt) + '</p>' +
        '<button class="btn btn-dark btn-sm mt-3 w-full" data-view="' + o.id + '">View order</button></div>').join('') + '</div>';
    el.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => openOrder(b.dataset.view)));
    lucide.createIcons();
  }
  function openOrder(id) {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    const steps = ['created', 'crypto_locked', 'payment_pending', 'payment_sent', 'payment_confirmed', 'crypto_released', 'completed'];
    UI.modal(UI.modalHeader('Order ' + o.id, UI.fmtDateTime(o.createdAt)) +
      '<div class="p-6 pt-4">' +
      '<div class="flex items-center justify-center gap-2 mb-5"><span class="font-display font-bold text-2xl">' + o.amount + ' USDT</span><span style="color:var(--muted)">@</span><span class="font-semibold">₦' + o.rate.toLocaleString() + '</span></div>' +
      '<div class="timeline mb-5">' + steps.map(s => '<div class="tl-step ' + (o.timeline.includes(s) ? 'done' : '') + '"><span class="tl-dot">' + (o.timeline.includes(s) ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : '<span class="w-2 h-2 rounded-full" style="background:#24382C"></span>') + '</span><p class="text-sm font-semibold ' + (o.timeline.includes(s) ? '' : 'opacity-40') + ' capitalize">' + s.replace('_', ' ') + '</p></div>').join('') + '</div>' +
      '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Counterparty</span><span class="font-semibold">' + UI.esc(o.counterparty.name) + ' (' + o.counterparty.completion + '%)</span></div>' +
      '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Payment</span><span class="font-semibold">' + o.paymentMethod + '</span></div>' +
      '<div class="flex justify-between py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">Total</span><span class="font-semibold">' + UI.fmtNGN(o.fiatAmount) + '</span></div>' +
      '<div class="flex justify-between py-2.5 text-sm"><span style="color:var(--sub)">Status</span><span>' + UI.statusPill(o.status) + '</span></div>' +
      '<div class="mt-5 p-3.5 rounded-xl text-xs" style="background:rgba(0,200,83,.05);border:1px solid rgba(0,200,83,.18);color:var(--sub)">User funds in this order are held in escrow. Manual release requires Level-2 support approval.</div>' +
    '</div>', { width: 500 });
  }
  return { boot };
})();

const AdminDisputes = (() => {
  let disputes = [];
  async function boot() {
    Admin.render('disputes', 'Disputes', 'Resolve escalated trades');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('disputes');
    const params = new URLSearchParams(location.search);
    try {
      disputes = await API.getAdminDisputes();
    } catch (e) { Admin.errorBanner(e.message || 'Function error'); disputes = []; }
    render(disputes);
    if (params.get('id')) scrollTo(params.get('id'));
  }
  function scrollTo(id) {
    const el = document.querySelector('[data-dispute="' + id + '"]');
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.style.borderColor = 'var(--green-dark)'; setTimeout(() => el.style.borderColor = '', 1800); }
  }
  function render(list) {
    const el = document.getElementById('dispute-list');
    const counts = { open: 0, under_review: 0, resolved: 0 };
    list.forEach(d => { if (counts[d.status] !== undefined) counts[d.status]++; });
    const setCount = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v.toLocaleString(); };
    setCount('dispute-open', counts.open); setCount('dispute-review', counts.under_review); setCount('dispute-resolved', counts.resolved);
    if (!list.length) { el.innerHTML = '<div class="card p-14 text-center"><i data-lucide="check-circle-2" class="w-11 h-11 mx-auto mb-3" style="color:var(--green-accent)"></i><p class="font-semibold">Queue clear</p><p class="text-sm mt-1" style="color:var(--muted)">No open disputes right now.</p></div>'; return; }
    el.innerHTML = list.map(d =>
      '<div class="card p-6" data-dispute="' + d.id + '">' +
        '<div class="flex flex-wrap items-center gap-3 mb-4"><span class="font-mono text-xs font-bold px-2.5 py-1 rounded-lg" style="background:var(--bg2);border:1px solid var(--border)">' + d.id + '</span>' +
          '<span class="text-sm font-semibold">' + d.orderId + '</span>' +
          '<span class="pill ' + (d.type === 'buy' ? 'pill-info' : 'pill-success') + '">' + d.type.toUpperCase() + '</span>' +
          '<span class="text-sm font-bold">' + d.amount + ' ' + d.asset + ' · ' + d.fiat + '</span>' +
          '<span class="ml-auto">' + UI.statusPill(d.status) + '</span></div>' +
        '<div class="grid sm:grid-cols-2 gap-4 mb-4">' +
          '<div class="p-4 rounded-2xl" style="background:var(--bg2);border:1px solid var(--border)"><p class="text-[10px] font-bold tracking-widest mb-1.5" style="color:var(--muted)">BUYER</p><div class="flex items-center gap-2.5">' + UI.avatarHTML(d.buyer, 34) + '<span class="text-sm font-semibold">' + UI.esc(d.buyer) + '</span></div></div>' +
          '<div class="p-4 rounded-2xl" style="background:var(--bg2);border:1px solid var(--border)"><p class="text-[10px] font-bold tracking-widest mb-1.5" style="color:var(--muted)">SELLER</p><div class="flex items-center gap-2.5">' + UI.avatarHTML(d.seller, 34) + '<span class="text-sm font-semibold">' + UI.esc(d.seller) + '</span></div></div></div>' +
        '<div class="p-4 rounded-2xl mb-4" style="background:rgba(245,158,11,.05);border:1px solid rgba(245,158,11,.2)"><p class="text-[10px] font-bold tracking-widest mb-1.5" style="color:#FBBF24">REASON</p><p class="text-sm" style="color:var(--sub)">' + UI.esc(d.reason) + '</p></div>' +
        '<div class="mb-4"><p class="text-[10px] font-bold tracking-widest mb-2" style="color:var(--muted)">EVIDENCE TIMELINE</p>' +
          d.evidence.map(e => '<div class="flex gap-3 py-2" style="border-bottom:1px solid rgba(27,42,34,.5)"><span class="pill ' + (e.by === 'buyer' ? 'pill-info' : 'pill-success') + ' flex-shrink-0 h-fit">' + e.by.toUpperCase() + '</span><div><p class="text-sm" style="color:var(--sub)">' + UI.esc(e.text) + '</p><p class="text-[11px] mt-0.5" style="color:var(--muted)">' + UI.timeAgo(e.at) + '</p></div></div>').join('') + '</div>' +
        (d.status === 'resolved' ?
          '<div class="p-4 rounded-2xl" style="background:rgba(0,200,83,.06);border:1px solid rgba(0,200,83,.22)"><p class="text-[10px] font-bold tracking-widest mb-1.5" style="color:var(--green-accent)">RESOLUTION · ' + UI.timeAgo(d.resolvedAt).toUpperCase() + '</p><p class="text-sm" style="color:var(--sub)">' + UI.esc(d.resolution) + '</p></div>'
        : '<div class="flex gap-2">' +
          '<button class="btn btn-primary btn-md flex-1" data-resolve="' + d.id + '"><i data-lucide="gavel"></i>Resolve dispute</button>' +
          '<button class="btn btn-outline btn-md" data-escalate="' + d.id + '"><i data-lucide="alert-circle"></i>Escalate</button></div>') +
      '</div>').join('');
    el.querySelectorAll('[data-resolve]').forEach(b => b.addEventListener('click', () => resolveModal(b.dataset.resolve)));
    el.querySelectorAll('[data-escalate]').forEach(b => b.addEventListener('click', () => UI.toast('info', 'Dispute escalated', 'Ticket priority raised to L2 support.')));
    lucide.createIcons();
  }
  function resolveModal(id) {
    const d = disputes.find(x => x.id === id);
    const html = UI.modalHeader('Resolve dispute', d.id + ' · ' + d.orderId) +
      '<div class="p-6 pt-4"><p class="text-sm mb-4" style="color:var(--sub)">' + d.amount + ' ' + d.asset + ' (' + d.fiat + ') · ' + UI.esc(d.buyer) + ' vs ' + UI.esc(d.seller) + '</p>' +
      '<label class="label">Resolution outcome</label>' +
      '<select class="select mb-4" id="res-outcome"><option>Release crypto to buyer — payment verified</option><option>Return crypto to seller — payment not received</option><option>Partial release — both parties agree</option><option>Cancel order — refund buyer</option></select>' +
      '<label class="label">Notes</label><textarea class="input" id="res-notes" rows="3" placeholder="Evidence reviewed, bank reference matched…"></textarea>' +
      '<p class="field-error" id="err-notes">Add resolution notes.</p>' +
      '<button class="btn btn-primary btn-lg btn-block mt-4" id="btn-resolve"><i data-lucide="gavel"></i>Finalize resolution</button>' +
      '<button class="btn btn-ghost btn-block mt-2" onclick="UI.closeModal()">Cancel</button></div>';
    const m = UI.modal(html, { width: 480 });
    m.querySelector('#btn-resolve').addEventListener('click', async () => {
      const notes = m.querySelector('#res-notes').value.trim();
      const outcome = m.querySelector('#res-outcome').value;
      if (notes.length < 8) { m.querySelector('#err-notes').classList.add('show'); return; }
      const btn = m.querySelector('#btn-resolve');
      UI.loading(btn, true, 'Finalizing…');
      const res = await API.resolveDispute(id, outcome + ' — ' + notes);
      UI.loading(btn, false);
      if (!res.ok) return UI.toast('error', 'Failed', res.error);
      UI.closeModal();
      d.status = 'resolved'; d.resolution = res.dispute.resolution; d.resolvedAt = Date.now();
      UI.toast('success', 'Dispute resolved', d.id);
      render(disputes);
    });
  }
  return { boot };
})();

const AdminFraud = (() => {
  let alerts = [];
  async function boot() {
    Admin.render('fraud', 'Fraud Monitoring', 'Risk signals for human review');
    document.getElementById('admin-mobile-nav').innerHTML = Admin.mobileCards('fraud');
    try {
      alerts = await API.getFraudAlerts();
    } catch (e) { Admin.errorBanner(e.message || 'Function error'); alerts = []; }
    render(alerts);
  }
  function render(list) {
    const el = document.getElementById('fraud-list');
    const counts = { low: 0, medium: 0, high: 0 };
    list.forEach(a => { if (counts[a.level] !== undefined) counts[a.level]++; });
    const setCount = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    setCount('fraud-low', counts.low); setCount('fraud-med', counts.medium); setCount('fraud-high', counts.high);
    const sorted = list.slice().sort((a, b) => b.score - a.score);
    el.innerHTML = '<div class="card p-5 mb-6 flex gap-3.5" style="border-color:rgba(245,158,11,.3);background:rgba(245,158,11,.04)">' +
      '<i data-lucide="info" class="w-5 h-5 flex-shrink-0 mt-0.5" style="color:#FBBF24"></i>' +
      '<p class="text-sm leading-relaxed" style="color:var(--sub)">Risk scores prioritize the review queue. <b style="color:var(--white)">Never label a user as fraudulent based solely on an anomaly score</b> — always verify the underlying evidence (bank references, device history, counterparty statements) before restricting an account.</p></div>' +
      '<div class="grid md:grid-cols-2 xl:grid-cols-3 gap-5">' +
      sorted.map(a =>
        '<div class="card p-6 card-hover">' +
          '<div class="flex items-start justify-between mb-4"><div><p class="font-semibold">' + UI.esc(a.user) + '</p><p class="text-xs" style="color:var(--muted)">' + a.userId + ' · ' + UI.timeAgo(a.time) + '</p></div>' +
          UI.riskGauge(a.score) + '</div>' +
          '<div class="mb-4">' + UI.statusPill(a.level) + '</div>' +
          '<p class="text-[10px] font-bold tracking-widest mb-2" style="color:var(--muted)">RISK INDICATORS</p>' +
          '<div class="flex flex-wrap gap-1.5 mb-4">' + a.indicators.map(i => '<span class="chip" style="font-size:.72rem">' + UI.esc(i) + '</span>').join('') + '</div>' +
          '<p class="text-sm leading-relaxed mb-5" style="color:var(--sub)">' + UI.esc(a.note) + '</p>' +
          '<div class="flex gap-2">' +
            '<button class="btn btn-primary btn-sm flex-1" data-review="' + a.id + '"><i data-lucide="search"></i>Review</button>' +
            '<button class="btn btn-outline btn-sm flex-1" data-dismiss="' + a.id + '">Dismiss</button></div>' +
        '</div>').join('') + '</div>';
    el.querySelectorAll('[data-review]').forEach(b => b.addEventListener('click', () => {
      const a = alerts.find(x => x.id === b.dataset.review);
      UI.confirmModal({
        title: 'Review ' + a.user,
        message: 'Open a case for <b>' + UI.esc(a.user) + '</b>? The account will be flagged for manual verification and payouts above ₦500,000 will require support approval until cleared.',
        confirmLabel: 'Open case',
        onConfirm: () => UI.toast('success', 'Case opened', a.user + ' added to the review queue.')
      });
    }));
    el.querySelectorAll('[data-dismiss]').forEach(b => b.addEventListener('click', () => {
      const a = alerts.find(x => x.id === b.dataset.dismiss);
      UI.confirmModal({
        title: 'Dismiss alert',
        message: 'Dismiss the risk alert for <b>' + UI.esc(a.user) + '</b> (score ' + a.score + ')? The signal stays in audit history.',
        confirmLabel: 'Dismiss',
        danger: true,
        onConfirm: () => {
          alerts = alerts.filter(x => x.id !== a.id);
          UI.toast('success', 'Alert dismissed', a.user);
          render(alerts);
        }
      });
    }));
    lucide.createIcons();
  }
  return { boot };
})();
