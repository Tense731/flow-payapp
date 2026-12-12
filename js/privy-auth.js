const Auth = (() => {
  let finishing = false;
  const status = text => { document.getElementById('auth-status').textContent = text; };
  function destination() {
    const raw = new URLSearchParams(location.search).get('redirect');
    if (!raw) return 'dashboard.html';
    try {
      const url = new URL(raw, location.href);
      if (url.origin === location.origin && /\.html$/.test(url.pathname) && !/\/(login|signup)\.html$/.test(url.pathname)) return url.pathname + url.search;
    } catch {}
    return 'dashboard.html';
  }
  async function finish() {
    if (finishing || !window.FlowPayPrivy.authenticated()) return;
    finishing = true;
    const button = document.getElementById('auth-continue');
    button.disabled = true;
    status('Preparing your account…');
    try {
      await API.ready();
      await API.getUser();
      location.href = destination();
    } catch (error) {
      status(error.message || 'Account service unavailable. Please retry.');
      button.textContent = 'Retry account connection';
      button.disabled = false;
    } finally { finishing = false; }
  }
  async function boot() {
    const button = document.getElementById('auth-continue');
    button.addEventListener('click', async () => {
      try {
        if (window.FlowPayPrivy.authenticated()) return await finish();
        status('Enter your email in the secure sign-in window.');
        await window.FlowPayPrivy.login();
      } catch (error) { status(error.message || 'Sign-in unavailable. Please retry.'); }
    });
    document.getElementById('auth-switch').addEventListener('click', async () => {
      try { await API.signOut(); status('You are signed out. Continue with your email.'); button.textContent = 'Continue with email'; }
      catch (error) { status(error.message); }
    });
    window.addEventListener('flowpay:privy', finish);
    try {
      await window.FlowPayPrivy.sdkReady();
      button.disabled = false;
      status('Use the verification code sent to your email. No password or external wallet is required.');
      await finish();
    } catch (error) { status(error.message); }
  }
  return { boot };
})();
