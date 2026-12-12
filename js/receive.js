const ReceivePage = (() => {
  let networks = [], selected = '', address = '', request = 0;
  const el = id => document.getElementById(id);
  function clearAddress(message) {
    address = '';
    el('receive-address').value = '';
    el('receive-qr').replaceChildren();
    el('receive-qr').textContent = message;
    el('btn-copy-address').disabled = true;
    el('btn-share').disabled = true;
    el('btn-explorer').removeAttribute('href');
    el('btn-explorer').setAttribute('aria-disabled', 'true');
    el('deposit-status').textContent = '';
  }
  function tabs() {
    el('coin-tabs').innerHTML = networks.map(n =>
      '<button type="button" class="chip ' + (n.id === selected ? 'chip-active' : '') + '" data-network="' + UI.esc(n.id) + '">' +
      UI.assetLogo(n.symbol, 20) + ' ' + UI.esc(n.symbol + ' · ' + n.name + (n.testnet ? ' · Testnet' : ' · Mainnet')) + '</button>').join('');
    el('coin-tabs').querySelectorAll('[data-network]').forEach(button => button.addEventListener('click', () => select(button.dataset.network)));
  }
  async function select(id) {
    const ticket = ++request;
    selected = id;
    const n = networks.find(item => item.id === id);
    tabs();
    clearAddress('Loading secure address…');
    el('coin-desc').textContent = n.symbol + ' on ' + n.name;
    el('coin-confirm').textContent = 'Finalized network state';
    el('coin-min').textContent = 'No platform minimum';
    el('coin-warning-text').textContent = n.testnet
      ? 'Test network only. Do not send real funds.'
      : 'Only send ' + n.symbol + ' on ' + n.name + (n.contract ? '. Token contract: ' + n.contract + '. You need ' + n.feeSymbol + ' on this network to send it later.' : '. Use this exact blockchain network.') ;
    el('btn-check-deposits').disabled = true;
    if (!n.canReceive) { clearAddress('Receiving is not enabled for this network.'); return; }
    const result = await API.getDepositAddress(id);
    if (ticket !== request) return;
    if (!result.ok || result.network !== id || result.chainId !== n.chainId || !result.address) {
      clearAddress(result.error || 'Secure address unavailable.');
      return;
    }
    address = result.address;
    el('receive-address').value = address;
    el('receive-qr').replaceChildren();
    UI.qrcode(el('receive-qr'), result.qrPayload);
    el('btn-copy-address').disabled = false;
    el('btn-share').disabled = false;
    el('btn-explorer').href = n.explorer + '/address/' + address;
    el('btn-explorer').removeAttribute('aria-disabled');
    el('btn-check-deposits').disabled = false;
    await refresh();
    receipts(id, ticket);
  }
  let receiptBusy = false;
  async function receipts(id = selected, ticket = request) {
    if (!address || receiptBusy || document.hidden) return;
    receiptBusy = true;
    try {
      await window.FlowPayPrivy.deposits(id);
      if (ticket !== request) return;
      const records = (await window.FlowPayPrivy.history()).filter(t => t.type === 'receive' && t.network === id && t.status === 'completed');
      if (ticket !== request) return;
      el('deposit-receipts').innerHTML = records.slice(0, 5).map(t => '<button class="btn btn-dark btn-md btn-block mt-2" data-receipt="' + UI.esc(t.id) + '">' + UI.esc(t.desc) + ' · View receipt</button>').join('') || '<p class="text-sm" style="color:var(--muted)">No recent verified deposits found. For older deposits, enter the transaction hash below.</p>';
      el('deposit-receipts').querySelectorAll('[data-receipt]').forEach(button => button.addEventListener('click', () => UI.transactionReceipt(records.find(t => t.id === button.dataset.receipt))));
    } catch { if (ticket === request) el('deposit-receipts').textContent = 'Recent deposit discovery unavailable. You can verify a transaction hash below.'; }
    finally { receiptBusy = false; }
  }
  async function refresh() {
    if (!address) return;
    const ticket = request, id = selected;
    el('btn-check-deposits').disabled = true;
    el('deposit-status').textContent = 'Reading finalized on-chain balance…';
    const snapshot = await API.getWalletSnapshot(id);
    if (ticket !== request) return;
    el('btn-check-deposits').disabled = false;
    if (!snapshot.ok || snapshot.network !== id || snapshot.address.toLowerCase() !== address.toLowerCase()) {
      el('deposit-status').textContent = snapshot.error || 'Balance unavailable. Retry shortly.';
      return;
    }
    el('deposit-status').textContent = snapshot.formatted + ' ' + snapshot.symbol +
      ' · Finalized block ' + snapshot.blockNumber + ' · ' + (snapshot.testnet ? 'Testnet · ' : '') +
      'On-chain holdings; trading unavailable';
  }
  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('receive');
    clearAddress('Loading supported networks…');
    el('btn-check-deposits').disabled = true;
    el('btn-copy-address').addEventListener('click', () => { if (address) UI.copyText(address, 'Address copied'); });
    el('btn-share').addEventListener('click', async () => {
      if (!address) return;
      const n = networks.find(item => item.id === selected);
      const text = n.symbol + ' on ' + n.name + (n.testnet ? ' (testnet)' : '') + ': ' + address;
      if (navigator.share) { try { await navigator.share({ title: 'FlowPay wallet', text }); } catch {} }
      else UI.copyText(text, 'Wallet details copied');
    });
    el('btn-check-deposits').addEventListener('click', refresh);
    el('btn-verify-deposit').addEventListener('click', async () => {
      const id = selected, ticket = request, button = el('btn-verify-deposit');
      button.disabled = true;
      el('receipt-status').textContent = 'Verifying the transaction on your selected blockchain…';
      try {
        const hash = el('deposit-hash').value.trim();
        if (!hash) throw Error('Paste the deposit transaction hash first.');
        const records = await window.FlowPayPrivy.deposits(id, hash);
        if (ticket !== request) return;
        el('receipt-status').textContent = 'Deposit verified and added to your activity.';
        UI.transactionReceipt(records[0]); await refresh(); receipts();
      } catch (error) { if (ticket === request) el('receipt-status').textContent = error.message; }
      finally { button.disabled = false; }
    });
    const timer = setInterval(() => { if (!document.hidden && address) { refresh(); receipts(); } }, 30000);
    window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
    const result = await API.getWalletNetworks();
    networks = result.networks || [];
    if (!result.ok || !networks.length) {
      el('coin-tabs').textContent = 'Wallet setup required';
      clearAddress('No secure receiving networks are configured.');
      el('coin-warning-text').textContent = result.error || 'Receiving is unavailable until wallet infrastructure is configured.';
      el('coin-confirm').textContent = 'Unavailable';
      el('coin-min').textContent = 'Unavailable';
      return;
    }
    await select(networks[0].id);
  }
  return { boot };
})();
