const FlowPay = (() => {
  const CONFIG = {
    name: 'FlowPay',
    tagline: 'Crypto In. Naira Out.',
    rate: 1520,
    feeFlatNGN: 2000,
    networks: [
      { id: 'base', name: 'Base', chainId: 8453, enabled: true, currency: 'USDT, ETH', note: 'Recommended · Low fees' },
      { id: 'core', name: 'Core', chainId: 1116, enabled: true, currency: 'CORE', note: 'Live' },
      { id: 'ethereum', name: 'Ethereum', chainId: 1, enabled: false, currency: 'USDT', note: 'Coming soon' },
      { id: 'tron', name: 'Tron', chainId: 195, enabled: false, currency: 'USDT', note: 'Coming soon' }
    ],
    explorer: 'https://basescan.org',
    explorers: { base: 'https://basescan.org', core: 'https://scan.coredao.org' },
    chainNames: { base: 'Base', core: 'Core' },
    // Assets that can be sent on-chain. Must match
    // ASSET_CONFIG in netlify/functions/flowpay.js.
    // fee: 'config' → server-charged platform fee
    // (config/app → cryptoFee); 0 → free (platform
    // absorbs gas).
    cryptoAssets: [
      { symbol: 'USDT', name: 'Tether USD', chain: 'base', type: 'token', decimals: 6, contract: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2', fee: 'config', min: '1 USDT' },
      { symbol: 'ETH', name: 'Ethereum', chain: 'base', type: 'native', decimals: 18, fee: 0, min: '0.001 ETH' },
      { symbol: 'CORE', name: 'Core', chain: 'core', type: 'native', decimals: 18, fee: 0, min: '0.1 CORE' }
    ]
  };

  let logoId = 0;
  const logo = (size = 34) => { const gradient = 'flowpay-logo-' + (++logoId); return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="13" fill="url(#' + gradient + ')"/><path d="M14 30.5c4.5-1.5 6.5-9 10-13 2-2.2 4.5-3.5 7-3.5" stroke="#04140B" stroke-width="3.4" stroke-linecap="round"/><path d="M14 21.5c4.5 1.5 6.5 9 10 13 2 2.2 4.5 3.5 7 3.5" stroke="#04140B" stroke-width="3.4" stroke-linecap="round" opacity=".55"/><defs><linearGradient id="' + gradient + '" x1="0" y1="0" x2="48" y2="48"><stop stop-color="#19E68C"/><stop offset="1" stop-color="#00C853"/></linearGradient></defs></svg>' };

  const NAV = [
    { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', href: 'dashboard.html' },
    { id: 'wallet', label: 'Wallet', icon: 'wallet', href: 'wallet.html' },
    { id: 'p2p', label: 'P2P Marketplace', icon: 'store', href: 'p2p.html' },
    { id: 'buy', label: 'Buy Crypto', icon: 'circle-plus', href: 'buy.html' },
    { id: 'sell', label: 'Sell Crypto', icon: 'circle-minus', href: 'sell.html' },
    { id: 'cashout', label: 'Cash Out', icon: 'landmark', href: 'cashout.html' },
    { id: 'transactions', label: 'Transactions', icon: 'receipt-text', href: 'transactions.html' },
    { id: 'banks', label: 'Banks', icon: 'building-2', href: 'banks.html' },
    { id: 'notifications', label: 'Notifications', icon: 'bell', href: 'notifications.html' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: 'settings.html' }
  ];

  const MNAV = [
    { id: 'dashboard', label: 'Home', icon: 'home', href: 'dashboard.html' },
    { id: 'send', label: 'Send', icon: 'send', href: 'send.html' },
    { id: 'wallet', label: 'Wallet', icon: 'wallet', href: 'wallet.html' },
    { id: 'transactions', label: 'Activity', icon: 'receipt-text', href: 'transactions.html' },
    { id: 'settings', label: 'Profile', icon: 'user', href: 'settings.html' }
  ];

  const TITLES = {
    dashboard: ['Dashboard', 'Your crypto overview'],
    wallet: ['Wallet', 'Balances, deposits and withdrawals'],
    send: ['Send Crypto', 'Transfer crypto to any wallet'],
    receive: ['Receive Crypto', 'Get paid in USDT'],
    p2p: ['P2P Marketplace', 'Buy and sell USDT with verified traders'],
    buy: ['Buy Crypto', 'Get USDT with NGN'],
    sell: ['Sell Crypto', 'Convert USDT to NGN'],
    order: ['P2P Order', 'Track your escrow order'],
    cashout: ['Cash Out', 'Convert crypto to Naira in your bank'],
    transactions: ['Transactions', 'Verified wallet activity'],
    banks: ['Bank Accounts', 'Manage payout accounts'],
    notifications: ['Notifications', 'Updates on your money'],
    settings: ['Settings', 'Account preferences'],
    security: ['Security', 'Protect your account']
  };

  let navBadges = {};

  const setBadge = (id, count) => { navBadges[id] = count; };

  const sidebarHTML = (active) => {
    const user = API.currentUser();
    const unread = navBadges.notifications || 0;
    return '' +
      '<div class="flex items-center gap-3 px-6 h-[72px] border-b" style="border-color:var(--border)">' +
        logo(34) +
        '<div><p class="font-display font-bold text-[17px] tracking-tight leading-none">FlowPay</p>' +
        '<p class="text-[10px] font-medium mt-1 tracking-wide" style="color:var(--muted)">CRYPTO IN. NAIRA OUT.</p></div>' +
      '</div>' +
      '<nav class="flex-1 overflow-y-auto px-4 py-5 no-scrollbar">' +
        '<p class="px-3 mb-2 text-[10px] font-bold tracking-[.14em]" style="color:var(--muted)">PAYMENTS</p>' +
        NAV.slice(0, 7).map(n => navItem(n, active, unread)).join('') +
        '<p class="px-3 mt-6 mb-2 text-[10px] font-bold tracking-[.14em]" style="color:var(--muted)">ACCOUNT</p>' +
        NAV.slice(7).map(n => navItem(n, active, unread)).join('') +
      '</nav>' +
      '<div class="p-4 space-y-1">' +
        '<a href="security.html" class="nav-item"><i data-lucide="life-buoy"></i>Help & Support</a>' +
        '<a href="settings.html" class="nav-item">' +
          (user ? UI.avatarHTML(user.name, 30) : '') +
          '<span class="truncate">' + (user ? UI.esc(user.name) : 'Profile') + '</span>' +
        '</a>' +
        '<button class="nav-item w-full" onclick="FlowPay.logout()"><i data-lucide="log-out"></i>Log out</button>' +
      '</div>';

    function navItem(n, active, unread) {
      const badge = n.id === 'notifications' && unread > 0 ? '<span class="nav-badge">' + unread + '</span>' : '';
      return '<a href="' + n.href + '" class="nav-item ' + (active === n.id ? 'active' : '') + '" data-nav="' + n.id + '"><i data-lucide="' + n.icon + '"></i>' + n.label + badge + '</a>';
    }
  };

  const topbarHTML = (active, title) => {
    const user = API.currentUser();
    const t = TITLES[active] || ['FlowPay', ''];
    return '<div class="flex items-center gap-4 h-[72px] px-5 lg:px-8 border-b sticky top-0 z-30 glass" style="border-color:var(--border)">' +
      '<button class="icon-btn lg:hidden" id="mobile-menu-toggle" aria-label="Open navigation" aria-haspopup="dialog"><i data-lucide="menu"></i></button>' +
      '<div class="lg:hidden flex items-center gap-2.5">' + logo(28) + '<div class="min-w-0" style="max-width:86px"><span class="font-display font-bold">FlowPay</span><p class="text-[10px] truncate" style="color:var(--muted)">' + UI.esc(t[0]) + '</p></div></div>' +
      '<div class="hidden lg:block"><h1 class="font-display font-bold text-[19px] tracking-tight leading-tight">' + (title || t[0]) + '</h1>' +
      '<p class="text-xs" style="color:var(--muted)">' + t[1] + '</p></div>' +
      '<div class="flex-1"></div>' +
      '<div class="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl w-64" style="background:var(--bg2);border:1px solid var(--border)">' +
        '<i data-lucide="search" class="w-4 h-4" style="color:var(--muted)"></i>' +
        '<input id="global-search" class="bg-transparent outline-none text-sm w-full" placeholder="Search transactions, orders…" style="color:var(--white)">' +
      '</div>' +
      '<div class="dropdown">' +
        '<button class="icon-btn relative" data-dropdown="bell-menu" id="bell-btn" aria-label="Notifications"><i data-lucide="bell"></i>' +
          '<span id="bell-dot" class="absolute top-2 right-2.5 w-2 h-2 rounded-full" style="background:var(--green);' + (navBadges.notifications ? '' : 'display:none') + '"></span>' +
        '</button>' +
        '<div class="dropdown-menu" id="bell-menu" style="width:320px"></div>' +
      '</div>' +
      (user ? '<div class="dropdown"><button class="flex items-center gap-2.5 p-1.5 rounded-xl transition-all hover:opacity-90" data-dropdown="user-menu">' +
        UI.avatarHTML(user.name, 36) +
        '<span class="hidden sm:block text-left"><span class="block text-sm font-semibold leading-tight">' + UI.esc(user.name) + '</span><span class="block text-[11px]" style="color:var(--muted)">' + UI.esc(user.email) + '</span></span>' +
        '<i data-lucide="chevron-down" class="w-4 h-4 hidden sm:block" style="color:var(--muted)"></i></button>' +
        '<div class="dropdown-menu" id="user-menu">' +
          '<a class="dropdown-item" href="settings.html"><i data-lucide="user"></i>Profile</a>' +
          '<a class="dropdown-item" href="security.html"><i data-lucide="shield-check"></i>Security</a>' +
          '<a class="dropdown-item" href="banks.html"><i data-lucide="building-2"></i>Bank accounts</a>' +
          '<div class="my-1" style="border-top:1px solid var(--border)"></div>' +
          '<button class="dropdown-item" style="color:#FCA5A5" onclick="FlowPay.logout()"><i data-lucide="log-out"></i>Log out</button>' +
        '</div></div>' : '') +
    '</div>';
  };

  const mobileNavHTML = (active) =>
    '<nav class="mobile-nav lg:hidden" aria-label="Primary navigation">' + MNAV.map(n =>
      '<a href="' + n.href + '" class="mnav-item ' + (active === n.id ? 'active' : '') + '"' + (active === n.id ? ' aria-current="page"' : '') + '><i data-lucide="' + n.icon + '"></i>' + n.label + '</a>'
    ).join('') + '</nav>';

  const render = (active, opts = {}) => {
    const sb = document.getElementById('shell-sidebar');
    const tb = document.getElementById('shell-topbar');
    document.body.classList.add('wallet-app');
    const mn = document.getElementById('shell-mobile');
    if (sb) { sb.className = 'fixed inset-y-0 left-0 w-64 hidden lg:flex flex-col z-40'; sb.style.background = 'var(--bg2)'; sb.style.borderRight = '1px solid var(--border)'; sb.innerHTML = sidebarHTML(active); }
    if (tb) tb.innerHTML = topbarHTML(active, opts.title);
    if (mn) mn.innerHTML = mobileNavHTML(active);
    lucide.createIcons();
    attachDropdowns();
    const menuToggle = document.getElementById('mobile-menu-toggle');
    if (menuToggle) menuToggle.addEventListener('click', () => {
      UI.modal(UI.modalHeader('Navigate') + '<nav class="p-4 grid gap-1" aria-label="Mobile navigation">' + NAV.map(n => '<a class="nav-item ' + (n.id === active ? 'active' : '') + '" href="' + n.href + '"' + (active === n.id ? ' aria-current="page"' : '') + '><i data-lucide="' + n.icon + '"></i>' + n.label + '</a>').join('') + '</nav>', { width: 420 });
    });
    if (opts.refreshBell !== false) refreshBell();
    renderConnectivityBanner();
  };

  // Persistent connectivity banner: the Firebase SDK is
  // signed in but Firestore is unreachable (token
  // refresh failing), so the app is serving saved
  // data and server-side features (bank verification)
  // are unavailable until the network recovers.
  function renderConnectivityBanner() {
    (async () => {
      try {
        if (typeof FirebaseBackend === 'undefined' || !FirebaseBackend.isReady()) return;
        await FirebaseBackend.reProbe().catch(() => {});
        const offline = FirebaseBackend.hasUser() && !FirebaseBackend.active();
        const old = document.getElementById('connectivity-banner');
        if (old) old.remove();
        const main = document.querySelector('main');
        if (!offline || !main) return;
        main.insertAdjacentHTML('afterbegin',
          '<div id="connectivity-banner" class="mb-5 flex items-center gap-3 px-4 py-3 rounded-2xl" style="background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.3)">' +
          '<i data-lucide="wifi-off" class="w-5 h-5 flex-shrink-0" style="color:#F59E0B"></i>' +
          '<p class="text-sm leading-snug" style="color:#FCD34D">You&rsquo;re offline — showing saved data. Bank verification is unavailable right now; you can still <b>add a bank manually</b>.</p>' +
          '</div>');
        lucide.createIcons();
      } catch (e) {}
    })();
  }

  async function refreshBell() {
    const menu = document.getElementById('bell-menu');
    if (!menu) return;
    const n = await API.getNotifications();
    menu.innerHTML = '<div class="flex items-center justify-between px-4 py-3"><span class="font-semibold text-sm">Notifications</span><button class="text-xs font-semibold" style="color:var(--green-accent)" onclick="API.markAllNotificationsRead().then(()=>{FlowPay.refreshBell();FlowPay.updateBadges();UI.toast(\'success\',\'All notifications read\')})">Mark all read</button></div>' +
      '<div class="max-h-80 overflow-y-auto">' +
      (n.length ? n.slice(0, 6).map(x =>
        '<a href="notifications.html" class="flex gap-3 px-4 py-3 transition-all hover:bg-white/5" style="' + (x.read ? '' : 'background:rgba(0,200,83,.04)') + '">' +
          UI.ntfIcon(x.type) +
          '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + UI.esc(x.title) + '</p>' +
          '<p class="text-xs truncate mt-0.5" style="color:var(--sub)">' + UI.esc(x.body) + '</p>' +
          '<p class="text-[10px] mt-1" style="color:var(--muted)">' + UI.timeAgo(x.date) + '</p></div>' +
          (x.read ? '' : '<span class="w-2 h-2 rounded-full mt-2 flex-shrink-0" style="background:var(--green)"></span>') +
        '</a>').join('') : '<p class="text-sm p-6 text-center" style="color:var(--muted)">No notifications yet</p>') +
      '</div>';
    lucide.createIcons();
  }

  async function updateBadges() {
    const c = await API.unreadCount();
    navBadges.notifications = c;
    const dot = document.getElementById('bell-dot');
    if (dot) dot.style.display = c ? '' : 'none';
    document.querySelectorAll('[data-nav="notifications"] .nav-badge').forEach(b => b.remove());
    const navLink = document.querySelector('[data-nav="notifications"]');
    if (navLink && c > 0) navLink.insertAdjacentHTML('beforeend', '<span class="nav-badge">' + c + '</span>');
  }

  const requireAuth = () => {
    if (!API.isAuthenticated()) {
      location.href = 'login.html?redirect=' + encodeURIComponent(location.pathname.split('/').pop());
      return false;
    }
    return true;
  };

  const logout = () => {
    API.signOut();
    toast('info', 'Signed out', 'See you soon.');
    setTimeout(() => { location.href = 'index.html'; }, 400);
  };

  const attachDropdowns = () => UI.attachDropdowns();
  const toast = (...a) => UI.toast(...a);

  const searchHook = (items, renderFn) => {
    const input = document.getElementById('global-search');
    if (!input) return;
    input.addEventListener('input', UI.debounce(() => renderFn(input.value.trim().toLowerCase()), 200));
  };

  // ── Live crypto pricing — CoinCap (free, CORS-enabled).
  //    Prices cached ~60s; static defaults used instantly so UI
  //    never waits. Live prices swap in asynchronously.
  const CG_IDS = { USDT: 'tether', USDC: 'usd-coin', ETH: 'ethereum', CORE: 'coredao', BTC: 'bitcoin', BNB: 'binancecoin', SOL: 'solana', TRX: 'tron', XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin' };
  const CC_IDS = { USDT: 'tether', USDC: 'usd-coin', ETH: 'ethereum', CORE: 'core', BTC: 'bitcoin', BNB: 'binance-coin', SOL: 'solana', TRX: 'tron', XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin' };
  const DEFAULT_PRICES = { USDT: 1, USDC: 1, ETH: 3300, CORE: 0.08, BTC: 60000, BNB: 580, SOL: 150, TRX: 0.06, XRP: 2.5, ADA: 0.4, DOGE: 0.06 };
  let PRICES = Object.assign({}, DEFAULT_PRICES);
  let pricesFetchedAt = 0;
  const PRICE_TTL = 60e3;

  const fetchPrices = async () => {
    if (Date.now() - pricesFetchedAt < PRICE_TTL) return PRICES;
    try {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch('https://api.coincap.io/v2/assets', { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const j = await res.json().catch(() => ({}));
        (j.data || []).forEach(a => { if (CC_IDS[a.symbol]) PRICES[a.symbol] = parseFloat(a.priceUsd); });
        pricesFetchedAt = Date.now();
      }
    } catch (e) { /* keep cached/defaults */ }
    return PRICES;
  };

  // Fire-and-forget background price refresh (non-blocking)
  const refreshPricesAsync = () => { fetchPrices().then(() => PRICES); };
  setInterval(refreshPricesAsync, PRICE_TTL);
  const price = (sym) => (PRICES[sym] != null ? PRICES[sym] : (DEFAULT_PRICES[sym] != null ? DEFAULT_PRICES[sym] : 0));
  // Normalise a wallet object so every known asset appears
  // (even if Firestore only stored the emptyWallet subset),
  // and recompute USD value from live price * balance.
  const getPricedWallet = async (w) => {
    fetchPrices(); // fire-and-forget background refresh
    const wallet = w || MOCK.emptyWallet();
    const assets = Object.assign({}, wallet.assets || {});
    const known = (CONFIG.cryptoAssets || []).map(a => a.symbol).concat(['NGN']);
    for (const sym of known) {
      if (!assets[sym]) {
        const ca = (CONFIG.cryptoAssets || []).find(a => a.symbol === sym);
        assets[sym] = { balance: 0, usdValue: 0, decimals: (ca && ca.decimals) || 2, enabled: true };
      } else {
        const a = assets[sym];
        const bal = +a.balance || 0;
        if (sym === 'NGN') a.usdValue = bal / (CONFIG.rate || 1520);
        else a.usdValue = +(bal * price(sym)).toFixed(2);
      }
    }
    return Object.assign({}, wallet, { assets, totalUSD: +Object.values(assets).reduce((s, a) => s + (+a.usdValue || 0), 0).toFixed(2) });
  };

  return { CONFIG, NAV, MNAV, logo, render, refreshBell, updateBadges, requireAuth, logout, searchHook, setBadge, price, fetchPrices, getPricedWallet };
})();
