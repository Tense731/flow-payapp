document.addEventListener('DOMContentLoaded', async () => {
  if (!(await API.pageBoot())) return;
  FlowPay.render('security');
  const status = document.getElementById('security-status');
  const button = document.getElementById('manage-mfa');
  let busy = false;
  async function refresh() {
    try {
      const account = await FlowPayPrivy.securityStatus();
      status.textContent = account.mfaMethods.length
        ? 'Enrolled wallet MFA methods: ' + account.mfaMethods.join(', ')
        : 'No wallet MFA method is enrolled.';
      const wallets = document.getElementById('security-wallets');
      wallets.replaceChildren();
      for (const wallet of account.wallets) {
        const row = document.createElement('p');
        row.className = 'text-sm break-all';
        row.textContent = (wallet.chain || 'Wallet') + ': ' + wallet.address;
        wallets.append(row);
      }
      if (!account.wallets.length) wallets.textContent = 'No embedded wallet is linked to this account yet.';
      button.disabled = busy;
    } catch (error) {
      status.textContent = 'Security status unavailable: ' + error.message;
      button.disabled = true;
    }
  }
  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    try { await FlowPayPrivy.manageMfa(); }
    catch (error) { UI.toast('error', 'Wallet MFA setup unavailable', error.message); }
    finally { busy = false; await refresh(); }
  });
  document.getElementById('security-logout').addEventListener('click', () => FlowPay.logout());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  const timer = setInterval(() => { if (!document.hidden && !busy) refresh(); }, 10000);
  window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
  await refresh();
});
