const SendPage = (() => {
  let networks = [], pending = null, storageKey = '', busy = false;
  const el = id => document.getElementById(id);
  function message(text) { el('send-status').textContent = text; }
  function save() { sessionStorage.setItem(storageKey, JSON.stringify(pending)); }
  function buttons() {
    el('btn-review').disabled = busy || !networks.length || !!pending;
    el('btn-confirm-send').disabled = busy || !pending || !['prepared', 'signing', 'signed', 'broadcast'].includes(pending.status)
      || (pending.needsReview === true && pending.reviewReason !== 'signing_incomplete');
    el('btn-send-status').disabled = busy || !pending;
    el('btn-new-transfer').disabled = busy || !pending || !(['completed', 'failed', 'expired'].includes(pending.status) || (pending.status === 'prepared' && pending.expiresAt <= Date.now()));
    for (const id of ['send-network', 'send-address', 'send-amount']) el(id).disabled = busy || !!pending;
  }
  function show(record) {
    pending = { ...pending, ...record };
    save();
    const network = networks.find(n => n.id === pending.network);
    el('send-review').textContent = pending.amount + ' ' + (pending.symbol || '') + ' to ' + pending.to +
      ' on ' + (network ? network.name : pending.network) + (pending.fee ? '. Maximum gas fee: ' + pending.fee + ' ' + pending.symbol + '. Maximum total: ' + pending.total + ' ' + pending.symbol + '.' : '');
    message('Transfer ' + pending.id + ': ' + pending.status + (pending.hash ? ' · ' + pending.hash : '') +
      (pending.needsReview ? ' · This transfer needs review. Keep this request ID and do not start another transfer.' : ''));
    const link = el('send-explorer');
    if (pending.hash && network) { link.href = network.explorer + '/tx/' + pending.hash; link.hidden = false; }
    else { link.removeAttribute('href'); link.hidden = true; }
    buttons();
    const poll = () => {
      if (!busy && !document.hidden && pending && ['signed', 'broadcast', 'signing'].includes(pending.status) && !pending.needsReview) {
        run(async () => show((await API.getWithdrawal(pending.id, pending.network)).withdrawal));
      }
    };
    const timer = window.setInterval(poll, 20000);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('pagehide', () => window.clearInterval(timer), { once: true });
  }
  async function run(action) {
    if (busy) return;
    busy = true; buttons();
    try { await action(); }
    catch (error) { message(error.message || 'Request unavailable. Keep the request ID and check transfer status before retrying.'); }
    finally { busy = false; buttons(); }
  }
  async function prepare() {
    const network = el('send-network').value;
    const to = el('send-address').value.trim();
    const amount = el('send-amount').value.trim();
    if (!network || !/^0x[0-9a-fA-F]{40}$/.test(to) || !/^(0|[1-9]\d*)(\.\d{1,18})?$/.test(amount)) throw Error('Select a network and enter a valid address and decimal amount.');
    pending = { id: crypto.randomUUID(), network, to, amount, status: 'requesting' };
    // Persist before the request so a network timeout cannot lose its identity.
    save();
    try { show((await API.prepareWithdrawal(pending)).withdrawal); }
    catch (error) {
      if ([400, 503].includes(error.httpStatus)) { pending = null; sessionStorage.removeItem(storageKey); }
      else show(pending);
      throw error;
    }
  }
  async function status() {
    if (!pending) return;
    if (pending.status === 'requesting') {
      // The same immutable details and UUID safely recover an uncertain prepare.
      show((await API.prepareWithdrawal(pending)).withdrawal);
    } else show((await API.getWithdrawal(pending.id, pending.network)).withdrawal);
  }
  async function boot() {
    if (window.FlowPayPrivy?.enabled) return window.EmbeddedPages.send();
    if (!(await API.pageBoot())) return;
    FlowPay.render('send');
    storageKey = 'flowpay_withdrawal_v2_' + API.currentUser().id;
    el('btn-review').addEventListener('click', () => run(prepare));
    el('btn-send-status').addEventListener('click', () => run(status));
    el('btn-confirm-send').addEventListener('click', () => run(async () => {
      show((await API.confirmWithdrawal(pending.id, pending.network)).withdrawal);
    }));
    el('btn-new-transfer').addEventListener('click', () => {
      pending = null; sessionStorage.removeItem(storageKey);
      el('send-review').textContent = ''; el('send-explorer').hidden = true;
      message('Choose transfer details.'); buttons();
    });
    const result = await API.getWalletNetworks();
    networks = (result.networks || []).filter(n => n.canSend);
    el('send-network').innerHTML = '<option value="">Select a network</option>' + networks.map(n =>
      '<option value="' + UI.esc(n.id) + '">' + UI.esc(n.symbol + ' · ' + n.name + (n.testnet ? ' (testnet)' : '')) + '</option>').join('');
    message(networks.length ? 'Select a network. Only testnet sending is available in this release.' : 'Sending is unavailable. Wallet credentials and an enabled transfer network are required.');
    try { pending = JSON.parse(sessionStorage.getItem(storageKey)); } catch { pending = null; }
    if (pending && pending.id) {
      el('send-network').value = pending.network;
      el('send-address').value = pending.to;
      el('send-amount').value = pending.amount;
      show(pending);
      await run(status);
    }
    buttons();
  }
  return { boot };
})();
