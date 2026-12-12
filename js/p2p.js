const P2P = (() => {
  let side = 'buy';
  let offers = [];
  let filters = { asset: 'ALL', payment: 'ALL', sort: 'best' };

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('p2p');
    FlowPay.updateBadges();
    const params = new URLSearchParams(location.search);
    if (params.get('side') === 'sell') side = 'sell';
    offers = await API.getP2POffers();
    wire();
    renderTabs();
    renderFilters();
    renderOffers();
    renderMarketPulse();
  }

  function wire() {
    document.querySelectorAll('[data-p2p-tab]').forEach(t => t.addEventListener('click', () => {
      side = t.dataset.p2pTab;
      renderTabs(); renderOffers();
    }));
    document.getElementById('filter-asset').addEventListener('change', e => { filters.asset = e.target.value; renderOffers(); });
    document.getElementById('filter-payment').addEventListener('change', e => { filters.payment = e.target.value; renderOffers(); });
    document.getElementById('filter-sort').addEventListener('change', e => { filters.sort = e.target.value; renderOffers(); });
  }

  function renderTabs() {
    document.querySelectorAll('[data-p2p-tab]').forEach(t => {
      t.classList.toggle('active', t.dataset.p2pTab === side);
    });
  }

  function renderFilters() {
    const payments = [...new Set(offers.map(o => o.payment))];
    document.getElementById('filter-payment').innerHTML = '<option value="ALL">All payment methods</option>' + payments.map(p => '<option>' + p + '</option>').join('');
  }

  function filtered() {
    let list = offers.filter(o => o.side === side);
    if (filters.payment !== 'ALL') list = list.filter(o => o.payment === filters.payment);
    if (filters.sort === 'best') list.sort((a, b) => side === 'buy' ? a.rate - b.rate : b.rate - a.rate);
    else if (filters.sort === 'rate-asc') list.sort((a, b) => a.rate - b.rate);
    else if (filters.sort === 'rate-desc') list.sort((a, b) => b.rate - a.rate);
    else if (filters.sort === 'trades') list.sort((a, b) => b.trades - a.trades);
    return list;
  }

  function renderOffers() {
    const list = filtered();
    const el = document.getElementById('offer-list');
    if (!list.length) {
      el.innerHTML = '<div class="card p-12 text-center col-span-full"><i data-lucide="search-x" class="w-10 h-10 mx-auto mb-3" style="color:var(--muted)"></i><p class="font-semibold">No offers match your filters</p><p class="text-sm mt-1" style="color:var(--muted)">Try a different payment method or asset.</p></div>';
      lucide.createIcons();
      return;
    }
    el.innerHTML = list.map(o => {
      const isBuy = side === 'buy';
      return '<div class="card p-5 card-hover flex flex-col gap-4">' +
        '<div class="flex items-center gap-3">' +
          UI.avatarHTML(o.avatar || o.name, 44) +
          '<div class="min-w-0 flex-1"><div class="flex items-center gap-1.5"><span class="font-semibold text-sm truncate">' + UI.esc(o.name) + '</span>' +
          (o.verified ? '<i data-lucide="badge-check" class="w-4 h-4 flex-shrink-0" style="color:var(--green-accent)"></i>' : '') + '</div>' +
          '<p class="text-xs" style="color:var(--muted)">' + o.trades.toLocaleString() + ' trades · ' + o.location + '</p></div>' +
          (o.online ? '<span class="flex items-center gap-1.5 text-[11px] font-semibold" style="color:var(--green-accent)"><span class="dot-live"></span>Online</span>' : '<span class="text-[11px]" style="color:var(--muted)">Away</span>') +
        '</div>' +
        '<div class="flex items-end justify-between">' +
          '<div><p class="text-[11px] font-bold tracking-wider" style="color:var(--muted)">PRICE</p>' +
          '<p class="font-display font-bold text-xl">₦' + o.rate.toLocaleString() + ' <span class="text-sm font-semibold" style="color:var(--sub)">/ USDT</span></p></div>' +
          '<div class="text-right"><p class="text-[11px] font-bold tracking-wider" style="color:var(--muted)">AVAILABLE</p>' +
          '<p class="font-bold text-sm">' + UI.fmtCrypto(o.available) + ' USDT</p></div>' +
        '</div>' +
        '<div class="flex items-center gap-2 text-xs" style="color:var(--sub)">' +
          '<span class="chip"><i data-lucide="percent" class="w-3 h-3"></i>' + o.completion + '% completion</span>' +
          '<span class="chip"><i data-lucide="credit-card"></i>' + o.payment + '</span>' +
        '</div>' +
        '<p class="text-xs" style="color:var(--muted)">Limits: ' + UI.fmtNGN(o.min) + ' – ' + UI.fmtNGN(o.max) + '</p>' +
        '<button class="btn ' + (isBuy ? 'btn-primary' : 'btn-dark') + ' btn-md btn-block" data-offer="' + o.id + '">' +
          '<i data-lucide="' + (isBuy ? 'shopping-cart' : 'badge-dollar-sign') + '"></i>' + (isBuy ? 'Buy USDT' : 'Sell USDT') + '</button>' +
      '</div>';
    }).join('');
    el.querySelectorAll('[data-offer]').forEach(b => b.addEventListener('click', () => {
      const offer = offers.find(o => o.id === b.dataset.offer);
      location.href = (side === 'buy' ? 'buy.html?offer=' : 'sell.html?offer=') + offer.id;
    }));
    lucide.createIcons();
  }

  function renderMarketPulse() {
    const buy = offers.filter(o => o.side === 'buy');
    const sell = offers.filter(o => o.side === 'sell');
    const avg = (arr) => Math.round(arr.reduce((s, o) => s + o.rate, 0) / arr.length);
    const stats = [
      ['Best buy rate', '₦' + avg(buy).toLocaleString(), 'trending-up'],
      ['Best sell rate', '₦' + avg(sell).toLocaleString(), 'trending-down'],
      ['Live offers', buy.length + sell.length, 'store'],
      ['Avg. completion', '98.1%', 'shield-check']
    ];
    document.getElementById('market-pulse').innerHTML = stats.map(([l, v, i]) =>
      '<div class="card p-4 flex items-center gap-3"><span class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:var(--bg2);border:1px solid var(--border)"><i data-lucide="' + i + '" class="w-4 h-4" style="color:var(--green-accent)"></i></span><div><p class="text-[11px] font-bold tracking-wider" style="color:var(--muted)">' + l.toUpperCase() + '</p><p class="font-display font-bold">' + v + '</p></div></div>').join('');
    lucide.createIcons();
  }

  return { boot };
})();

const BuyPage = (() => {
  let offers = [];
  let selected = null;

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('buy', { title: 'Buy Crypto' });
    FlowPay.updateBadges();
    offers = (await API.getP2POffers('sell')).sort((a, b) => a.rate - b.rate);
    const params = new URLSearchParams(location.search);
    const oid = params.get('offer');
    selected = offers.find(o => o.id === oid) || offers[0];
    renderOfferPicker();
    renderForm();
    wire();
  }

  function wire() {
    document.getElementById('buy-ngn').addEventListener('input', () => updateCalc());
    document.getElementById('buy-usdt').addEventListener('input', () => updateCalc(true));
    document.getElementById('btn-buy').addEventListener('click', () => confirmBuy());
  }

  function renderOfferPicker() {
    const el = document.getElementById('offer-picker');
    el.innerHTML = offers.slice(0, 4).map(o =>
      '<button class="card p-3.5 flex items-center gap-3 text-left transition-all w-full ' + (selected && selected.id === o.id ? 'ring-1' : '') + '" data-pick="' + o.id + '" style="' + (selected && selected.id === o.id ? 'border-color:var(--green-dark);background:rgba(0,200,83,.05)' : '') + '">' +
        UI.avatarHTML(o.avatar || o.name, 38) +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + UI.esc(o.name) + (o.verified ? ' <i data-lucide="badge-check" class="w-3.5 h-3.5 inline" style="color:var(--green-accent)"></i>' : '') + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + o.completion + '% · ' + o.trades.toLocaleString() + ' trades · ' + o.payment + '</p></div>' +
        '<p class="font-display font-bold text-sm">₦' + o.rate.toLocaleString() + '</p></button>').join('');
    el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      selected = offers.find(o => o.id === b.dataset.pick);
      renderOfferPicker(); renderForm(); updateCalc();
    }));
    lucide.createIcons();
  }

  function renderForm() {
    if (!selected) return;
    document.getElementById('buy-rate').textContent = '₦' + selected.rate.toLocaleString();
    document.getElementById('buy-payment').textContent = selected.payment;
    document.getElementById('buy-seller').textContent = selected.name;
    document.getElementById('buy-limits').textContent = UI.fmtNGN(selected.min) + ' – ' + UI.fmtNGN(selected.max);
    document.getElementById('buy-ngn').min = selected.min;
    document.getElementById('buy-ngn').max = selected.max;
    document.getElementById('buy-ngn').value = selected.min;
    updateCalc();
  }

  function updateCalc(fromUsdt) {
    if (!selected) return;
    const ngnInput = document.getElementById('buy-ngn');
    const usdtInput = document.getElementById('buy-usdt');
    let ngn = parseFloat(ngnInput.value) || 0;
    if (fromUsdt) { ngn = (parseFloat(usdtInput.value) || 0) * selected.rate; ngnInput.value = Math.round(ngn); }
    const usdt = ngn / selected.rate;
    usdtInput.value = usdt ? usdt.toFixed(2) : '';
    const tooHigh = usdt > selected.available;
    document.getElementById('buy-avail-warn').style.display = tooHigh ? '' : 'none';
    document.getElementById('btn-buy').disabled = !(ngn >= selected.min && ngn <= selected.max && usdt <= selected.available);
  }

  function confirmBuy() {
    const ngn = parseFloat(document.getElementById('buy-ngn').value) || 0;
    const usdt = ngn / selected.rate;
    const html = UI.modalHeader('Confirm purchase', 'Escrow protects this trade') +
      '<div class="p-6 pt-4">' +
      '<div class="card-elevated p-4 mb-4 flex items-center gap-3">' + UI.avatarHTML(selected.avatar || selected.name, 42) +
        '<div><p class="text-sm font-semibold">' + UI.esc(selected.name) + '</p><p class="text-xs" style="color:var(--muted)">' + selected.completion + '% completion · ' + selected.trades.toLocaleString() + ' trades</p></div>' +
        (selected.verified ? '<i data-lucide="badge-check" class="w-5 h-5 ml-auto" style="color:var(--green-accent)"></i>' : '') + '</div>' +
      row('You pay', UI.fmtNGN(ngn)) + row('Exchange rate', '₦' + selected.rate.toLocaleString() + ' / USDT') +
      row('You receive', UI.fmtCrypto(usdt) + ' USDT') + row('Payment method', selected.payment) +
      row('Fee', UI.fmtNGN(2000)) +
      '<div class="mt-4 p-3.5 rounded-xl text-xs leading-relaxed" style="background:rgba(0,200,83,.06);border:1px solid rgba(0,200,83,.2);color:#4ADE80">' +
        '<div class="flex gap-2"><i data-lucide="lock" class="w-4 h-4 flex-shrink-0 mt-0.5"></i><span>The seller\'s USDT is locked in escrow before you pay. Funds are only released after your payment is confirmed.</span></div></div>' +
      '<button class="btn btn-primary btn-lg btn-block mt-5" id="btn-confirm-buy">Buy ' + UI.fmtCrypto(usdt) + ' USDT</button>' +
      '<button class="btn btn-ghost btn-block mt-2" onclick="UI.closeModal()">Cancel</button></div>';
    const m = UI.modal(html, { width: 460 });
    m.querySelector('#btn-confirm-buy').addEventListener('click', async () => {
      const btn = m.querySelector('#btn-confirm-buy');
      UI.loading(btn, true, 'Creating order & locking escrow…');
      const res = await API.createP2POrder(selected, +usdt.toFixed(2), 'buy');
      UI.loading(btn, false);
      if (!res.ok) { UI.closeModal(); return UI.toast('error', 'Order failed', res.error); }
      UI.closeModal();
      UI.toast('success', 'Order created', 'Escrow locked. Complete payment within 15:00.');
      setTimeout(() => { location.href = 'order.html?id=' + res.order.id; }, 700);
    });
  }

  function row(label, value) {
    return '<div class="flex justify-between items-center py-2.5 text-sm"><span style="color:var(--sub)">' + label + '</span><span class="font-semibold text-right">' + UI.esc(value) + '</span></div>';
  }

  return { boot };
})();

const SellPage = (() => {
  let offers = [];
  let selected = null;
  let banks = [];

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('sell', { title: 'Sell Crypto' });
    FlowPay.updateBadges();
    [offers, banks] = await Promise.all([API.getP2POffers('buy'), API.getBankAccounts()]);
    offers.sort((a, b) => b.rate - a.rate);
    const params = new URLSearchParams(location.search);
    const oid = params.get('offer');
    selected = offers.find(o => o.id === oid) || offers[0];
    if (!banks.length) { UI.toast('warn', 'No bank account', 'Add a bank account to receive NGN.'); }
    renderOfferPicker();
    renderForm();
    wire();
  }

  function wire() {
    document.getElementById('sell-usdt').addEventListener('input', updateCalc);
    document.getElementById('btn-sell').addEventListener('click', confirmSell);
  }

  function renderOfferPicker() {
    const el = document.getElementById('offer-picker');
    el.innerHTML = offers.slice(0, 4).map(o =>
      '<button class="card p-3.5 flex items-center gap-3 text-left transition-all w-full" data-pick="' + o.id + '" style="' + (selected && selected.id === o.id ? 'border-color:var(--green-dark);background:rgba(0,200,83,.05)' : '') + '">' +
        UI.avatarHTML(o.avatar || o.name, 38) +
        '<div class="min-w-0 flex-1"><p class="text-sm font-semibold truncate">' + UI.esc(o.name) + (o.verified ? ' <i data-lucide="badge-check" class="w-3.5 h-3.5 inline" style="color:var(--green-accent)"></i>' : '') + '</p>' +
        '<p class="text-xs" style="color:var(--muted)">' + o.completion + '% · ' + o.trades.toLocaleString() + ' trades · ' + o.payment + '</p></div>' +
        '<p class="font-display font-bold text-sm">₦' + o.rate.toLocaleString() + '</p></button>').join('');
    el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      selected = offers.find(o => o.id === b.dataset.pick);
      renderOfferPicker(); renderForm(); updateCalc();
    }));
    lucide.createIcons();
  }

  function renderForm() {
    if (!selected) return;
    document.getElementById('sell-rate').textContent = '₦' + selected.rate.toLocaleString();
    document.getElementById('sell-payment').textContent = selected.payment;
    document.getElementById('sell-buyer').textContent = selected.name;
    document.getElementById('sell-limits').textContent = UI.fmtNGN(selected.min) + ' – ' + UI.fmtNGN(selected.max);
    const bankSel = document.getElementById('sell-bank');
    bankSel.innerHTML = banks.map(b => '<option value="' + b.id + '">' + UI.esc(b.name) + ' ****' + b.accountNumber.slice(-4) + (b.default ? ' (Default)' : '') + '</option>').join('') || '<option value="">No bank linked</option>';
    API.getWalletBalance().then(w => {
      document.getElementById('sell-balance').textContent = UI.fmtCrypto(w.assets.USDT.balance) + ' USDT';
      document.getElementById('sell-usdt').max = Math.min(w.assets.USDT.balance, selected.available);
      updateCalc();
    });
  }

  function updateCalc() {
    if (!selected) return;
    const usdt = parseFloat(document.getElementById('sell-usdt').value) || 0;
    const subtotal = Math.round(usdt * selected.rate);
    const fee = usdt > 0 ? 2000 : 0;
    document.getElementById('sell-ngn').textContent = usdt ? UI.fmtNGN(subtotal) : '—';
    document.getElementById('sell-fee').textContent = usdt ? UI.fmtNGN(fee) : '—';
    document.getElementById('sell-receive').textContent = usdt ? UI.fmtNGN(subtotal - fee) : '—';
    const max = Math.min(API ? 1e9 : 1e9, selected.available);
    const w = document.getElementById('sell-usdt').max ? +document.getElementById('sell-usdt').max : 0;
    document.getElementById('btn-sell').disabled = !(usdt >= selected.min / selected.rate && usdt <= max && usdt <= w);
  }

  function confirmSell() {
    const usdt = parseFloat(document.getElementById('sell-usdt').value) || 0;
    const subtotal = Math.round(usdt * selected.rate);
    const bank = banks.find(b => b.id === document.getElementById('sell-bank').value) || banks[0];
    const html = UI.modalHeader('Confirm sale', 'Your USDT goes into escrow') +
      '<div class="p-6 pt-4">' +
      '<div class="card-elevated p-4 mb-4 flex items-center gap-3">' + UI.avatarHTML(selected.avatar || selected.name, 42) +
        '<div><p class="text-sm font-semibold">' + UI.esc(selected.name) + '</p><p class="text-xs" style="color:var(--muted)">' + selected.completion + '% completion · ' + selected.trades.toLocaleString() + ' trades</p></div></div>' +
      row('You sell', UI.fmtCrypto(usdt) + ' USDT') + row('Exchange rate', '₦' + selected.rate.toLocaleString() + ' / USDT') +
      row('Subtotal', UI.fmtNGN(subtotal)) + row('Fee', UI.fmtNGN(2000)) +
      row('Payout method', bank ? bank.name + ' ****' + bank.accountNumber.slice(-4) : 'No bank') +
      '<div class="flex justify-between items-center py-3 mt-1" style="border-top:1px solid var(--border)"><span class="text-sm font-semibold">You receive</span><span class="font-display font-bold text-xl text-gradient">' + UI.fmtNGN(subtotal - 2000) + '</span></div>' +
      '<button class="btn btn-primary btn-lg btn-block mt-5" id="btn-confirm-sell">Sell ' + UI.fmtCrypto(usdt) + ' USDT</button>' +
      '<button class="btn btn-ghost btn-block mt-2" onclick="UI.closeModal()">Cancel</button></div>';
    const m = UI.modal(html, { width: 460 });
    m.querySelector('#btn-confirm-sell').addEventListener('click', async () => {
      const btn = m.querySelector('#btn-confirm-sell');
      UI.loading(btn, true, 'Locking USDT in escrow…');
      const res = await API.createP2POrder(selected, +usdt.toFixed(2), 'sell');
      UI.loading(btn, false);
      if (!res.ok) { UI.closeModal(); return UI.toast('error', 'Order failed', res.error); }
      UI.closeModal();
      UI.toast('success', 'USDT locked', 'Awaiting buyer payment. You\'ll be notified.');
      setTimeout(() => { location.href = 'order.html?id=' + res.order.id; }, 700);
    });
  }

  function row(label, value) {
    return '<div class="flex justify-between items-center py-2.5 text-sm"><span style="color:var(--sub)">' + label + '</span><span class="font-semibold text-right">' + UI.esc(value) + '</span></div>';
  }

  return { boot };
})();

const OrderPage = (() => {
  let order = null;
  let timerInt = null;

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('order', { title: 'P2P Order' });
    FlowPay.updateBadges();
    const id = new URLSearchParams(location.search).get('id');
    order = await API.getOrder(id);
    if (!order) {
      document.getElementById('order-root').innerHTML = '<div class="card p-12 text-center"><i data-lucide="search-x" class="w-10 h-10 mx-auto mb-3" style="color:var(--muted)"></i><p class="font-semibold">Order not found</p><a href="p2p.html" class="btn btn-primary btn-md mt-4">Back to marketplace</a></div>';
      return;
    }
    render();
    timerInt = UI.setCountdown(document.getElementById('order-timer'), order.expiresAt);
  }

  function render() {
    const o = order;
    const isBuy = o.type === 'buy';
    document.getElementById('order-root').innerHTML =
      '<div class="grid lg:grid-cols-3 gap-6">' +
        '<div class="lg:col-span-2 space-y-6">' +
          statusCard(o) + timelineCard(o) + counterpartyCard(o) +
        '</div>' +
        '<div class="space-y-6">' + summaryCard(o) + actionsCard(o) + '</div>' +
      '</div>';
    lucide.createIcons();
    wireActions();
    if (o.status === 'completed' || o.status === 'expired' || o.status === 'disputed') {
      clearInterval(timerInt);
    } else {
      clearInterval(timerInt);
      timerInt = UI.setCountdown(document.getElementById('order-timer'), o.expiresAt);
    }
  }

  function statusCard(o) {
    const isBuy = o.type === 'buy';
    const headline = {
      payment_pending: isBuy ? 'Pay the seller now' : 'Waiting for buyer payment',
      payment_sent: isBuy ? 'Waiting for seller confirmation' : 'Buyer says payment sent',
      payment_confirmed: 'Payment confirmed — releasing crypto',
      crypto_locked: isBuy ? 'Crypto locked in escrow' : 'Your USDT is locked in escrow',
      crypto_released: 'Crypto released',
      completed: 'Order completed',
      expired: 'Order expired',
      disputed: 'Order in dispute'
    }[o.status] || o.status;
    const sub = {
      payment_pending: isBuy ? 'Send ' + UI.fmtNGN(o.fiatAmount) + ' to ' + UI.esc(o.counterparty.name) + ' via ' + o.paymentMethod + ' within the countdown.' : 'The buyer has ' + (Math.ceil((o.expiresAt - Date.now()) / 60000)) + ' minutes to send payment.',
      payment_sent: isBuy ? 'The seller will confirm your bank transfer shortly.' : 'Verify the payment in your bank, then confirm to release crypto.',
      payment_confirmed: isBuy ? 'The seller confirmed your payment. USDT is being released to your wallet.' : 'Release the escrowed USDT to complete the trade.',
      crypto_locked: isBuy ? 'The seller locked ' + o.amount + ' USDT in escrow. Complete payment to receive it.' : 'Your USDT is safe in escrow until the buyer pays.',
      crypto_released: o.amount + ' USDT has been released.',
      completed: 'Trade finished successfully. Rate your counterparty below.',
      expired: 'This order timed out. Funds were returned.',
      disputed: 'FlowPay support is reviewing this trade.'
    }[o.status] || '';
    return '<div class="card p-6">' +
      '<div class="flex flex-wrap items-center gap-3 mb-4"><h2 class="font-display font-bold text-lg mr-auto">' + headline + '</h2>' + UI.statusPill(o.status) + '</div>' +
      '<p class="text-sm leading-relaxed" style="color:var(--sub)">' + sub + '</p>' +
      (['payment_pending', 'payment_sent', 'crypto_locked', 'payment_confirmed', 'crypto_released'].includes(o.status) ?
        '<div class="flex items-center justify-between mt-5 p-4 rounded-2xl" style="background:var(--bg2);border:1px solid var(--border)">' +
          '<span class="text-xs font-semibold" style="color:var(--sub)">' + (o.status === 'payment_sent' || o.status === 'payment_confirmed' ? 'TIME REMAINING' : 'COMPLETE WITHIN') + '</span>' +
          '<span id="order-timer" class="font-display font-bold text-2xl tabular-nums" style="color:var(--green-accent)">--:--</span></div>' : '') +
      (o.status === 'completed' ? rateCard(o) : '') +
    '</div>';
  }

  function rateCard(o) {
    return '<div class="mt-5 p-4 rounded-2xl" style="background:var(--bg2);border:1px solid var(--border)">' +
      '<p class="text-xs font-semibold mb-3" style="color:var(--sub)">RATE ' + UI.esc(o.counterparty.name).toUpperCase() + '</p>' +
      '<div class="flex gap-2">' + [1, 2, 3, 4, 5].map(n => '<button class="rate-star flex-1 py-2 rounded-xl text-lg transition-all" data-star="' + n + '" style="background:var(--card);border:1px solid var(--border)">★</button>').join('') + '</div></div>';
  }

  function timelineCard(o) {
    const steps = [
      ['created', 'Order created'], ['crypto_locked', 'Crypto locked in escrow'], ['payment_pending', 'Payment pending'],
      ['payment_sent', 'Payment sent'], ['payment_confirmed', 'Payment confirmed'], ['crypto_released', 'Crypto released'], ['completed', 'Completed']
    ];
    return '<div class="card p-6"><h3 class="font-display font-bold mb-5">Order timeline</h3><div class="timeline">' +
      steps.map(([key, label]) => {
        const done = o.timeline.includes(key);
        const isCurrent = !done && o.timeline.some((t, i) => steps.findIndex(s => s[0] === t) === i && steps.findIndex(s => s[0] === key) === steps.findIndex(s => s[0] === t) + 1);
        const activeIdx = steps.findIndex(s => s[0] === o.timeline[o.timeline.length - 1]);
        const thisIdx = steps.findIndex(s => s[0] === key);
        const current = thisIdx === activeIdx && !['completed', 'expired', 'disputed'].includes(o.status);
        return '<div class="tl-step ' + (done ? 'done' : '') + ' ' + (current ? 'current' : '') + '">' +
          '<span class="tl-dot">' + (done ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : '<span class="w-2 h-2 rounded-full" style="background:#24382C"></span>') + '</span>' +
          '<p class="text-sm font-semibold ' + (done || current ? '' : 'opacity-40') + '">' + label + '</p>' +
          (done ? '<p class="text-xs mt-0.5" style="color:var(--muted)">' + UI.timeAgo(o.createdAt) + '</p>' : '') +
        '</div>';
      }).join('') + '</div></div>';
  }

  function counterpartyCard(o) {
    const c = o.counterparty;
    return '<div class="card p-6"><h3 class="font-display font-bold mb-4">' + (o.role === 'buyer' ? 'Seller' : 'Buyer') + ' information</h3>' +
      '<div class="flex items-center gap-4">' + UI.avatarHTML(c.name, 52) +
        '<div class="min-w-0 flex-1"><div class="flex items-center gap-1.5"><p class="font-semibold">' + UI.esc(c.name) + '</p>' +
        (c.verified ? '<i data-lucide="badge-check" class="w-4 h-4" style="color:var(--green-accent)"></i>' : '') + '</div>' +
        '<p class="text-xs mt-0.5" style="color:var(--muted)">' + c.trades.toLocaleString() + ' trades · ' + c.completion + '% completion</p></div>' +
        '<button class="btn btn-dark btn-sm" onclick="UI.toast(\'info\',\'Chat coming soon\',\'In-app chat will be available at launch.\')"><i data-lucide="message-circle"></i>Chat</button></div>' +
      '<div class="ring-stat mt-5"><i style="width:' + c.completion + '%"></i></div>' +
      '<p class="text-[11px] mt-1.5" style="color:var(--muted)">' + c.completion + '% of trades completed without dispute</p></div>';
  }

  function summaryCard(o) {
    return '<div class="card p-6"><h3 class="font-display font-bold mb-4">Order summary</h3>' +
      '<p class="text-[10px] font-bold tracking-widest mb-3" style="color:var(--muted)">' + o.id + '</p>' +
      row('Type', (o.type === 'buy' ? 'Buy' : 'Sell') + ' USDT') +
      row('Amount', UI.fmtCrypto(o.amount) + ' USDT') +
      row('Rate', '₦' + o.rate.toLocaleString() + ' / USDT') +
      row('Total', UI.fmtNGN(o.fiatAmount)) +
      row('Fee', UI.fmtNGN(o.fee)) +
      row('Payment', o.paymentMethod) +
      (o.role === 'seller' ? row('Payout to', o.bankRef) : row('Pay via', o.paymentMethod)) +
      row('Created', UI.fmtDateTime(o.createdAt)) +
    '</div>';
  }

  function actionsCard(o) {
    let actions = '';
    const isBuy = o.type === 'buy';
    if (o.status === 'payment_pending') {
      actions = isBuy
        ? '<button class="btn btn-primary btn-lg btn-block" data-action="advance"><i data-lucide="send"></i>I have sent payment</button>' +
          '<p class="text-[11px] text-center mt-2" style="color:var(--muted)">Only tap after transferring to the seller\'s bank.</p>'
        : '<p class="text-sm text-center py-2" style="color:var(--sub)">Waiting for the buyer to pay ' + UI.fmtNGN(o.fiatAmount) + ' via ' + o.paymentMethod + '.</p>' +
          demoBtn('Simulate buyer payment');
    } else if (o.status === 'payment_sent') {
      actions = isBuy
        ? '<p class="text-sm text-center py-2" style="color:var(--sub)">Payment sent. The seller confirms receipt on their end.</p>' + demoBtn('Simulate seller confirmation')
        : '<button class="btn btn-primary btn-lg btn-block" data-action="advance"><i data-lucide="check-circle-2"></i>Confirm payment received</button>';
    } else if (o.status === 'payment_confirmed') {
      actions = '<button class="btn btn-primary btn-lg btn-block" data-action="advance"><i data-lucide="unlock"></i>Release crypto</button>' +
        (isBuy ? demoBtn('Simulate release') : '');
    } else if (o.status === 'crypto_released') {
      actions = '<button class="btn btn-primary btn-lg btn-block" data-action="advance"><i data-lucide="check"></i>Complete order</button>';
    } else if (o.status === 'crypto_locked') {
      actions = '<p class="text-sm text-center py-2" style="color:var(--sub)">Your USDT is locked in escrow. The buyer is paying now.</p>' + demoBtn('Simulate buyer payment');
    } else if (o.status === 'completed') {
      actions = '<button class="btn btn-dark btn-lg btn-block" onclick="location.href=\'p2p.html\'"><i data-lucide="store"></i>Back to marketplace</button>';
    } else if (o.status === 'expired') {
      actions = '<button class="btn btn-dark btn-lg btn-block" onclick="location.href=\'p2p.html\'"><i data-lucide="refresh-cw"></i>Start a new trade</button>';
    } else if (o.status === 'disputed') {
      actions = '<div class="p-4 rounded-2xl text-center text-sm" style="background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.25);color:#FCA5A5">This order is under review by FlowPay support. Both parties are frozen until resolution.</div>';
    }
    if (['payment_pending', 'payment_sent', 'payment_confirmed', 'crypto_locked', 'crypto_released'].includes(o.status)) {
      actions += '<button class="btn btn-outline btn-md btn-block mt-2" data-action="dispute"><i data-lucide="flag"></i>Open dispute</button>';
    }
    actions += '<button class="btn btn-ghost btn-md btn-block mt-1" onclick="FlowPay.render(\'order\')" style="display:none"></button><a class="btn btn-ghost btn-md btn-block" href="transactions.html">View transaction</a>';
    return '<div class="card p-6">' + actions + '</div>';
  }

  function demoBtn(label) {
    return '<button class="btn btn-dark btn-md btn-block mt-2" data-action="advance" title="Demo only"><i data-lucide="flask-conical"></i>' + label + ' <span class="pill pill-muted" style="padding:.05rem .4rem">DEMO</span></button>';
  }

  function row(label, value) {
    return '<div class="flex justify-between items-center py-2.5 text-sm"><span style="color:var(--sub)">' + label + '</span><span class="font-semibold text-right">' + UI.esc(value) + '</span></div>';
  }

  function wireActions() {
    document.querySelectorAll('[data-action="advance"]').forEach(b => b.addEventListener('click', async () => {
      UI.loading(b, true, 'Processing…');
      const res = await API.advanceOrder(order.id);
      UI.loading(b, false);
      if (!res.ok) return UI.toast('error', 'Action failed', res.error);
      order = res.order;
      UI.toast('success', 'Order updated', 'Status: ' + order.status.replace('_', ' '));
      render();
    }));
    document.querySelectorAll('[data-action="dispute"]').forEach(b => b.addEventListener('click', () => {
      const html = UI.modalHeader('Open dispute', 'Order ' + order.id) +
        '<div class="p-6 pt-4"><p class="text-sm mb-4" style="color:var(--sub)">Describe the issue. The trade is frozen while our team reviews it — never release crypto outside the app.</p>' +
        '<textarea class="input" id="dispute-reason" rows="4" placeholder="e.g. I sent payment but the seller has not confirmed…"></textarea>' +
        '<p class="field-error" id="err-reason">Please describe the issue.</p>' +
        '<button class="btn btn-danger btn-lg btn-block mt-4" id="btn-dispute"><i data-lucide="flag"></i>Open dispute</button>' +
        '<button class="btn btn-ghost btn-block mt-2" onclick="UI.closeModal()">Cancel</button></div>';
      const m = UI.modal(html, { width: 460 });
      m.querySelector('#btn-dispute').addEventListener('click', async () => {
        const reason = m.querySelector('#dispute-reason').value.trim();
        if (reason.length < 10) { m.querySelector('#err-reason').classList.add('show'); return; }
        const btn = m.querySelector('#btn-dispute');
        UI.loading(btn, true, 'Opening dispute…');
        const res = await API.openDispute(order.id, reason);
        UI.loading(btn, false);
        if (!res.ok) return UI.toast('error', 'Failed', res.error);
        UI.closeModal();
        order = await API.getOrder(order.id);
        UI.toast('success', 'Dispute opened', 'Support will respond within 24 hours.');
        render();
      });
    }));
    document.querySelectorAll('.rate-star').forEach(s => s.addEventListener('click', () => {
      document.querySelectorAll('.rate-star').forEach(x => { x.style.color = 'var(--muted)'; x.style.borderColor = 'var(--border)'; });
      const n = +s.dataset.star;
      document.querySelectorAll('.rate-star').forEach(x => { if (+x.dataset.star <= n) { x.style.color = 'var(--green-accent)'; x.style.borderColor = 'var(--green-dark)'; } });
      UI.toast('success', 'Thanks for rating', 'Your feedback helps keep the marketplace safe.');
    }));
  }

  return { boot };
})();
