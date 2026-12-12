// Public SDK bridge. No secret keys, seed phrases or signed transactions are stored here.
window.FlowPayPrivy = (() => {
  let methods = null, snapshot = { ready: false, authenticated: false }, initialized;
  const mounted = new Promise(resolve => { initialized = resolve; });
  let firebaseExpiry = 0, firebaseUid = '', syncing = null;
  function publish(next, actions) {
    if (snapshot.userId !== next.userId || snapshot.authenticated !== next.authenticated || snapshot.appId !== next.appId) { firebaseExpiry = 0; firebaseUid = ''; }
    snapshot = next; methods = actions; initialized();
    window.dispatchEvent(new CustomEvent('flowpay:privy', { detail: { authenticated: next.authenticated } }));
  }
  async function sdkReady() {
    let timer;
    try { await Promise.race([mounted, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Wallet login did not load. Refresh the page and check your connection.')), 30000); })]); }
    finally { clearTimeout(timer); }
  }
  async function syncFirebase() {
    await sdkReady();
    await FirebaseBackend.ready();
    if (!snapshot.authenticated) {
      firebaseExpiry = 0; firebaseUid = '';
      if (FirebaseBackend.hasUser()) await FirebaseBackend.signOut();
      return;
    }
    if (firebaseUid && FirebaseBackend.uid() === firebaseUid && Date.now() < firebaseExpiry - 60000) return;
    if (syncing) return syncing;
    const subject = snapshot.userId;
    syncing = (async () => {
      if (!FirebaseBackend.isReady()) throw Error('Account service unavailable. Please try again later.');
      const persisted = FirebaseBackend.getUser?.();
      if (persisted?.getIdTokenResult) {
        try {
          const { claims } = await persisted.getIdTokenResult();
          if (snapshot.appId && claims.privySubject === subject && claims.privyAppId === snapshot.appId && Number.isFinite(claims.privySessionExpiresAt) && claims.privySessionExpiresAt * 1000 > Date.now() + 60000) {
            if (!snapshot.authenticated || snapshot.userId !== subject) throw Error('Login changed.');
            firebaseUid = persisted.uid; firebaseExpiry = claims.privySessionExpiresAt * 1000;
            return;
          }
        } catch { /* Missing or stale claims require a verified exchange. */ }
      }
      const token = await methods.getAccessToken();
      const response = await fetch('/.netlify/functions/privy-session', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
      if ([404, 405, 501].includes(response.status)) throw Error('The account backend is not running. Start the app with npm run dev, then refresh this page.');
      let result;
      try { result = await response.json(); }
      catch { throw Error('The account backend returned an invalid response. Start the app with npm run dev or check your deployment.'); }
      if (!response.ok) throw Error(result.message || 'Could not start your account session.');
      if (typeof result.customToken !== 'string' || typeof result.uid !== 'string' || !Number.isFinite(result.expiresAt)) throw Error('The account backend returned an incomplete session. Please retry.');
      if (!snapshot.authenticated || snapshot.userId !== subject) throw Error('Your login changed. Please retry.');
      const { auth, mod } = FirebaseBackend.refs();
      await mod.auth.signInWithCustomToken(auth, result.customToken);
      await FirebaseBackend.waitForUid(result.uid);
      if (!snapshot.authenticated || snapshot.userId !== subject) { await FirebaseBackend.signOut(); throw Error('Your login changed.'); }
      firebaseUid = result.uid; firebaseExpiry = result.expiresAt;
    })().catch(async error => { firebaseExpiry = 0; firebaseUid = ''; await FirebaseBackend.signOut(); throw error; }).finally(() => { syncing = null; });
    return syncing;
  }
  async function ready() { await sdkReady(); await syncFirebase(); }
  async function login() { await sdkReady(); return methods.login(); }
  async function logout() {
    await sdkReady(); firebaseExpiry = 0; firebaseUid = '';
    await methods.logout(); await FirebaseBackend.signOut();
  }
  async function wallet(network) {
    await sdkReady();
    if (!snapshot.authenticated) throw Error('Sign in to create your wallet.');
    return methods.wallet(network);
  }
  return { enabled: true, publish, sdkReady, ready, login, logout, wallet,
    authenticated: () => snapshot.authenticated,
    userId: () => snapshot.userId,
    securityStatus: async () => { await ready(); return methods.securityStatus(); },
    manageMfa: async () => { await ready(); return methods.manageMfa(); },
    backup: async network => { await ready(); return methods.backup(network); },
    history: async () => { await sdkReady(); return methods.history(); },
    deposits: async (network, hash) => { await ready(); return methods.deposits(network, hash); },
    checkTransaction: async record => { await sdkReady(); return methods.checkTransaction(record); },
    createWallet: async network => { await sdkReady(); return methods.createWallet(network); },
    send: async (details, onProgress) => {
      try { await ready(); } catch (error) { error.safeToRetry = true; throw error; }
      return methods.send(details, onProgress);
    },
    inspectUnapproved: async record => { await ready(); return methods.inspectUnapproved(record); },
    buy: async network => { await ready(); return methods.buy(network); },
    review: async details => { await ready(); return methods.review(details); },
    snapshot: async network => { await sdkReady(); return methods.snapshot(network); },
    networks: () => methods ? methods.networks : [] };
})();
