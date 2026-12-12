window.EmbeddedPages = (() => {
  const bridge = () => window.FlowPayPrivy;
  const el = id => document.getElementById(id);
  const text = (id, value) => { if (el(id)) el(id).textContent = value; };
  const go = path => { location.href = path; };
  async function start(page) {
    if (!(await API.pageBoot())) return false;
    FlowPay.render(page);
    return true;
  }
  function actions(container) {
    if (!container || el('embedded-create')) return;
    const group = document.createElement('div');
    group.className = 'flex flex-wrap gap-2 mt-4';
    group.innerHTML = '<button class="btn btn-dark btn-sm" id="embedded-create">Create wallet</button>' +
      '<button class="btn btn-dark btn-sm" id="embedded-backup">Back up EVM wallet</button>' +
      '<button class="btn btn-dark btn-sm" id="embedded-create-solana">Create Solana wallet</button>' +
      '<button class="btn btn-dark btn-sm" id="embedded-backup-solana">Back up Solana wallet</button>';
    container.appendChild(group);
    el('embedded-create').addEventListener('click', async () => {
      try { await bridge().createWallet(); location.reload(); } catch (error) { UI.toast('error', 'Wallet creation', error.message); }
    });
    el('embedded-backup').addEventListener('click', async () => {
      try { await bridge().backup(); } catch (error) { UI.toast('error', 'Wallet backup', error.message); }
    });
    el('embedded-create-solana').addEventListener('click', async () => {
      try { await bridge().createWallet('solana'); location.reload(); } catch (error) { UI.toast('error', 'Solana wallet creation', error.message); }
    });
    el('embedded-backup-solana').addEventListener('click', async () => {
      try { await bridge().backup('solana'); } catch (error) { UI.toast('error', 'Solana wallet backup', error.message); }
    });
  }
  async function cards(target) {
    const list = bridge().networks().filter(n => !n.testnet);
    const container = el(target);
    if (!container) return;
    container.innerHTML = list.map(n => {
      return '<div class="asset-card card p-4 min-w-0"><div class="asset-heading flex items-center gap-3">' + UI.assetLogo(n.symbol, 36) + '<p class="font-semibold">' + UI.esc(n.symbol + ' · ' + n.name) + '</p></div>' +
        '<p class="asset-balance font-mono text-sm break-all mt-3" id="balance-' + UI.esc(n.id) + '">Loading balance…</p>' +
        '<p class="asset-value text-sm mt-1" id="value-' + UI.esc(n.id) + '" style="color:var(--sub)">Loading USD estimate…</p>' +
        '<p class="asset-caption text-xs mt-2" style="color:var(--muted)">' + (n.contract ? 'Token · fees in ' + UI.esc(n.feeSymbol) : 'Native asset') + ' · finalized on-chain balance</p></div>';
    }).join('');
    const balances = {}; let quotes = {}, busy = false;
    function values() {
      for (const n of list) {
        const balance = balances[n.id];
        const value = balance ? (BigInt(balance.atomic) === 0n ? 0n : Portfolio.value(balance.atomic, n.decimals, quotes[n.symbol])) : null;
        text('value-' + n.id, value === null ? 'USD estimate unavailable' : '≈ ' + Portfolio.dollars(value));
      }
      if (target === 'dash-assets') {
        const total = Portfolio.total(list, balances, quotes);
        text('total-balance', total.formatted);
        text('portfolio-status', (total.complete ? 'Estimated portfolio value' : 'Partial value · ' + total.available + '/' + list.length + ' balances priced') + ' · refreshed ' + new Date().toLocaleTimeString());
        text('price-state', Object.values(quotes).some(quote => Portfolio.value('1', 0, quote) !== null) ? 'Live prices' : 'Prices unavailable');
        text('usdt-price-state', Portfolio.value('1', 0, quotes.USDT) !== null ? 'Live' : 'Unavailable');
        text('usdt-rate', quotes.USDT ? Portfolio.dollars(Portfolio.value('1', 0, quotes.USDT) || 0n) : 'Unavailable');
        text('usdt-rate-desc', 'USDT market value in USD · CoinGecko');
      }
    }
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      await Promise.allSettled([
        Portfolio.prices().then(result => { quotes = result.prices; values(); }).catch(() => { quotes = {}; values(); }),
        ...list.map(async n => {
          try { const value = await bridge().snapshot(n.id); balances[n.id] = value; text('balance-' + n.id, value.formatted + ' ' + n.symbol); }
          catch { delete balances[n.id]; text('balance-' + n.id, 'Balance unavailable'); }
          values();
        })
      ]);
      busy = false;
    }
    await refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pagehide', () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); }, { once: true });
  }
  async function recent(target) {
    const container = el(target);
    if (!container) return;
    try {
      const list = await API.getTransactions();
      container.innerHTML = list.slice(0, 5).map(t => '<button class="flex items-center justify-between gap-3 p-4 w-full text-left activity-entry" data-receipt="' + UI.esc(t.id) + '">' + UI.assetLogo(t.asset, 28) +
        '<span class="text-sm flex-1">' + UI.esc(t.desc) + '</span><span class="text-sm activity-amount">' + UI.esc(UI.txAmount(t)) + ' ' + UI.statusPill(t.status) + '</span></button>').join('') ||
        '<p class="p-4 text-sm" style="color:var(--muted)">No verified activity recorded yet. Older deposits can be verified by transaction hash on Receive.</p>';
      container.querySelectorAll('[data-receipt]').forEach(button => button.addEventListener('click', () => UI.transactionReceipt(list.find(t => t.id === button.dataset.receipt))));
    } catch { container.textContent = 'Transaction history unavailable. Please retry.'; }
  }
  function watchDeposits(target) {
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      // Keep RPC discovery separate from balance/price loading.
      const queue = bridge().networks().filter(n => !n.testnet);
      await Promise.allSettled(Array.from({ length: 2 }, async () => {
        while (queue.length) {
          const n = queue.shift();
          try { await bridge().deposits(n.id); } catch {}
        }
      }));
      await recent(target); busy = false;
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
  }
  async function wallet() {
    if (!(await start('wallet'))) return;
    actions(el('network-chips').parentElement);
    text('wallet-total', 'Loading…'); text('wallet-address', 'Creating wallet…');
    el('btn-copy-address').disabled = true;
    for (const [id, href] of [['btn-deposit', 'receive.html'], ['btn-receive', 'receive.html'], ['btn-send', 'send.html'], ['btn-withdraw', 'send.html']]) {
      el(id).addEventListener('click', () => go(href));
    }
    let w;
    try { w = await bridge().wallet(); }
    catch (error) { text('wallet-total', 'Unavailable'); text('wallet-address', error.message); return; }
    text('wallet-address', UI.shortAddr(w.address)); text('wallet-address-full', w.address);
    el('btn-copy-address').disabled = false;
    let displayedAddress = w.address;
    el('btn-copy-address').addEventListener('click', () => UI.copyText(displayedAddress, 'Address copied'));
    const networks = bridge().networks();
    el('network-chips').innerHTML = networks.map(n => '<button class="chip" data-network="' + UI.esc(n.id) + '">' + UI.esc(n.name) + '</button>').join('');
    let generation = 0;
    async function select(id) {
      const ticket = ++generation, n = networks.find(item => item.id === id);
      text('wallet-total', 'Loading…'); text('wallet-network-name', n.name + (n.testnet ? ' (testnet)' : ' · Mainnet'));
      displayedAddress = ''; el('btn-copy-address').disabled = true;
      text('wallet-address', 'Loading address…'); text('wallet-address-full', '');
      el('wallet-qr').replaceChildren();
      try {
        const selectedWallet = await bridge().wallet(id);
        if (ticket !== generation) return;
        displayedAddress = selectedWallet.address;
        text('wallet-address', UI.shortAddr(displayedAddress)); text('wallet-address-full', displayedAddress);
        el('btn-copy-address').disabled = false;
        UI.qrcode(el('wallet-qr'), id === 'solana' ? 'solana:' + displayedAddress : n.contract ? 'ethereum:' + n.contract + '@' + n.chainId + '/transfer?address=' + displayedAddress : 'ethereum:' + displayedAddress + '@' + n.chainId);
        const balance = await bridge().snapshot(id);
        if (ticket === generation) text('wallet-total', balance.formatted + ' ' + n.symbol);
      } catch { if (ticket === generation) text('wallet-total', 'Balance unavailable'); }
    }
    el('network-chips').querySelectorAll('[data-network]').forEach(button => button.addEventListener('click', () => select(button.dataset.network)));
    await Promise.all([select('base'), cards('asset-list'), recent('recent-tx')]);
    watchDeposits('recent-tx');
  }
  async function dashboard() {
    if (!(await start('dashboard'))) return;
    text('greeting', 'Welcome to FlowPay'); text('today-line', 'Your embedded wallet · balances by network');
    text('total-balance', 'Loading…');
    const chart = el('portfolio-chart');
    if (chart) { chart.hidden = true; chart.parentElement.className = 'mb-5'; chart.parentElement.innerHTML = '<p id="portfolio-status" class="text-sm" style="color:var(--muted)" aria-live="polite">Loading verified balances and market prices…</p><a href="https://www.coingecko.com/" target="_blank" rel="noopener" class="text-xs" style="color:var(--muted)">Market data by CoinGecko · USD estimates</a>'; }
    // Wallet creation and recovery controls live on the Wallet page.
    await Promise.all([cards('dash-assets'), recent('dash-activity')]);
    watchDeposits('dash-activity');
  }
  async function buy() {
    if (!(await start('buy'))) return;
    const list = bridge().networks().filter(n => !n.testnet && n.canBuy !== false);
    el('buy-network').innerHTML = list.map(n => '<option value="' + UI.esc(n.id) + '">' + UI.esc(n.symbol + ' · ' + n.name) + '</option>').join('');
    let busy = false;
    el('btn-provider-buy').addEventListener('click', async () => {
      if (busy) return;
      busy = true; el('btn-provider-buy').disabled = true; el('buy-network').disabled = true;
      const id = el('buy-network').value;
      text('buy-provider-status', 'Opening secure provider checkout. Quotes and payment options depend on your location and verification.');
      try {
        await bridge().buy(id);
        text('buy-provider-status', 'Provider flow returned. Checking the blockchain; your balance updates only when the received funds are finalized.');
        const balance = await bridge().snapshot(id);
        text('buy-provider-status', 'Finalized on-chain balance: ' + balance.formatted + ' ' + balance.symbol + '. If your purchase is still settling, check Receive again later.');
      } catch (error) { text('buy-provider-status', error.message || 'No provider route is available. No wallet balance was credited.'); }
      finally { busy = false; el('btn-provider-buy').disabled = false; el('buy-network').disabled = false; }
    });
  }
  async function send() {
    if (!(await start('send'))) return;
    const networks = bridge().networks(), key = 'flowpay_embedded_pending_v1_' + bridge().userId();
    let pending = null, busy = false, draft = null, feedback = '';
    try { pending = JSON.parse(sessionStorage.getItem(key)); } catch {}
    if (pending?.signOnly && pending.nonce !== undefined && !pending.hash && pending.status === 'awaiting_approval') {
      pending.status = 'not_submitted'; pending.error = 'The signing session closed before broadcast. Review the transfer again.';
      sessionStorage.setItem(key, JSON.stringify(pending));
    }
    function controls() {
      if (pending && el('send-unlocked-notice')) el('send-unlocked-notice').hidden = true;
      const locked = !!pending && pending.status !== 'not_submitted';
      el('btn-review').disabled = busy || locked;
      el('btn-confirm-send').disabled = busy || !draft || !!pending;
      el('btn-send-status').disabled = busy || !pending || pending.status === 'not_submitted';
      el('btn-new-transfer').disabled = busy || (pending && !['completed', 'failed', 'not_submitted'].includes(pending.status));
      for (const id of ['send-network', 'send-address', 'send-amount']) el(id).disabled = busy || locked;
      if (el('send-lock-notice')) el('send-lock-notice').hidden = !pending || ['completed', 'failed', 'not_submitted'].includes(pending.status);
      if (el('send-lock-message')) el('send-lock-message').textContent = pending?.hash ? 'This transfer is waiting for verification. Check its status before starting another.' : 'A previous attempt is on hold. If no wallet approval appeared, use the check below to resolve it. No new transfer will be sent by this check.';
      if (el('btn-resolve-send')) { el('btn-resolve-send').disabled = busy || !pending; el('btn-resolve-send').textContent = busy ? 'Checking…' : 'Review previous attempt'; }
    }
    function display() {
      if (pending) {
        const state = pending.status === 'not_submitted' ? 'Not sent' : pending.status;
        text('send-status', state + (pending.hash ? ' · ' + pending.hash : pending.status === 'not_submitted' ? '' : ' · Do not repeat this send. Check wallet activity before making another transfer.') +
          (pending.error ? ' · ' + pending.error : '') + (feedback ? ' · ' + feedback : ''));
        const n = networks.find(n => n.id === pending.chain || n.id === pending.network);
        if (pending.hash && n && pending.status !== 'not_submitted') { el('send-explorer').href = n.explorer + '/tx/' + pending.hash; el('send-explorer').textContent = 'View transaction on explorer'; el('send-explorer').hidden = false; }
        else if (n && (n.id === 'solana' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pending.address || '') : /^0x[a-fA-F0-9]{40}$/.test(pending.address || ''))) {
          el('send-explorer').href = n.explorer + '/address/' + pending.address;
          el('send-explorer').textContent = 'Check wallet activity on explorer'; el('send-explorer').hidden = false;
        }
      }
      const legacy = pending && ['unknown', 'approval_pending'].includes(pending.status) && !pending.hash && (pending.network || pending.chain) === 'core';
      if (el('send-unapproved-recovery')) el('send-unapproved-recovery').hidden = !legacy;
      if (el('btn-discard-unapproved')) el('btn-discard-unapproved').disabled = busy || !legacy || !el('send-no-approval').checked;
      controls();
    }
    async function run(fn) {
      if (busy) return;
      busy = true; controls();
      feedback = '';
      try { await fn(); } catch (error) { feedback = error.shortMessage || error.message || 'Wallet request unavailable.'; text('send-status', feedback); }
      finally { busy = false; display(); }
    }
    el('send-network').innerHTML = '<option value="">Select an asset and network</option>' + networks.map(n => '<option value="' + UI.esc(n.id) + '">' + UI.esc(n.symbol + ' · ' + n.name + (n.testnet ? ' (testnet)' : ' · Mainnet')) + '</option>').join('');
    if (pending) {
      el('send-network').value = pending.network || pending.chain || ''; el('send-address').value = pending.to || '';
      let amount = pending.amount || '';
      if (typeof pending.amountAtomic === 'string' && /^\d+$/.test(pending.amountAtomic)) {
        const decimals = networks.find(n => n.id === (pending.network || pending.chain))?.decimals ?? 18;
        const digits = pending.amountAtomic.padStart(decimals + 1, '0');
        const fraction = decimals ? digits.slice(-decimals).replace(/0+$/, '') : '';
        amount = (decimals ? digits.slice(0, -decimals) : digits) + (fraction ? '.' + fraction : '');
      }
      el('send-amount').value = amount;
    }
    for (const id of ['send-network', 'send-address', 'send-amount']) el(id).addEventListener('input', () => { draft = null; text('send-review', ''); controls(); });
    el('btn-review').addEventListener('click', () => run(async () => {
      if (pending?.status === 'not_submitted') { sessionStorage.removeItem(key); pending = null; }
      draft = await bridge().review({ network: el('send-network').value, to: el('send-address').value.trim(), amount: el('send-amount').value.trim() });
      const n = networks.find(n => n.id === draft.network);
      text('send-review', draft.amount + ' ' + draft.symbol + ' to ' + draft.to + ' on ' + n.name + '.' + (draft.feeFormatted ? ' Maximum estimated network fee: ' + draft.feeFormatted + ' CORE.' : '') + ' Review the final amount and fee in your secure wallet confirmation.');
      text('send-status', 'Review the address and network, then confirm in your embedded wallet.');
    }));
    el('btn-confirm-send').addEventListener('click', () => run(async () => {
      if (!draft || pending) return;
      const request = { ...draft, status: 'approval_pending', id: crypto.randomUUID(), date: Date.now() };
      sessionStorage.setItem(key, JSON.stringify(request)); // Must succeed before initiating a real send.
      pending = request; draft = null;
      try {
        pending = await bridge().send(request, async progress => {
          pending = { ...pending, ...progress };
          sessionStorage.setItem(key, JSON.stringify(pending)); // Must succeed before broadcast.
          display();
        });
        try { sessionStorage.setItem(key, JSON.stringify(pending)); } catch {}
      } catch (error) {
        if (error.code === 4001 || error.code === 'ACTION_REJECTED') { pending = null; sessionStorage.removeItem(key); throw error; }
        pending.status = error.safeToRetry === true ? 'not_submitted' : error.hash || pending.hash ? 'broadcast_uncertain' : 'unknown';
        if (error.hash) pending.hash = error.hash;
        pending.error = String(error.shortMessage || error.message || 'Wallet request failed.').slice(0, 800);
        try { sessionStorage.setItem(key, JSON.stringify(pending)); } catch {}
      }
    }));
    el('btn-send-status').addEventListener('click', () => run(async () => {
      const hash = pending.hash || el('send-recovery-hash')?.value?.trim();
      if (!hash) throw Error('No transaction hash was returned. If the explorer shows this transfer, paste its hash below. If no wallet approval appeared, use the unapproved-attempt check.');
      pending = await bridge().checkTransaction({ ...pending, hash, chain: pending.chain || pending.network });
      if (['completed', 'failed'].includes(pending.status)) pending.error = '';
      sessionStorage.setItem(key, JSON.stringify(pending));
    }));
    el('btn-new-transfer').addEventListener('click', () => {
      pending = null; draft = null; sessionStorage.removeItem(key);
      feedback = '';
      text('send-review', ''); text('send-status', 'Select an asset and network.'); el('send-explorer').hidden = true; display();
    });
    if (el('send-no-approval')) el('send-no-approval').addEventListener('change', display);
    if (el('btn-discard-unapproved')) el('btn-discard-unapproved').addEventListener('click', () => run(async () => {
      if (!pending || pending.hash || !el('send-no-approval').checked) return;
      feedback = 'Checking outgoing wallet activity…'; display();
      const result = await bridge().inspectUnapproved(pending);
      if (!result.noOutgoingObserved) throw Error('The attempt could not be reconciled. Keep it on hold.');
      // The user explicitly requested dismissal and the chain check passed.
      // Unlock editing directly; reviewing and wallet approval are still required.
      sessionStorage.removeItem(key);
      pending = null; draft = null;
      feedback = '';
      text('send-review', ''); el('send-explorer').hidden = true;
      text('send-status', 'Unapproved attempt cleared. You can edit the form now. Review the amount and network fee before approving a new transfer.');
      if (el('send-unlocked-notice')) el('send-unlocked-notice').hidden = false;
    }));
    if (el('btn-resolve-send')) el('btn-resolve-send').addEventListener('click', () => {
      const target = el('send-unapproved-recovery') && !el('send-unapproved-recovery').hidden ? el('send-unapproved-recovery') : el('send-recovery-hash');
      target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      if (target === el('send-recovery-hash')) target?.focus?.();
      else el('send-no-approval')?.focus?.({ preventScroll: true });
    });
    text('send-status', 'Mainnet sends use real funds and network fees. SOL uses Solana; USDT uses Ethereum (ERC-20) and needs ETH for fees. Review the selected asset, network, amount and address before approving inside your wallet.');
    display();
  }
  function safe(fn) { return async () => { try { await fn(); } catch (error) { UI.toast('error', 'Wallet unavailable', error.message); } }; }
  return { wallet: safe(wallet), dashboard: safe(dashboard), send: safe(send), buy: safe(buy) };
})();
