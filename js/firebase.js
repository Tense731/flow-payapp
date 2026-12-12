// FirebaseBackend — loads the Firebase modular SDK at runtime (no bundler required),
// initializes Auth + Firestore, and exposes connection state to the API layer.
// Privy owns wallet authentication; Firebase supplies account data without blocking
// startup on optional analytics, functions modules or a database reachability probe.
const FirebaseBackend = (() => {
  const CDN = 'https://www.gstatic.com/firebasejs/10.12.2';
  const TIMEOUT = 8000;   // total budget for SDK load + init
  const AUTH_WAIT = 4000; // max wait for onAuthStateChanged
  let initPromise = null;
  let authResolve = null;
  const authReady = new Promise((r) => { authResolve = r; });
  let sdkOk = false;
  let dataOk = false;
  let app = null;
  let auth = null;
  let db = null;
  const mod = {};
  let cachedUser = null;

  function cfg() {
    try { return (typeof window !== 'undefined' && window.FLOWPAY_FIREBASE_CONFIG) || null; } catch (e) { return null; }
  }

  const withTimeout = (p, ms) => Promise.race([
    Promise.resolve(p),
    new Promise((_, rej) => setTimeout(() => rej(new Error('Firebase request timed out after ' + ms + 'ms')), ms))
  ]);

  async function probe() {
    try {
      if (cachedUser) {
        await mod.fs.getDoc(mod.fs.doc(db, 'users', cachedUser.uid));
      } else {
        await mod.fs.getDocs(mod.fs.query(mod.fs.collection(db, 'offers'), mod.fs.limit(1)));
      }
      dataOk = true;
    } catch (e) {
      dataOk = false;
      console.warn('[FlowPay] Account data is currently unavailable.');
    }
  }

  async function doInit() {
    const c = cfg();
    if (!c) { authResolve(); return false; }
    [mod.app, mod.auth, mod.fs] = await withTimeout(Promise.all([
      import(CDN + '/firebase-app.js'), import(CDN + '/firebase-auth.js'), import(CDN + '/firebase-firestore.js')
    ]), TIMEOUT);
    app = mod.app.initializeApp(c);
    auth = mod.auth.getAuth(app);
    db = mod.fs.getFirestore(app);
    mod.auth.onAuthStateChanged(auth, (u) => { cachedUser = u; authResolve(); }, () => authResolve());
    await Promise.race([authReady, new Promise(r => setTimeout(r, AUTH_WAIT))]);
    return true;
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        const ok = await withTimeout(doInit(), TIMEOUT + AUTH_WAIT);
        if (ok === false) return false;
        sdkOk = true;
        return true;
      } catch (e) {
        console.warn('[FlowPay] Account service initialization failed.', e && e.message ? e.message : e);
        authResolve();
        return false;
      }
    })();
    return initPromise;
  }

  async function ready() { await init(); await authReady; }
  function isReady() { return sdkOk; }
  function hasUser() { return sdkOk && !!cachedUser; }
  function active() { return hasUser(); }
  function getUser() { return cachedUser; }
  function uid() { return cachedUser ? cachedUser.uid : null; }
  function refs() { return { app, auth, db, mod }; }
  async function waitForUser(maxMs) {
    const deadline = Date.now() + (maxMs || 5000);
    while (!cachedUser && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 50));
    }
    return cachedUser;
  }
  async function waitForUid(expectedUid) {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if (cachedUser && cachedUser.uid === expectedUid) return cachedUser;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw new Error('Account session did not synchronize. Please retry.');
  }
  async function signOut() { if (auth && mod.auth) { try { await mod.auth.signOut(auth); } catch (e) {} } cachedUser = null; }
  async function reProbe() { if (sdkOk) await probe(); }

  return { init, ready, isReady, hasUser, active, getUser, uid, refs, waitForUser, waitForUid, signOut, reProbe };
})();
