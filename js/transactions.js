const TxPage = (() => {
  let all = [];
  let filter = 'all';
  let query = '';
  let refreshing = false, refreshTimer = null;
  let discovering = false, discoveryTimer = null;
  function status(message) { const node = document.getElementById('tx-sync-status'); if (node) node.textContent = message; }
  async function discover() {
    const bridge = window.FlowPayPrivy;
    if (!bridge?.enabled || !bridge.deposits || discovering || document.hidden) return;
    discovering = true; status('Checking supported blockchains for incoming transfers…');
    const queue = bridge.networks().filter(n => !n.testnet).sort((a, b) => (a.id === 'core' ? -1 : b.id === 'core' ? 1 : 0));
    let failed = 0;
    try {
      await Promise.allSettled(Array.from({ length: 2 }, async () => {
        while (queue.length) {
          const n = queue.shift();
          try { await bridge.deposits(n.id); await refresh(); }
          catch { failed++; }
        }
      }));
      status(failed ? 'Some networks could not be checked. Showing saved activity; retry or verify a transaction hash below.' : 'Recent activity checked on-chain. Older deposits can be verified by transaction hash below.');
    } finally { discovering = false; }
  }

  async function refresh() {
    if (refreshing || document.hidden) return;
    refreshing = true;
    try { all = await API.getTransactions(); render(); }
    catch { status('History could not be refreshed. Showing the last successful list.'); }
    finally { refreshing = false; }
  }

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('transactions');
    FlowPay.updateBadges();
    try { all = await API.getTransactions(); } catch { status('History could not be loaded. Try Refresh activity.'); }
    wire();
    render();
    const button = document.getElementById('btn-refresh-activity');
    if (button) button.addEventListener('click', async () => { button.disabled = true; try { await refresh(); await discover(); } finally { button.disabled = false; } });
    const bridge = window.FlowPayPrivy;
    const selector = document.getElementById('tx-deposit-network');
    if (bridge?.enabled && selector) {
      selector.innerHTML = bridge.networks().filter(n => !n.testnet).map(n => '<option value="' + UI.esc(n.id) + '">' + UI.esc(n.symbol + ' · ' + n.name) + '</option>').join('');
      if (bridge.networks().some(n => n.id === 'core')) selector.value = 'core';
      document.getElementById('tx-verify-deposit').addEventListener('click', async event => {
        const button = event.currentTarget; button.disabled = true;
        status('Verifying the deposit on the selected network…');
        try {
          const hash = document.getElementById('tx-deposit-hash').value.trim();
          if (!hash) throw Error('Paste the deposit transaction hash first.');
          const records = await bridge.deposits(selector.value, hash);
          filter = 'all'; query = ''; document.getElementById('tx-search').value = '';
          document.querySelectorAll('[data-tx-filter]').forEach(node => node.classList.toggle('active', node.dataset.txFilter === 'all'));
          await refresh(); UI.transactionReceipt(records[0]); status('Deposit verified and added to activity.');
        } catch (error) { status(error.message || 'Deposit could not be verified.'); }
        finally { button.disabled = false; }
      });
      discover(); discoveryTimer = setInterval(discover, 60000);
    }
    refreshTimer = setInterval(refresh, 20000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pagehide', () => { clearInterval(refreshTimer); clearInterval(discoveryTimer); }, { once: true });
  }

  function wire() {
    document.querySelectorAll('[data-tx-filter]').forEach(t => t.addEventListener('click', () => {
      filter = t.dataset.txFilter;
      document.querySelectorAll('[data-tx-filter]').forEach(x => x.classList.toggle('active', x === t));
      render();
    }));
    document.getElementById('tx-search').addEventListener('input', UI.debounce(e => { query = e.target.value.trim().toLowerCase(); render(); }, 200));
    FlowPay.searchHook(null, q => { query = q; render(); });
  }

  const FILTERS = {
    all: () => true,
    sent: t => t.type === 'send' || t.type === 'withdrawal',
    received: t => t.type === 'receive' || t.type === 'deposit',
    p2p: t => t.type === 'p2p_buy' || t.type === 'p2p_sell',
    cashout: t => t.type === 'cashout',
    deposit: t => t.type === 'receive' || t.type === 'deposit',
    withdrawal: t => t.type === 'send' || t.type === 'withdrawal'
  };

  function render() {
    const list = all.filter(t => (FILTERS[filter] || FILTERS.all)(t)).filter(t =>
      !query || (t.desc + t.detail + t.id + (t.fiat || '')).toLowerCase().includes(query));
    const el = document.getElementById('tx-list');
    if (!list.length) {
      el.innerHTML = '<div class="card p-6 sm:p-10 text-center"><i data-lucide="inbox" class="w-11 h-11 mx-auto mb-3" style="color:var(--muted)"></i><p class="font-semibold">' + (all.length ? 'No matching transactions' : 'No recorded transfers yet') + '</p><p class="text-sm mt-1" style="color:var(--muted)">' + (all.length ? 'Try All or clear your search.' : 'Checking recent deposits. For an older transfer, paste its transaction hash below. Your on-chain balance is independent of this activity list.') + '</p></div>';
      lucide.createIcons();
      return;
    }
    el.innerHTML = '<div class="card overflow-hidden"><table class="tbl hidden md:table"><thead><tr><th>Transaction</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
      list.map(rowHTML).join('') + '</tbody></table>' +
      '<div class="md:hidden divide-y" style="border-color:var(--border)">' + list.map(rowMobile).join('') + '</div></div>';
    el.querySelectorAll('[data-tx-id]').forEach(r => r.addEventListener('click', () => openDetail(r.dataset.txId)));
    lucide.createIcons();
  }

  function rowHTML(t) {
    return '<tr class="cursor-pointer" data-tx-id="' + UI.esc(t.id) + '"><td><div class="flex items-center gap-3">' + UI.txIcon(t.type) +
      '<div class="min-w-0"><p class="font-semibold text-sm truncate max-w-[240px]">' + UI.esc(t.desc) + '</p><p class="text-xs truncate" style="color:var(--muted)">' + UI.esc(t.detail || '') + '</p></div></div></td>' +
      '<td class="whitespace-nowrap" style="color:var(--sub)">' + UI.timeAgo(t.date) + '</td>' +
      '<td class="text-right"><p class="font-bold ' + (t.amount > 0 ? 'text-green-400' : '') + '">' + UI.esc(UI.txAmount(t)) + '</p><p class="text-xs" style="color:var(--muted)">' + UI.esc(t.asset === 'NGN' ? '' : t.fiat) + '</p></td>' +
      '<td>' + UI.statusPill(t.status) + '</td></tr>';
  }

  function rowMobile(t) {
    return '<div class="p-4 flex items-center gap-3 cursor-pointer tx-mobile-row" data-tx-id="' + UI.esc(t.id) + '">' + UI.txIcon(t.type) +
      '<div class="min-w-0 flex-1"><p class="font-semibold text-sm truncate">' + UI.esc(t.desc) + '</p><p class="text-xs" style="color:var(--muted)">' + UI.timeAgo(t.date) + '</p></div>' +
      '<div class="text-right tx-mobile-amount"><p class="font-bold text-sm ' + (t.type === 'receive' || t.amount > 0 ? 'text-green-400' : '') + '">' + UI.esc(UI.txAmount(t)) + '</p>' + UI.statusPill(t.status) + '</div></div>';
  }

  async function openDetail(id) {
    const t = await API.getTransaction(id);
    if (!t) return;
    if (t.type === 'receive' && window.FlowPayPrivy?.enabled) { UI.transactionReceipt(t); return; }
    const explorer = UI.txExplorerUrl(t);
    const html = UI.modalHeader('Transaction details', t.id) +
      '<div class="p-6 pt-4">' +
      '<div class="text-center mb-5"><span class="inline-flex w-16 h-16 rounded-2xl items-center justify-center mb-3" style="background:var(--bg2);border:1px solid var(--border)">' + UI.txIcon(t.type) + '</span>' +
      '<p class="font-display font-bold text-2xl ' + (t.amount > 0 ? 'text-green-400' : '') + '">' + UI.esc(UI.txAmount(t)) + '</p>' +
      '<p class="text-sm" style="color:var(--sub)">' + UI.esc(t.desc) + '</p></div>' +
      row('Status', UI.statusPill(t.status), true) +
      ((t.network || t.chain) ? row('Network', t.network || t.chain) : '') +
      row('Type', t.type.replace('_', ' ').toUpperCase()) +
      (t.detail ? row('Details', t.detail) : '') +
      row('Date', UI.fmtDateTime(t.date)) +
      (t.fiat && t.asset !== 'NGN' ? row('NGN value', t.fiat) : '') +
      (t.ref ? row('Reference', t.ref) : '') +
      (t.hash ? '<div class="mt-3 p-3.5 rounded-xl" style="background:var(--bg2);border:1px solid var(--border)"><p class="text-[10px] font-bold tracking-widest mb-1.5" style="color:var(--muted)">TRANSACTION HASH</p><p class="font-mono text-xs break-all" style="color:var(--sub)">' + UI.esc(t.hash) + '</p></div>' : '') +
      (explorer ? '<a class="btn btn-dark btn-md btn-block mt-4" href="' + UI.esc(explorer) + '" target="_blank" rel="noopener"><i data-lucide="external-link"></i>View on Explorer</a>' : '') +
    '</div>';
    UI.modal(html, { width: 460 });
  }

  function row(label, value, trustedHTML = false) {
    return '<div class="flex justify-between items-center gap-4 py-2.5 text-sm" style="border-bottom:1px solid rgba(27,42,34,.6)"><span style="color:var(--sub)">' + label + '</span><span class="font-semibold text-right">' + (trustedHTML ? value : UI.esc(value)) + '</span></div>';
  }

  return { boot };
})();

const NotifPage = (() => {
  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('notifications');
    await FlowPay.updateBadges();
    const list = await API.getNotifications();
    render(list);
    document.getElementById('btn-mark-all').addEventListener('click', async () => {
      await API.markAllNotificationsRead();
      FlowPay.updateBadges();
      UI.toast('success', 'All notifications marked as read');
      render(await API.getNotifications());
    });
  }

  function render(list) {
    const el = document.getElementById('notif-list');
    if (!list.length) {
      el.innerHTML = '<div class="card p-14 text-center"><i data-lucide="bell-off" class="w-11 h-11 mx-auto mb-3" style="color:var(--muted)"></i><p class="font-semibold">No notifications</p><p class="text-sm mt-1" style="color:var(--muted)">Payment, order and security updates will appear here.</p></div>';
      return;
    }
    let lastDay = '';
    el.innerHTML = list.map(n => {
      const day = UI.fmtDate(n.date);
      const header = day !== lastDay ? '<p class="text-[11px] font-bold tracking-widest px-1 pt-5 pb-2.5" style="color:var(--muted)">' + (day === UI.fmtDate(Date.now()) ? 'TODAY' : day.toUpperCase()) + '</p>' : '';
      lastDay = day;
      return header + '<div class="card p-4 flex gap-3.5 mb-2 transition-all hover:border-[#24402F] cursor-pointer ' + (n.read ? 'opacity-70' : '') + '" data-ntf="' + n.id + '">' +
        UI.ntfIcon(n.type) +
        '<div class="min-w-0 flex-1"><div class="flex items-center gap-2"><p class="text-sm font-semibold">' + UI.esc(n.title) + '</p>' +
        (n.read ? '' : '<span class="w-1.5 h-1.5 rounded-full flex-shrink-0" style="background:var(--green)"></span>') + '</div>' +
        '<p class="text-sm mt-0.5 leading-relaxed" style="color:var(--sub)">' + UI.esc(n.body) + '</p>' +
        '<p class="text-[11px] mt-1.5" style="color:var(--muted)">' + UI.timeAgo(n.date) + '</p></div></div>';
    }).join('');
    el.querySelectorAll('[data-ntf]').forEach(card => card.addEventListener('click', async () => {
      await API.markNotificationRead(card.dataset.ntf);
      FlowPay.updateBadges();
      card.classList.add('opacity-70');
      const dot = card.querySelector('.w-1\\.5');
      if (dot) dot.remove();
    }));
    lucide.createIcons();
  }

  return { boot };
})();

const BanksPage = (() => {
  let banks = [];

  async function boot() {
    if (!(await API.pageBoot())) return;
    FlowPay.render('banks');
    FlowPay.updateBadges();
    banks = await API.getBankAccounts();
    render();
    document.getElementById('btn-add-bank').addEventListener('click', openAdd);
  }

  function render() {
    const el = document.getElementById('bank-list');
    if (!banks.length) {
      el.innerHTML = '<div class="card p-14 text-center"><i data-lucide="building-2" class="w-11 h-11 mx-auto mb-3" style="color:var(--muted)"></i><p class="font-semibold">No bank accounts</p><p class="text-sm mt-1" style="color:var(--muted)">Add a Nigerian bank account to cash out NGN.</p></div>';
      return;
    }
    el.innerHTML = banks.map(b =>
      '<div class="card p-5 flex flex-wrap items-center gap-4 card-hover">' +
        '<span class="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 font-display font-bold text-sm" style="background:linear-gradient(135deg,rgba(0,200,83,.14),rgba(8,127,70,.06));border:1px solid var(--border);color:var(--green-accent)">' + UI.esc(b.name.split(' ').map(x => x[0]).slice(0, 2).join('')) + '</span>' +
        '<div class="min-w-0 flex-1"><div class="flex items-center gap-2 flex-wrap"><p class="font-semibold">' + UI.esc(b.name) + '</p>' +
          (b.default ? '<span class="pill pill-success">Default</span>' : '') +
          (b.verified ? '<span class="pill pill-info"><i data-lucide="badge-check" class="w-3 h-3"></i>Verified</span>' : '<span class="pill pill-warn">Unverified</span>') + '</div>' +
        '<p class="text-sm mt-1 font-mono" style="color:var(--sub)">' + UI.esc(b.accountNumber) + '</p>' +
        '<p class="text-xs mt-0.5" style="color:var(--muted)">' + UI.esc(b.accountName) + '</p></div>' +
        '<div class="flex gap-2">' +
          (!b.default ? '<button class="btn btn-dark btn-sm" data-default="' + b.id + '">Set default</button>' : '') +
          '<button class="btn btn-ghost btn-sm" style="color:#FCA5A5" data-remove="' + b.id + '"><i data-lucide="trash-2" class="w-4 h-4"></i></button>' +
        '</div></div>').join('');
    el.querySelectorAll('[data-default]').forEach(b => b.addEventListener('click', async () => {
      await API.setDefaultBank(b.dataset.default);
      banks = await API.getBankAccounts();
      UI.toast('success', 'Default bank updated');
      render();
    }));
    el.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => {
      const bank = banks.find(x => x.id === b.dataset.remove);
      UI.confirmModal({
        title: 'Remove bank account',
        message: 'Remove ' + UI.esc(bank.name) + ' ****' + bank.accountNumber.slice(-4) + '? You can add it again later.',
        confirmLabel: 'Remove',
        danger: true,
        onConfirm: async () => {
          await API.removeBankAccount(bank.id);
          banks = await API.getBankAccounts();
          UI.toast('success', 'Bank account removed');
          render();
        }
      });
    }));
    lucide.createIcons();
  }

  function openAdd() {
    const build = (dir) => {
      const opts = dir.map(b => '<option value="' + UI.esc(b.code) + '">' + UI.esc(b.name) + '</option>').join('');
      const html = UI.modalHeader('Add bank account', 'We verify ownership with your bank instantly') +
        '<div class="p-6 pt-4">' +
        '<div class="mb-4"><label class="label">Bank</label><select class="select" id="new-bank">' + opts + '</select></div>' +
        '<div class="mb-4"><label class="label">Account number</label><input class="input font-mono" id="new-acct" maxlength="10" inputmode="numeric" placeholder="0123456789"><p class="field-error" id="err-acct">Enter a valid 10-digit account number.</p></div>' +
        '<div class="mb-5"><label class="label">Account name</label><input class="input" id="new-name" placeholder="Filled in automatically after verification" readonly><p class="field-error" id="err-name">Enter the account holder name.</p></div>' +
        '<button class="btn btn-primary btn-lg btn-block" id="btn-verify-bank">Verify with bank</button>' +
        '<div id="verify-result" class="hidden mt-4"></div>' +
        '<button class="btn btn-ghost btn-sm btn-block mt-2" id="btn-manual-toggle">Add manually without verification</button>' +
        '<button class="btn btn-ghost btn-block mt-2" onclick="UI.closeModal()">Cancel</button></div>';
      const m = UI.modal(html, { width: 460 });
      const acct = m.querySelector('#new-acct');
      const nameInput = m.querySelector('#new-name');
      const mainBtn = m.querySelector('#btn-verify-bank');
      const toggleBtn = m.querySelector('#btn-manual-toggle');
      const vr = m.querySelector('#verify-result');
      let manual = false;
      acct.addEventListener('input', () => { acct.value = acct.value.replace(/\D/g, '').slice(0, 10); });
      toggleBtn.addEventListener('click', () => {
        manual = !manual;
        nameInput.readOnly = !manual;
        nameInput.value = '';
        nameInput.placeholder = manual ? 'Account holder name' : 'Filled in automatically after verification';
        mainBtn.textContent = manual ? 'Add account' : 'Verify with bank';
        toggleBtn.textContent = manual ? 'Verify with bank instead' : 'Add manually without verification';
        vr.classList.add('hidden');
      });
      const saveBank = async (bankName, bankCode, number, accountName, verified) => {
        UI.loading(mainBtn, true, 'Saving…');
        let saved = null;
        try { saved = await API.addBankAccount({ bank: bankName, bankCode, accountNumber: number, accountName, verified }); } catch (e) {}
        UI.loading(mainBtn, false);
        if (!saved || !saved.ok) { UI.toast('error', 'Could not add bank account'); return; }
        UI.closeModal();
        UI.toast('success', 'Bank account added', bankName + ' ****' + number.slice(-4));
        if (saved.bank) { banks.push(saved.bank); render(); }
        else { banks = await API.getBankAccounts(); render(); }
      };
      mainBtn.addEventListener('click', async () => {
        const bankSel = m.querySelector('#new-bank');
        const bankCode = bankSel.value;
        const bankName = bankSel.selectedOptions[0].text;
        const number = acct.value;
        if (!/^\d{10}$/.test(number)) { m.querySelector('#err-acct').classList.add('show'); acct.classList.add('input-error'); return; }
        m.querySelector('#err-acct').classList.remove('show'); acct.classList.remove('input-error');
        if (manual) {
          const accountName = nameInput.value.trim();
          if (!accountName) { m.querySelector('#err-name').classList.add('show'); nameInput.classList.add('input-error'); return; }
          m.querySelector('#err-name').classList.remove('show'); nameInput.classList.remove('input-error');
          return saveBank(bankName, bankCode, number, accountName, false);
        }
        UI.loading(mainBtn, true, 'Contacting your bank…');
        let res;
        try { res = await API.verifyBankAccount(bankCode, number); }
        catch (e) { res = { ok: false, error: 'Bank verification is temporarily unavailable. Try adding manually.' }; }
        UI.loading(mainBtn, false);
        vr.classList.remove('hidden');
        if (!res.ok) {
          const sessionError = /secure your session|sign out|network-request-failed|default Firebase app/i.test(res.error || '');
          vr.innerHTML = '<div class="p-4 rounded-2xl mb-4" style="background:rgba(239,68,68,.07);border:1px solid rgba(239,68,68,.3)"><div class="flex items-center gap-2.5"><i data-lucide="alert-circle" class="w-5 h-5" style="color:#EF4444"></i><div class="min-w-0"><p class="text-sm font-semibold">Verification failed</p><p class="text-xs" style="color:var(--sub)">' + UI.esc(res.error || 'Could not verify this account.') + '</p>' + (sessionError ? '<div class="flex gap-2 mt-3"><button class="btn btn-primary btn-sm flex-1" id="btn-manual-now"><i data-lucide="edit-3" class="w-4 h-4"></i>Add manually instead</button><button class="btn btn-dark btn-sm flex-1" id="btn-session-signout"><i data-lucide="log-out" class="w-4 h-4"></i>Sign out & sign in again</button></div>' : '<p class="text-xs mt-1.5" style="color:var(--muted)">If this keeps happening, use “Add manually without verification” below.</p>') + '</div></div></div>';
          lucide.createIcons();
          if (sessionError) {
            const mnBtn = vr.querySelector('#btn-manual-now');
            if (mnBtn) mnBtn.addEventListener('click', () => {
              manual = true;
              nameInput.readOnly = false;
              nameInput.value = '';
              nameInput.placeholder = 'Account holder name';
              mainBtn.textContent = 'Add account';
              toggleBtn.textContent = 'Verify with bank instead';
              vr.classList.add('hidden');
              nameInput.focus();
            });
            const soBtn = vr.querySelector('#btn-session-signout');
            if (soBtn) soBtn.addEventListener('click', async () => {
              try { await API.signOut(); } catch (e) {}
              location.href = 'login.html?redirect=' + encodeURIComponent('banks.html');
            });
          }
          return;
        }
        nameInput.value = res.accountName;
        vr.innerHTML = '<div class="p-4 rounded-2xl mb-4" style="background:rgba(0,200,83,.07);border:1px solid rgba(0,200,83,.25)"><div class="flex items-center gap-2.5"><i data-lucide="badge-check" class="w-5 h-5" style="color:var(--green-accent)"></i><div><p class="text-sm font-semibold">Account verified with ' + UI.esc(bankName) + '</p><p class="text-xs" style="color:var(--sub)">' + UI.esc(res.accountName) + ' · ' + number.slice(0, 3) + '•••••' + number.slice(-2) + '</p></div></div></div>' +
          '<button class="btn btn-primary btn-lg btn-block" id="btn-save-bank">Add account</button>';
        lucide.createIcons();
        vr.querySelector('#btn-save-bank').addEventListener('click', () => saveBank(bankName, bankCode, number, res.accountName, true));
      });
    };
    API.getBankDirectory().then(build).catch(() => build(MOCK.bankDirectory || []));
  }

  return { boot };
})();
