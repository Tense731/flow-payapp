const UI = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtUSD = (n, dp = 2) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const fmtNGN = (n) => '₦' + Number(n).toLocaleString('en-US');
  const fmtCrypto = (n, dp = 2) => Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const txAmount = (t) => {
    if (t.asset === 'NGN') return t.fiat || '';
    const negative = ['send', 'withdrawal'].includes(t.type) || t.amount < 0;
    const sign = negative ? '-' : ['receive', 'deposit'].includes(t.type) || t.amount > 0 ? '+' : '';
    if (typeof t.amountAtomic === 'string' && /^\d{1,80}$/.test(t.amountAtomic) && Number.isInteger(t.decimals) && t.decimals >= 0 && t.decimals <= 36) {
      const padded = t.amountAtomic.padStart(t.decimals + 1, '0');
      const whole = t.decimals ? padded.slice(0, -t.decimals) : padded;
      const fraction = t.decimals ? padded.slice(-t.decimals).replace(/0+$/, '') : '';
      return sign + whole + (fraction ? '.' + fraction : '') + ' ' + t.asset;
    }
    return sign + fmtCrypto(Math.abs(t.amount)) + ' ' + t.asset;
  };
  const txExplorerUrl = (t) => {
    if ((t.network || t.chain) === 'solana') return /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(t.hash || '') ? 'https://explorer.solana.com/tx/' + t.hash : null;
    const explorers = { base: 'https://basescan.org', ethereum: 'https://etherscan.io', 'ethereum-usdt': 'https://etherscan.io', bsc: 'https://bscscan.com',
      core: 'https://scan.coredao.org', 'base-sepolia': 'https://sepolia.basescan.org', 'ethereum-sepolia': 'https://sepolia.etherscan.io' };
    const explorer = explorers[t.network || t.chain];
    return explorer && /^0x[0-9a-fA-F]{64}$/.test(t.hash || '') ? explorer + '/tx/' + t.hash : null;
  };
  const fmtCompact = (n) => n >= 1e9 ? '₦' + (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? '₦' + (n / 1e6).toFixed(1) + 'M' : '₦' + Number(n).toLocaleString();
  const timeAgo = (ts) => {
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return 'Just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtTime = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fmtDateTime = (ts) => fmtDate(ts) + ' · ' + fmtTime(ts);
  const shortAddr = (a) => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
  const initials = (name) => name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();

  const toast = (type, title, msg) => {
    const root = document.getElementById('toast-root') || document.body;
    const icons = { success: 'check-circle-2', error: 'alert-circle', info: 'info', warn: 'alert-triangle' };
    const colors = { success: 'text-green-400', error: 'text-red-400', info: 'text-sky-400', warn: 'text-amber-400' };
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<i data-lucide="' + (icons[type] || icons.info) + '" class="w-5 h-5 mt-0.5 flex-shrink-0 ' + (colors[type] || colors.info) + '"></i><div class="min-w-0"><p class="font-semibold text-sm">' + esc(title) + '</p>' + (msg ? '<p class="text-xs mt-0.5" style="color:var(--sub)">' + esc(msg) + '</p>' : '') + '</div>';
    root.appendChild(el);
    lucide.createIcons();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3800);
  };

  const modal = (html, opts = {}) => {
    closeModal();
    const root = document.getElementById('modal-root') || document.body;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = 'modal-backdrop';
    wrap.innerHTML = '<div class="modal-panel" style="max-width:' + (opts.width || 480) + 'px">' + html + '</div>';
    wrap.addEventListener('click', (e) => { if (e.target === wrap && opts.dismissable !== false) closeModal(); });
    root.appendChild(wrap);
    lucide.createIcons();
    return wrap;
  };
  const closeModal = () => { const m = document.getElementById('modal-backdrop'); if (m) m.remove(); };
  const modalHeader = (title, sub) => '<div class="flex items-start justify-between p-6 pb-0"><div><h3 class="font-display font-bold text-lg">' + esc(title) + '</h3>' + (sub ? '<p class="text-xs mt-1" style="color:var(--sub)">' + esc(sub) + '</p>' : '') + '</div><button class="icon-btn" onclick="UI.closeModal()"><i data-lucide="x"></i></button></div>';

  const confirmModal = ({ title, message, confirmLabel = 'Confirm', danger = false, onConfirm }) => {
    const html = modalHeader(title) +
      '<div class="p-6 pt-4"><p class="text-sm leading-relaxed" style="color:var(--sub)">' + message + '</p>' +
      '<div class="flex gap-3 mt-6">' +
      '<button class="btn btn-dark btn-md flex-1" onclick="UI.closeModal()">Cancel</button>' +
      '<button id="confirm-action" class="btn btn-md flex-1 ' + (danger ? 'btn-danger' : 'btn-primary') + '">' + esc(confirmLabel) + '</button></div></div>';
    const m = modal(html);
    m.querySelector('#confirm-action').addEventListener('click', () => { closeModal(); onConfirm && onConfirm(); });
  };

  const copyText = async (text, label = 'Copied') => {
    try { await navigator.clipboard.writeText(text); toast('success', label); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('success', label); } catch (err) { toast('error', 'Copy failed'); }
      ta.remove();
    }
  };

  const qrcode = (el, text) => {
    el.innerHTML = '';
    if (typeof QRCode === 'undefined') { el.innerHTML = '<div class="text-xs p-6 text-center" style="color:var(--sub)">QR unavailable</div>'; return; }
    new QRCode(el, { text, width: 200, height: 200, colorDark: '#050806', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  };

  const statusPill = (status) => {
    const map = {
      completed: ['Completed', 'pill-success'],
      pending: ['Pending', 'pill-warn'], processing: ['Processing', 'pill-warn'],
      failed: ['Failed', 'pill-danger'], expired: ['Expired', 'pill-muted'],
      active: ['Active', 'pill-success'], suspended: ['Suspended', 'pill-danger'],
      verified: ['Verified', 'pill-success'], open: ['Open', 'pill-danger'],
      under_review: ['Under review', 'pill-warn'], resolved: ['Resolved', 'pill-success'],
      payment_pending: ['Payment pending', 'pill-warn'], payment_sent: ['Payment sent', 'pill-warn'],
      payment_confirmed: ['Payment confirmed', 'pill-info'], crypto_locked: ['Crypto locked', 'pill-info'],
      crypto_released: ['Crypto released', 'pill-info'], disputed: ['Disputed', 'pill-danger'],
      low: ['Low risk', 'pill-success'], medium: ['Medium risk', 'pill-warn'], high: ['High risk', 'pill-danger']
    };
    const [label, cls] = map[status] || [status, 'pill-muted'];
    return '<span class="pill ' + cls + '">' + esc(label) + '</span>';
  };

  const txIcon = (type) => {
    const map = {
      send: ['arrow-up-right', 'text-amber-400'],
      receive: ['arrow-down-left', 'text-green-400'],
      p2p_buy: ['shopping-cart', 'text-green-400'],
      p2p_sell: ['badge-dollar-sign', 'text-green-400'],
      cashout: ['landmark', 'text-sky-400'],
      deposit: ['download', 'text-green-400'],
      withdrawal: ['upload', 'text-amber-400']
    };
    const [icon, color] = map[type] || ['arrow-right', 'text-gray-400'];
    return '<span class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:var(--bg2);border:1px solid var(--border)"><i data-lucide="' + icon + '" class="w-4.5 h-4.5 w-[18px] h-[18px] ' + color + '"></i></span>';
  };

  const ntfIcon = (type) => {
    const map = {
      payment_received: ['arrow-down-left', 'text-green-400'], order_created: ['receipt', 'text-sky-400'],
      crypto_locked: ['lock', 'text-amber-400'], payment_confirmed: ['check-circle-2', 'text-green-400'],
      crypto_released: ['unlock', 'text-green-400'], cashout_initiated: ['landmark', 'text-sky-400'],
      cashout_completed: ['landmark', 'text-green-400'], security_alert: ['shield-alert', 'text-red-400'],
      new_login: ['log-in', 'text-sky-400']
    };
    const [icon, color] = map[type] || ['bell', 'text-gray-400'];
    return '<span class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:var(--bg2);border:1px solid var(--border)"><i data-lucide="' + icon + '" class="w-[18px] h-[18px] ' + color + '"></i></span>';
  };

  const avatarHTML = (name, size = 40) => '<span class="avatar" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.36) + 'px">' + esc(initials(name)) + '</span>';

  // Real asset brand logos (atomiclabs cryptocurrency-icons on
  // jsDelivr). Falls back to a green letter tile if the CDN
  // image cannot load. Specific overrides for missing logos.
  const ASSET_LOGO_CDN = 'https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@master/svg/color/';
  const LOGO_OVERRIDES = {
    CORE: 'https://cdn.jsdelivr.net/gh/coredao-org/brand-assets@main/logo/Core_Logo_Color.svg',
    USDC: 'https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@master/svg/color/usd-coin.svg'
  };
  const letterSvg = (sym) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#0E5F3F"/><text x="64" y="84" font-family="Arial,sans-serif" font-size="' + (sym.length > 3 ? 34 : 48) + '" font-weight="bold" fill="#ffffff" text-anchor="middle">' + esc(sym.slice(0, 4)) + '</text></svg>';
  const letterTile = (sym, size) => {
    const svg = 'data:image/svg+xml,' + encodeURIComponent(letterSvg(sym));
    return '<img src="' + svg + '" width="' + size + '" height="' + size + '" alt="' + esc(sym) + '" style="border-radius:' + Math.round(size * 0.28) + 'px" draggable="false">';
  };
const assetLogo = (sym, size = 44) => {
    const upper = String(sym).toUpperCase();
    const prefix = typeof location !== 'undefined' && location.pathname.includes('/admin/') ? '../' : '';
    const local = { ETH: 'eth.png', BNB: 'bnb.png', SOL: 'sol.png', USDT: 'usdt.png', CORE: 'core.ico' };
    const src = local[upper] ? prefix + 'css/assets/' + local[upper] : LOGO_OVERRIDES[upper] || ASSET_LOGO_CDN + encodeURIComponent(upper.toLowerCase()) + '.svg';
    const fallback = 'data:image/svg+xml,' + encodeURIComponent(letterSvg(upper));
    return '<img src="' + esc(src) + '" width="' + size + '" height="' + size + '" alt="' + esc(upper) + '" loading="lazy" draggable="false" style="border-radius:' + Math.round(size * 0.28) + 'px;object-fit:contain;flex-shrink:0" onerror="this.onerror=null;this.src=\'' + esc(fallback) + '\'">';
  };

  const riskColor = (score) => score < 30 ? '#00C853' : score < 60 ? '#F59E0B' : '#EF4444';
  const transactionReceipt = t => {
    if (!t) return;
    const incoming = ['receive', 'deposit'].includes(t.type), explorer = txExplorerUrl(t);
    const fields = [['Status', t.status], ['Asset', t.asset], ['Network', t.networkName || t.network || t.chain],
      ['Amount', txAmount(t)], ['From', t.from || (incoming ? 'Unavailable' : t.address)], ['To', t.to || t.address],
      ['Date', fmtDateTime(t.date)], ['Block / slot', t.blockNumber || 'Pending'], ['Transaction hash', t.hash || 'Unavailable']];
    const panel = modal(modalHeader(incoming ? 'Deposit receipt' : 'Transfer receipt') + '<div class="p-6 pt-4">' +
      '<div class="flex items-center gap-3 mb-5">' + assetLogo(t.asset, 44) + '<div><p class="font-display font-bold text-xl">' + esc(txAmount(t)) + '</p><p class="text-xs" style="color:var(--muted)">' + esc(t.networkName || t.network || t.chain) + '</p></div></div>' +
      fields.map(([label, value]) => '<div class="py-2 text-sm" style="border-bottom:1px solid var(--border)"><p style="color:var(--muted)">' + label + '</p><p class="break-all font-mono text-xs mt-1">' + esc(value) + '</p></div>').join('') +
      (explorer ? '<a class="btn btn-dark btn-md btn-block mt-4" href="' + esc(explorer) + '" target="_blank" rel="noopener">View on blockchain explorer</a>' : '') +
      '<button class="btn btn-primary btn-md btn-block mt-3" id="download-receipt">Download receipt</button><p class="text-xs mt-3" style="color:var(--muted)">Blockchain transfer record. USD portfolio values are market estimates.</p></div>', { width: 490 });
    panel.querySelector('#download-receipt').addEventListener('click', () => {
      const content = 'FlowPay ' + (incoming ? 'deposit' : 'transfer') + ' receipt\n\n' + fields.map(([label, value]) => label + ': ' + value).join('\n') + (explorer ? '\nExplorer: ' + explorer : '');
      const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'flowpay-' + String(t.asset).replace(/[^a-z0-9]/gi, '') + '-receipt.txt'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  };
  const riskGauge = (score) => '<div class="risk-gauge" style="background:conic-gradient(' + riskColor(score) + ' ' + score * 3.6 + 'deg, #1C2A22 0deg)"><span class="risk-val">' + score + '</span></div>';

  const spinner = '<svg class="spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity=".2" stroke-width="3"/><path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

  const loading = (el, on, label) => {
    if (on) { el.dataset.orig = el.innerHTML; el.disabled = true; el.innerHTML = spinner + '<span>' + (label || 'Processing…') + '</span>'; }
    else { el.disabled = false; if (el.dataset.orig) el.innerHTML = el.dataset.orig; }
  };

  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const setCountdown = (el, ts) => {
    const tick = () => {
      const d = ts - Date.now();
      if (el) {
        if (d <= 0) { el.textContent = '00:00'; return; }
        const m = Math.floor(d / 60000), s = Math.floor((d % 60000) / 1000);
        el.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      }
    };
    tick();
    return setInterval(tick, 1000);
  };

  const attachDropdowns = () => {
    document.querySelectorAll('[data-dropdown]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = document.getElementById(btn.dataset.dropdown);
        if (!menu) return;
        const wasOpen = menu.classList.contains('open');
        document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
        if (!wasOpen) menu.classList.add('open');
      });
    });
    document.addEventListener('click', () => document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open')));
  };

  const togglePassword = (btn) => {
    const input = document.getElementById(btn.dataset.target);
    const isPwd = input.type === 'password';
    input.type = isPwd ? 'text' : 'password';
    btn.innerHTML = '<i data-lucide="' + (isPwd ? 'eye-off' : 'eye') + '"></i>';
    lucide.createIcons();
  };

  function responsiveTables() {
    for (const table of document.querySelectorAll('table')) {
      if (table.closest('.table-scroll,.overflow-x-auto')) continue;
      const wrapper = document.createElement('div'); wrapper.className = 'table-scroll';
      wrapper.setAttribute('tabindex', '0'); wrapper.setAttribute('role', 'region'); wrapper.setAttribute('aria-label', 'Scrollable data table');
      table.parentNode.insertBefore(wrapper, table); wrapper.appendChild(table);
    }
  }
  if (typeof MutationObserver !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    responsiveTables();
    let pending = false;
    new MutationObserver(changes => {
      if (pending || !changes.some(change => change.addedNodes.length)) return;
      pending = true; requestAnimationFrame(() => { pending = false; responsiveTables(); });
    }).observe(document.body, { childList: true, subtree: true });
  });
  return { esc, fmtUSD, fmtNGN, fmtCrypto, txAmount, txExplorerUrl, fmtCompact, timeAgo, fmtDate, fmtTime, fmtDateTime, shortAddr, initials, toast, modal, closeModal, modalHeader, confirmModal, copyText, qrcode, statusPill, txIcon, ntfIcon, avatarHTML, assetLogo, letterTile, transactionReceipt, riskColor, riskGauge, spinner, loading, debounce, setCountdown, attachDropdowns, togglePassword };
})();
