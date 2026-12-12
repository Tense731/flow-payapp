// Cross-tab balance update notifications
const BALANCE_CHANNEL = new BroadcastChannel('flowpay-balance');

// Merge on-chain balances (source of truth) with Firestore wallet
function mergeOnChainBalances(wallet, onchain) {
  if (!onchain?.ok || !onchain.balances) return wallet;
  const merged = Object.assign({}, wallet);
  merged.assets = Object.assign({}, wallet.assets || {});
  for (const [sym, data] of Object.entries(onchain.balances)) {
    if (data?.balance != null) {
      merged.assets[sym] = Object.assign({}, merged.assets[sym] || {}, {
        balance: data.balance,
        decimals: data.decimals
      });
    }
  }
  return merged;
}

const WalletPage = (() => {
  async function boot() {
    if (window.FlowPayPrivy?.enabled) return window.EmbeddedPages.wallet();
    if (!(await API.pageBoot())) return;
    FlowPay.render('wallet');
    FlowPay.updateBadges();
    const [raw, dep, onchain] = await Promise.all([
      API.getWalletBalance(),
      API.getDepositAddress(),
      API.getOnChainBalances()
    ]);
    // Merge on-chain balances (source of truth) with Firestore wallet
    const merged = mergeOnChainBalances(raw, onchain);
    console.log('[wallet] boot on-chain:', JSON.stringify(onchain));
    const w = await FlowPay.getPricedWallet(merged);
    const user = API.currentUser();
    const total = w.totalUSD;
    const address = dep.ok ? dep.address : w.address;

    document.getElementById('wallet-total').textContent = UI.fmtUSD(total);
    document.getElementById('wallet-address').textContent = UI.shortAddr(address);
    document.getElementById('wallet-address-full').textContent = address;

    renderNetworks(w.network);
    renderAssets(w);
    renderRecent();

    document.getElementById('btn-deposit').addEventListener('click', openDeposit);
    document.getElementById('btn-withdraw').addEventListener('click', () => { location.href = 'send.html'; });
    document.getElementById('btn-send').addEventListener('click', () => { location.href = 'send.html'; });
    document.getElementById('btn-receive').addEventListener('click', () => { location.href = 'receive.html'; });
    document.getElementById('btn-copy-address').addEventListener('click', () => UI.copyText(address, 'Wallet address copied'));

    // Auto-refresh when deposits are credited from any tab
    window.addEventListener('flowpay:balance-updated', () => refreshBalance());
    BALANCE_CHANNEL.onmessage = (e) => { if (e.data?.type === 'balance-updated') refreshBalance(); };
  }

  async function refreshBalance() {
    const [raw, dep, onchain] = await Promise.all([
      API.getWalletBalance(),
      API.getDepositAddress(),
      API.getOnChainBalances()
    ]);
    const merged = mergeOnChainBalances(raw, onchain);
    const w = await FlowPay.getPricedWallet(merged);
    const address = dep.ok ? dep.address : w.address;
    console.log('[wallet] on-chain:', JSON.stringify(onchain));
    document.getElementById('wallet-total').textContent = UI.fmtUSD(w.totalUSD);
    document.getElementById('wallet-address').textContent = UI.shortAddr(address);
    document.getElementById('wallet-address-full').textContent = address;
    renderAssets(w);
    renderRecent();
    FlowPay.updateBadges();
  }

  function renderNetworks(active) {
    const el = document.getElementById('network-chips');
    el.innerHTML = FlowPay.CONFIG.networks.map(n =>
      '<button class="chip ' + (n.id === active.toLowerCase() ? '' : 'opacity-50') + '" ' + (n.enabled ? '' : 'disabled') + ' data-net="' + n.id + '">' +
        '<span class="dot-live" style="' + (n.enabled ? '' : 'background:var(--muted);animation:none') + '"></span>' + n.name +
        (n.enabled ? '' : '<span class="pill pill-muted" style="padding:.1rem .4rem">Soon</span>') +
      '</button>').join('');
  }

  function renderAssets(w) {
    const el = document.getElementById('asset-list');
    const names = Object.fromEntries((MOCK.assetCatalog || []).map(a => [a.symbol, a.name]));
    const chainOf = {};
    (FlowPay.CONFIG.cryptoAssets || []).forEach(a => { chainOf[a.symbol] = a.chain; });
    el.innerHTML = Object.entries(w.assets).map(([sym, a]) => {
      const enabled = a.enabled && a.usdValue > 0;
      const netName = ((FlowPay.CONFIG.chainNames || {})[chainOf[sym]]) || 'Base';
      return '<div class="card p-4 flex flex-wrap items-center gap-4 card-hover min-w-0">' +
        '<div class="flex-shrink-0">' + UI.assetLogo(sym, 44) + '</div>' +
        '<div class="min-w-0 flex-1 flex-wrap"><p class="font-semibold text-sm truncate">' + sym + '</p><p class="text-xs truncate" style="color:var(--muted)">' + names[sym] + ' · ' + netName + '</p></div>' +
        '<div class="text-right w-full sm:w-auto flex-shrink-0"><p class="font-display font-bold text-sm sm:text-base">' + UI.fmtCrypto(a.balance, a.decimals) + ' ' + sym + '</p>' +
        '<p class="text-xs truncate" style="color:var(--sub)">' + UI.fmtUSD(a.usdValue) + '</p></div>' +
        '<div class="hidden sm:flex gap-2 flex-shrink-0">' +
          (enabled ? '<button class="btn btn-dark btn-sm" onclick="location.href=\'send.html?asset=' + sym + '\'">Send</button>' : '<span class="pill pill-muted">Soon</span>') +
        '</div></div>';
    }).join('');
    lucide.createIcons();
  }

  async function renderRecent() {
    const txs = await API.getTransactions();
    const el = document.getElementById('recent-tx');
    el.innerHTML = txs.slice(0, 5).map(t =>
      '<div class="flex items-center gap-3.5 p-3.5 rounded-2xl transition-all hover:bg-white/[.03] cursor-pointer" onclick="location.href=\'transactions.html\'">' +
        UI.txIcon(t.type) +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + UI.esc(t.desc) + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + UI.timeAgo(t.date) + '</p></div>' +
        '<div class="text-right"><p class="text-sm font-bold ' + (t.amount > 0 ? 'text-green-400' : '') + '">' + (t.amount > 0 ? '+' : '') + (t.asset === 'NGN' ? UI.fmtNGN(parseFloat(t.fiat.replace(/[₦,]/g, ''))) : UI.fmtCrypto(Math.abs(t.amount)) + ' ' + t.asset) + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + t.fiat + '</p></div>' +
        UI.statusPill(t.status) +
      '</div>').join('');
    lucide.createIcons();
  }

  function openDeposit() {
    Promise.all([API.getWalletBalance(), API.getDepositAddress()]).then(([wal, dep]) => {
      const address = dep.ok ? dep.address : (wal && wal.address) || '';
      const html = UI.modalHeader('Deposit crypto', 'Send crypto to your FlowPay wallet') +
        '<div class="p-6 pt-4"><div class="flex justify-center mb-5"><div class="qr-box" id="deposit-qr"></div></div>' +
        '<p class="text-center text-xs mb-3" style="color:var(--muted)">USDT & ETH on Base · CORE on Core</p>' +
        '<div class="input-group"><input class="input pr-24 font-mono text-xs" id="deposit-addr" value="' + UI.esc(address) + '" readonly><button class="btn btn-primary btn-sm absolute right-2 top-1/2 -translate-y-1/2" id="deposit-copy">Copy</button></div>' +
        '<div class="mt-4 p-3.5 rounded-xl text-xs leading-relaxed" style="background:rgba(245,158,11,.07);border:1px solid rgba(245,158,11,.22);color:#FBBF24">' +
          '<div class="flex gap-2"><i data-lucide="alert-triangle" class="w-4 h-4 flex-shrink-0 mt-0.5"></i><span>Only send <b>USDT or ETH on Base</b>, or <b>CORE on Core</b>, to this address. Assets sent on other networks cannot be recovered.</span></div></div>' +
        '</div>';
      const m = UI.modal(html, { width: 440 });
      UI.qrcode(m.querySelector('#deposit-qr'), address);
      m.querySelector('#deposit-copy').addEventListener('click', () => UI.copyText(address, 'Address copied'));
      lucide.createIcons();
    });
  }

  return { boot };
})();

const DashboardPage = (() => {
  async function boot() {
    if (window.FlowPayPrivy?.enabled) return window.EmbeddedPages.dashboard();
    if (!(await API.pageBoot())) return;
    FlowPay.render('dashboard');
    FlowPay.updateBadges();
    const user = API.currentUser();
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('greeting').innerHTML = greet + ', <span>' + UI.esc(user ? user.firstName : 'there') + '</span>';
    document.getElementById('today-line').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    await refreshDashboard();

    // Auto-refresh when deposits are credited from any tab
    window.addEventListener('flowpay:balance-updated', () => refreshDashboard());
    BALANCE_CHANNEL.onmessage = (e) => { if (e.data?.type === 'balance-updated') refreshDashboard(); };
  }

  async function refreshDashboard() {
    const [raw, onchain] = await Promise.all([
      API.getWalletBalance(),
      API.getOnChainBalances()
    ]);
    // Merge on-chain balances (source of truth) with Firestore wallet
    const merged = mergeOnChainBalances(raw, onchain);
    console.log('[dashboard] on-chain:', JSON.stringify(onchain));
    const w = await FlowPay.getPricedWallet(merged);
    const total = w.totalUSD;
    document.getElementById('total-balance').textContent = UI.fmtUSD(total);

    const names = Object.fromEntries((MOCK.assetCatalog || []).map(a => [a.symbol, a.name]));
    const chainOf = {};
    (FlowPay.CONFIG.cryptoAssets || []).forEach(a => { chainOf[a.symbol] = a.chain; });
    const assets = (FlowPay.CONFIG.cryptoAssets || []);
    document.getElementById('dash-assets').innerHTML = assets.map(a => {
      const e = w.assets[a.symbol] || { balance: 0, usdValue: 0, decimals: a.decimals };
      const bal = +e.balance || 0;
      const sub = (FlowPay.CONFIG.chainNames[a.chain] || a.chain);
      return '<div class="card p-4 flex flex-wrap items-center gap-4 card-hover min-w-0">' +
        '<div class="flex-shrink-0">' + UI.assetLogo(a.symbol, 40) + '</div>' +
        '<div class="min-w-0 flex-1 flex-wrap"><p class="font-semibold text-sm truncate">' + a.symbol + '</p><p class="text-xs truncate" style="color:var(--muted)">' + (names[a.symbol] || a.symbol) + ' · ' + sub + '</p></div>' +
        '<div class="text-right w-full sm:w-auto flex-shrink-0"><p class="font-display font-bold text-sm sm:text-base">' + UI.fmtCrypto(bal, e.decimals) + ' ' + a.symbol + '</p><p class="text-xs truncate" style="color:var(--sub)">' + UI.fmtUSD(+e.usdValue) + '</p></div></div>';
    }).join('');

    const txs = (await API.getTransactions()).slice(0, 4);
    document.getElementById('dash-activity').innerHTML = txs.map(t =>
      '<div class="flex items-center gap-3.5 p-3.5 rounded-2xl transition-all hover:bg-white/[.03] cursor-pointer" onclick="location.href=\'transactions.html\'">' +
        UI.txIcon(t.type) +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + UI.esc(t.desc) + '</p><p class="text-xs" style="color:var(--muted)">' + UI.timeAgo(t.date) + '</p></div>' +
        '<div class="text-right"><p class="text-sm font-bold ' + (t.amount > 0 ? 'text-green-400' : '') + '">' + (t.amount > 0 ? '+' : '') + (t.asset === 'NGN' ? t.fiat : UI.fmtCrypto(Math.abs(t.amount)) + ' ' + t.asset) + '</p><p class="text-xs" style="color:var(--muted)">' + (t.asset === 'NGN' ? '' : t.fiat) + '</p></div></div>').join('') ||
      '<p class="text-sm" style="color:var(--muted)">No activity yet — deposit or trade to get started.</p>';

    renderChart(w, txs);
    lucide.createIcons();
  }

  async function renderChart(w, txs) {
    if (typeof Chart === 'undefined') return;
    // Derive a 30-day USD portfolio series from real
    // transactions. New accounts show a flat zero line.
    const days = 30;
    const now = Date.now();
    const dayMs = 864e5;
    const buckets = new Array(days).fill(0);
    txs = txs || [];
    const all = await API.getTransactions();
    (all || []).forEach(t => {
      const ts = +t._sort || +t.date || 0;
      if (!ts) return;
      const d = Math.floor((now - ts) / dayMs);
      if (d < 0 || d >= days) return;
      const v = parseFloat(String(t.fiat || '').replace(/[^\d.-]/g, '')) || 0;
      // US-denominated value: NGN fiat -> USD via rate;
      // crypto fiat is already NGN, use usdValue when present.
      const usd = (t.asset === 'NGN' ? v / (FlowPay.CONFIG.rate || 1520) : v) || 0;
      if (usd) buckets[days - 1 - d] += usd;
    });
    let run = 0;
    const hist = buckets.map(v => (run += v));
    Chart.defaults.font.family = 'Inter';
    Chart.defaults.color = '#637068';
    new Chart(document.getElementById('portfolio-chart'), {
      type: 'line',
      data: { labels: hist.map((_, i) => 'Day ' + (i + 1)), datasets: [{ data: hist, borderColor: '#19E68C', borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: '#19E68C', tension: .45, fill: true, backgroundColor: (c) => { const g = c.chart.ctx.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, 'rgba(0,200,83,.20)'); g.addColorStop(1, 'rgba(0,200,83,0)'); return g; } }] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { intersect: false, mode: 'index' }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#111B16', borderColor: '#1B2A22', borderWidth: 1, padding: 12, displayColors: false, callbacks: { label: (c) => UI.fmtUSD(c.parsed.y) } } }, scales: { x: { display: false }, y: { grid: { color: 'rgba(27,42,34,.55)' }, ticks: { font: { size: 11 }, callback: (v) => '$' + (v / 1000).toFixed(1) + 'k' } } } }
    });
  }

  return { boot };
})();

