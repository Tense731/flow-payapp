// API — the data layer. Every function returns a promise and is shaped like a
// real REST/GraphQL call so the frontend can swap to a custom backend later.
//
// Routing: when Firebase Auth + Firestore are reachable (and firestore.rules
// is deployed), all user data lives in Firestore under users/{uid}/... and the
// shared P2P marketplace lives in the public `offers` collection. On first
// sign-in the user's collections are seeded from the bundled mock data.
// When Firebase is unreachable, the layer falls back to local demo data
// (localStorage) so the product remains fully explorable offline.
const API = (() => {
  const STATE_KEY = 'flowpay_state_v1';
  const SESSION_KEY = 'flowpay_session_v1';
  const USERS_KEY = 'flowpay_users_v1';
  const delay = (ms) => new Promise(r => setTimeout(r, ms ?? 200));
  const newId = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
  const randHash = () => {
    let h = '0x';
    const chars = '0123456789abcdef';
    for (let i = 0; i < 64; i++) h += chars[Math.floor(Math.random() * 16)];
    return h;
  };
  const derivedName = (email) => {
    const n = (email || 'user').split('@')[0].replace(/[._-]+/g, ' ').trim();
    return n ? n.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'FlowPay User';
  };

  async function ready() {
    if (typeof FirebaseBackend !== 'undefined') await FirebaseBackend.ready();
    if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) await window.FlowPayPrivy.ready();
  }
  async function fb() {
    await ready();
    if (typeof FirebaseBackend === 'undefined' || !FirebaseBackend.active()) return null;
    return FirebaseBackend;
  }
  async function fbAuth() {
    await ready();
    if (typeof FirebaseBackend === 'undefined' || !FirebaseBackend.isReady()) return null;
    return FirebaseBackend;
  }

  const DEFAULT_CONFIG = { rate: 1520, fee: 2000, cryptoFee: 0.5 };
  async function loadConfig(f) {
    try {
      const { db, mod } = f.refs();
      const snap = await mod.fs.getDoc(mod.fs.doc(db, 'config', 'app'));
      const c = snap.exists() ? snap.data() : {};
      return { rate: +c.rate || DEFAULT_CONFIG.rate, fee: +c.fee || DEFAULT_CONFIG.fee, cryptoFee: +c.cryptoFee || DEFAULT_CONFIG.cryptoFee };
    } catch (e) {
      return DEFAULT_CONFIG;
    }
  }
  // Self-managed ID-token cache. The SDK's getIdToken()
  // already refreshes when a token is within 5 min of
  // expiry, so a token we acquired less than 50 min ago
  // is safe to reuse — this keeps verify/admin calls off
  // Google's auth servers entirely in the common case.
  let cachedToken = null;
  let cachedTokenUid = null;
  let tokenAcquiredAt = 0;
  const TOKEN_TTL = 50 * 60e3;

  async function acquireToken(f, force) {
    if (!force && cachedToken && cachedTokenUid === f.uid() && Date.now() - tokenAcquiredAt < TOKEN_TTL) return cachedToken;
    // 1) SDK path
    try {
      const token = await f.getUser().getIdToken(force);
      cachedToken = token;
      cachedTokenUid = f.uid();
      tokenAcquiredAt = Date.now();
      return token;
    } catch (sdkErr) {
      // 2) REST fallback — exchange the persisted
      // refresh token directly against Google's
      // securetoken endpoint. This bypasses the SDK's
      // token manager entirely, so SDK state issues
      // cannot block verification.
      try {
        const user = f.getUser();
        const cfg = (typeof window !== 'undefined' && window.FLOWPAY_FIREBASE_CONFIG) || {};
        if (user && user.refreshToken && cfg.apiKey) {
          const res = await fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(cfg.apiKey), {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(user.refreshToken)
          });
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            if (data.access_token) {
              cachedToken = data.access_token;
              cachedTokenUid = f.uid();
              tokenAcquiredAt = Date.now();
              return cachedToken;
            }
          }
        }
      } catch (restErr) { /* fall through to the SDK error */ }
      throw sdkErr;
    }
  }

  async function callFn(name, data) {
    const f = await fbAuth();
    if (!f || !f.hasUser()) throw new Error('Firebase unavailable');
    // Netlify Functions (free tier). The function verifies
    // the caller's Firebase ID token; admin ops also
    // require the `admin` claim.
    const doFetch = async (token) => {
      const res = await fetch('/.netlify/functions/flowpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify(Object.assign({ op: name }, data || {}))
      });
      if (res.status === 404) throw new Error('NETLIFY_FUNCTIONS_UNAVAILABLE');
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw Object.assign(new Error(e.message || ('HTTP ' + res.status)), { httpStatus: res.status });
      }
      return await res.json();
    };
    try {
      let token = await acquireToken(f, false);
      try {
        return await doFetch(token);
      } catch (e) {
        // 401/403: the cached token may be stale or may
        // predate a freshly-set claim — retry once with a
        // forced refresh.
        if (e && (e.httpStatus === 401 || e.httpStatus === 403)) {
          token = await acquireToken(f, true);
          return await doFetch(token);
        }
        throw e;
      }
    } catch (e) {
      if (e && e.message === 'NETLIFY_FUNCTIONS_UNAVAILABLE') {
        throw new Error('Admin API unreachable — the site functions are not deployed. Please redeploy with Netlify.');
      }
      if (e && (e.code === 'auth/network-request-failed' || /network-request-failed|default Firebase app/i.test(e.message || ''))) {
        throw new Error('Could not secure your session against Firebase. Please sign out and sign back in, then try again.');
      }
      throw e;
    }
  }

  /* ================= LOCAL STORE (offline fallback) =================
     Deliberately EMPTY state — when Firebase is unreachable the
     app shows real zero/empty values, never canned demo data. */
  let state = null;
  const defaultState = () => ({
    user: { id: 'local', firstName: 'Local', name: 'Local User', email: '', phone: '', kycLevel: 0, kycStatus: 'pending', country: 'Nigeria', createdAt: Date.now() },
    wallet: MOCK.emptyWallet(),
    banks: [],
    transactions: [],
    notifications: [],
    orders: [],
    disputes: [],
    sessions: [],
    loginHistory: [],
    connectedWallets: [],
    prefs: { currency: 'NGN', priceAlerts: true, orderUpdates: true, securityAlerts: true, marketing: false, theme: 'dark' }
  });
  function load() {
    if (state) return state;
    try {
      const raw = localStorage.getItem(STATE_KEY);
      state = raw ? JSON.parse(raw) : defaultState();
    } catch (e) { state = defaultState(); }
    return state;
  }
  function save() { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {} }

  const localAuth = {
    signIn(email, password) {
      const stored = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const match = stored.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      if (!match) {
        if (email.toLowerCase() === 'demo@flowpay.ng' && password === 'demo1234') {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: load().user.id, email: load().user.email }));
          return { ok: true, user: load().user };
        }
        return { ok: false, error: 'Invalid email or password.' };
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: match.id, email: match.email }));
      return { ok: true, user: Object.assign({}, load().user, { name: match.name, firstName: match.name.split(' ')[0], email: match.email }) };
    },
    signUp(name, email, password) {
      const stored = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      if (stored.find(u => u.email.toLowerCase() === email.toLowerCase())) return { ok: false, error: 'An account with this email already exists.' };
      stored.push({ id: newId('usr'), name, email, password, createdAt: Date.now() });
      localStorage.setItem(USERS_KEY, JSON.stringify(stored));
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: newId('usr'), email }));
      return { ok: true, user: Object.assign({}, load().user, { name, firstName: name.split(' ')[0], email }) };
    },
    session() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; } },
    signOut() { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} },
    currentUser() {
      const s = load();
      const sess = localAuth.session();
      if (!sess) return null;
      if (sess.email && sess.email !== s.user.email) return Object.assign({}, s.user, { name: derivedName(sess.email), firstName: derivedName(sess.email), email: sess.email });
      return s.user;
    }
  };

  /* ================= USER PROFILE MIRROR (sync access) ================= */
  let userCache = null;
  const mirrorKey = (id) => 'flowpay_profile_v1_' + id;
  function setUserCache(u) {
    userCache = u;
    try { localStorage.setItem(mirrorKey(u.id), JSON.stringify(u)); } catch (e) {}
  }
  function getUserCache(id) {
    if (userCache && userCache.id === id) return userCache;
    try { return JSON.parse(localStorage.getItem(mirrorKey(id))); } catch (e) { return null; }
  }

  /* ================= FIRESTORE STORE ================= */
  const clean = (d) => { const o = Object.assign({}, d); delete o._sort; return o; };
  const R = {
    async list(name) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      const q = mod.fs.query(mod.fs.collection(db, 'users', f.uid(), name), mod.fs.orderBy('_sort', 'desc'));
      const snap = await mod.fs.getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...clean(d.data()) }));
    },
    async get(name, id) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      const snap = await mod.fs.getDoc(mod.fs.doc(db, 'users', f.uid(), name, id));
      return snap.exists() ? { id: snap.id, ...clean(snap.data()) } : null;
    },
    async put(name, id, data, sort) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      await mod.fs.setDoc(mod.fs.doc(db, 'users', f.uid(), name, id), sort !== undefined ? Object.assign({}, data, { _sort: sort }) : data);
    },
    async update(name, id, patch) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      await mod.fs.updateDoc(mod.fs.doc(db, 'users', f.uid(), name, id), patch);
    },
    async remove(name, id) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      await mod.fs.deleteDoc(mod.fs.doc(db, 'users', f.uid(), name, id));
    },
    async metaGet(id) { return R.get('meta', id); },
    async metaPut(id, data) { return R.put('meta', id, data); },
    async userDoc() {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      const snap = await mod.fs.getDoc(mod.fs.doc(db, 'users', f.uid()));
      return snap.exists() ? snap.data() : null;
    },
    async userUpdate(patch) {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      await mod.fs.updateDoc(mod.fs.doc(db, 'users', f.uid()), patch);
    },
    async offerList() {
      const f = FirebaseBackend;
      const { db, mod } = f.refs();
      const snap = await mod.fs.getDocs(mod.fs.collection(db, 'offers'));
      return snap.docs.map(d => d.data());
    }
  };

  const mergeUser = (au, p) => ({
    id: au.uid,
    name: (p && p.name) || derivedName(au.email),
    firstName: (((p && p.name) || derivedName(au.email)).split(' ')[0]),
    email: au.email,
    phone: (p && p.phone) || '',
    kycLevel: (p && p.kycLevel) != null ? p.kycLevel : 0,
    kycStatus: (p && p.kycStatus) || 'pending',
    country: (p && p.country) || 'Nigeria',
    createdAt: (p && p.createdAt) || Date.now()
  });

  // Creates the real (empty) account structure for a user
  // that doesn't have one yet. Never writes demo data —
  // a new user starts with zero balances and empty lists.
  async function ensureUser(f) {
    // Privy profiles are created by the verified session endpoint; no CDP bootstrap is needed.
    if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) return;
    const uid = f.uid();
    if (!uid) return;
    await callFn('initializeWallet', {});
  }

  const mapAuthError = (code) => ({
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Invalid email or password.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/too-many-requests': 'Too many attempts. Try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/weak-password': 'Password is too weak. Use at least 8 characters.',
    'auth/email-already-in-use': 'An account with this email already exists.'
  })[code] || 'Authentication failed. Please try again.';

  const isDemoCreds = (email, password) => email.toLowerCase() === 'demo@flowpay.ng' && password === 'demo1234';

  async function defaultBankRef(uid) {
    const banks = await R.list('banks');
    const b = banks.find(x => x.default) || banks[0];
    return b ? b.bank + ' ****' + b.accountNumber.slice(-4) : 'No bank linked';
  }

  /* ================= PUBLIC API ================= */
  return {
    async ready() { await ready(); },

    pageBoot() {
      return (async () => {
        await ready();
        if (!API.isAuthenticated()) {
          setTimeout(() => { location.href = 'login.html?redirect=' + encodeURIComponent(location.pathname.split('/').pop()); }, 0);
          return null;
        }
        if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
          const user = API.currentUser();
          // Authentication is already verified; a display-profile refresh must not block the page shell.
          API.getUser().catch(() => {});
          return user;
        }
        // Refresh the Firestore reachability probe so
        // the offline state (and its fallbacks) reflect
        // the current network, not the last page load.
        if (typeof FirebaseBackend !== 'undefined' && !(typeof window !== 'undefined' && window.FlowPayPrivy?.enabled)) {
          try { await FirebaseBackend.reProbe(); } catch (e) {}
        }
        await API.getUser().catch(() => {});
        return API.currentUser();
      })();
    },

    async getUser() {
      const f = await fbAuth();
      if (!f || !f.hasUser()) return localAuth.currentUser();
      const au = f.getUser();
      let profile = null;
      if (f.active()) {
        await ensureUser(f);
        try { profile = await R.userDoc(); } catch (e) {}
      }
      const merged = mergeUser(au, profile);
      setUserCache(merged);
      return merged;
    },

    currentUser() {
      if (typeof FirebaseBackend !== 'undefined' && FirebaseBackend.isReady()) {
        const au = FirebaseBackend.getUser();
        if (!au) return null;
        return getUserCache(au.uid) || {
          id: au.uid, name: derivedName(au.email), firstName: derivedName(au.email),
          email: au.email, phone: '', kycLevel: 0, kycStatus: 'pending', country: 'Nigeria', createdAt: Date.now()
        };
      }
      return localAuth.currentUser();
    },

    async signIn(email, password) {
      const f = await fbAuth();
      if (!f) return { ok: false, error: 'Authentication is unavailable. Please try again later.' };
      const { auth, mod } = f.refs();
      try {
        await mod.auth.signInWithEmailAndPassword(auth, email, password);
      } catch (e) {
        if (isDemoCreds(email, password) && ['auth/user-not-found', 'auth/invalid-credential', 'auth/wrong-password'].includes(e.code)) {
          try { await mod.auth.createUserWithEmailAndPassword(auth, email, password); }
          catch (e2) { return { ok: false, error: mapAuthError(e2.code) }; }
        } else {
          return { ok: false, error: mapAuthError(e.code) };
        }
      }
      await FirebaseBackend.waitForUser();
      await FirebaseBackend.reProbe();
      const au = f.getUser();
      let profile = null;
      if (f.active()) {
        await ensureUser(f);
        try { profile = await R.userDoc(); } catch (e) {}
      }
      const merged = mergeUser(au, profile);
      setUserCache(merged);
      return { ok: true, user: merged };
    },

    async signUp(name, email, password) {
      const f = await fbAuth();
      if (!f) return { ok: false, error: 'Authentication is unavailable. Please try again later.' };
      const { auth, mod, db } = f.refs();
      let au;
      try {
        const cred = await mod.auth.createUserWithEmailAndPassword(auth, email, password);
        au = cred.user;
        try {
          await mod.fs.setDoc(mod.fs.doc(db, 'users', au.uid), {
            name, email, phone: '', kycLevel: 0, kycStatus: 'pending', country: 'Nigeria', status: 'active', createdAt: Date.now()
          });
          await mod.fs.setDoc(mod.fs.doc(db, 'users', au.uid, 'meta', 'prefs'), { currency: 'NGN', priceAlerts: true, orderUpdates: true, securityAlerts: true, marketing: false, theme: 'dark' });
        } catch (e) {
          console.warn('[FlowPay] Profile write deferred to first sign-in.', e && e.message ? e.message : e);
        }
      } catch (e) {
        return { ok: false, error: mapAuthError(e.code) };
      }
      await FirebaseBackend.waitForUser();
      await FirebaseBackend.reProbe();
      let profile = { name, phone: '', kycLevel: 0, kycStatus: 'pending', country: 'Nigeria', createdAt: Date.now() };
      if (f.active()) {
        await ensureUser(f);
        try { profile = (await R.userDoc()) || profile; } catch (e) {}
      }
      const merged = mergeUser(au, profile);
      setUserCache(merged);
      return { ok: true, user: merged };
    },

    async signOut() {
      cachedToken = null;
      cachedTokenUid = null;
      tokenAcquiredAt = 0;
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) await window.FlowPayPrivy.logout();
      try { const f = await fbAuth(); if (f) await f.signOut(); } catch (e) {}
      localAuth.signOut();
      userCache = null;
    },

    isAuthenticated() {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled && !window.FlowPayPrivy.authenticated()) return false;
      if (typeof FirebaseBackend !== 'undefined' && FirebaseBackend.isReady()) return FirebaseBackend.hasUser();
      return false;
    },

    async isAdmin() {
      try {
        if (typeof FirebaseBackend === 'undefined' || !FirebaseBackend.isReady()) return false;
        const au = FirebaseBackend.getUser();
        if (!au) return false;
        const r = await au.getIdTokenResult(true);
        return r.claims.admin === true;
      } catch (e) {
        return false;
      }
    },

    async getWalletBalance() {
      const f = await fb();
      if (!f) return load().wallet;
      await ensureUser(f);
      const w = await R.metaGet('wallet');
      return w || MOCK.emptyWallet();
    },

    async getConfig() {
      const f = await fb();
      if (!f) return DEFAULT_CONFIG;
      return loadConfig(f);
    },

    // 30-day series computed from the user's real transactions
    // (cumulative NGN volume). New accounts show a flat zero
    // series until activity happens.
    async getPortfolioHistory() {
      const f = await fb();
      const days = 30;
      if (!f) return new Array(days).fill(0);
      await ensureUser(f);
      const txs = await R.list('transactions');
      const now = Date.now();
      const dayMs = 864e5;
      const buckets = new Array(days).fill(0);
      txs.forEach(t => {
        const ts = +t._sort || +t.date || 0;
        if (!ts) return;
        const d = Math.floor((now - ts) / dayMs);
        if (d < 0 || d >= days) return;
        const v = parseFloat(String(t.fiat || '').replace(/[^\d.-]/g, ''));
        if (!isNaN(v)) buckets[days - 1 - d] += Math.abs(v);
      });
      let run = 0;
      return buckets.map(v => (run += v));
    },

    async getTransactions() {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
        await ready();
        return window.FlowPayPrivy.history();
      }
      const f = await fb();
      if (!f) return load().transactions.slice().sort((a, b) => b.date - a.date);
      await ensureUser(f);
      return R.list('transactions');
    },

    async getTransaction(id) {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
        await ready();
        return (await window.FlowPayPrivy.history()).find(t => t.id === id) || null;
      }
      const f = await fb();
      if (!f) return load().transactions.find(t => t.id === id) || null;
      await ensureUser(f);
      return R.get('transactions', id);
    },

    async getP2POffers(side) {
      const f = await fb();
      if (!f) return [];
      let list = await R.offerList();
      if (side) list = list.filter(o => o.side === side);
      return list;
    },

    async createP2POrder(offer, amount, direction) {
      return { ok: false, error: 'This service is unavailable until verified settlement is configured.' };
    },

    async getOrders() {
      const f = await fb();
      if (!f) return load().orders.slice().sort((a, b) => b.createdAt - a.createdAt);
      await ensureUser(f);
      return R.list('orders');
    },

    async getOrder(id) {
      const f = await fb();
      if (!f) return load().orders.find(o => o.id === id) || null;
      await ensureUser(f);
      return R.get('orders', id);
    },

    async advanceOrder(id) {
      return { ok: false, error: 'This service is unavailable until verified settlement is configured.' };
    },

    async expireOrder(id) {
      return { ok: false, error: 'This service is unavailable until verified settlement is configured.' };
    },

    async sendCrypto(to, asset, amount) {
      return { ok: false, error: 'This service is unavailable until verified settlement is configured.' };
    },

    // Per-user deposit address on Base, allocated by the
    // server from the platform's HD wallet. Falls back to
    // the (display-only) wallet address when the function
    // is unreachable.
    async getWalletNetworks() {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
        await window.FlowPayPrivy.sdkReady();
        return { ok: true, networks: window.FlowPayPrivy.networks() };
      }
      try { return await callFn('getWalletNetworks', {}); }
      catch (e) { return { ok: false, networks: [], error: e.message || 'Wallet networks unavailable.' }; }
    },

    async prepareWithdrawal(details) {
      return callFn('prepareWithdrawal', details);
    },

    async confirmWithdrawal(id, network) {
      return callFn('confirmWithdrawal', { id, network });
    },

    async getWithdrawal(id, network) {
      return callFn('getWithdrawal', { id, network });
    },

    async getWalletSnapshot(network) {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
        try { return await window.FlowPayPrivy.snapshot(network); }
        catch (e) { return { ok: false, error: e.message || 'Balance unavailable.' }; }
      }
      try { return await callFn('getWalletSnapshot', { network }); }
      catch (e) { return { ok: false, error: e.message || 'Balance unavailable.' }; }
    },

    async getDepositAddress(network) {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) {
        try {
          await window.FlowPayPrivy.sdkReady();
          const n = window.FlowPayPrivy.networks().find(item => item.id === network);
          if (!n) throw new Error('Select a supported network before receiving.');
          const w = await window.FlowPayPrivy.wallet(network);
          return { ok: true, address: w.address, network, chainId: n.chainId, symbol: n.symbol,
            qrPayload: n.id === 'solana' ? 'solana:' + w.address : n.contract ? 'ethereum:' + n.contract + '@' + n.chainId + '/transfer?address=' + w.address : 'ethereum:' + w.address + '@' + n.chainId,
            explorer: n.explorer, testnet: n.testnet };
        } catch (e) { return { ok: false, address: '', error: e.message }; }
      }
      try {
        const r = await callFn('getDepositAddress', { network });
        if (r && r.ok && r.address) return r;
      } catch (e) { return { ok: false, address: '', error: e.message || 'Address unavailable.' }; }
      return { ok: false, address: '', index: 0 };
    },

    // Scans the chain for deposits to the user's address and
    // reconciles in-flight withdrawals. Call on the receive
    // page (and anywhere a pending send should settle).
    async checkDeposits() {
      try {
        return await callFn('checkDeposits', {});
      } catch (e) {
        return { ok: false, error: e.message || 'Sync failed.' };
      }
    },

    async getNetworkStatus() {
      try {
        return await callFn('getNetworkStatus', {});
      } catch (e) {
        return { ok: false };
      }
    },

    async _rpc(host, method, params) {
      const res = await fetch('https://' + host, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
      });
      if (!res.ok) throw new Error('RPC HTTP ' + res.status);
      const data = await res.json();
      if (data.error) throw new Error(data.error.message || 'RPC error');
      return data.result;
    },

    async getOnChainBalances() {
      const result = await callFn('getOnChainBalances', {});
      const net = result && result.ok ? result : null;
      // Use the stored address from getDepositAddress() (the address shown to user)
      const depositAddr = (await this.getDepositAddress()).address || '';
      const wallet = await this.getWalletBalance();
      const walletAddr = (wallet && wallet.address) || '';
      const netStoredAddr = (net && (net.storedAddress || net.address)) || '';
      console.log('[API] addr sources: depositAddr=', depositAddr, 'walletAddr=', walletAddr, 'netStoredAddr=', netStoredAddr);
      const addr = depositAddr || netStoredAddr || walletAddr || '';
      if (!addr) return net || { ok: true, balances: {} };
      const balances = { ...(net && net.balances ? net.balances : {}) };
      console.log('[API] on-chain addr:', addr, 'net CORE:', balances.CORE);
      if (!balances.CORE || !(balances.CORE.balance > 0)) {
        try {
          const coreBal = await this._rpc('rpc.coredao.org', 'eth_getBalance', [addr, 'latest']);
          const bal = coreBal ? parseInt(coreBal, 16) / 1e18 : 0;
          console.log('[API] client-side CORE balance:', bal);
          if (bal > 0) {
            balances.CORE = { balance: bal, decimals: 18, chain: 'core', type: 'native' };
          }
        } catch (e) { console.warn('[API] client-side CORE fallback failed:', e.message); }
      }
      return { ok: true, balances };
    },

    // One-time recovery of stuck CORE from index 2 to external wallet
    async recoverCore(to) {
      try {
        return await callFn('recoverCore', { to });
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },

    async cashOut(amountUsdt, bankId) {
      return { ok: false, error: 'This service is unavailable until verified settlement is configured.' };
    },

    async getBankAccounts() {
      const f = await fb();
      if (!f) return load().banks;
      await ensureUser(f);
      const banks = await R.list('banks');
      return banks.sort((a, b) => (b.default ? 1 : 0) - (a.default ? 1 : 0));
    },

    async addBankAccount(data) {
      const f = await fb();
      if (!f) { await delay(1000); return API.localAddBankAccount(data); }
      await ensureUser(f);
      const banks = await R.list('banks');
      const bank = {
        id: newId('bnk'),
        bank: data.bank,
        name: data.bank,
        bankCode: data.bankCode || null,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        verified: !!data.verified,
        default: banks.length === 0,
        addedAt: Date.now()
      };
      await R.put('banks', bank.id, bank);
      return { ok: true, bank };
    },

    async verifyBankAccount(bankCode, accountNumber) {
      try {
        const res = await callFn('verifyBankAccount', { bankCode, accountNumber });
        if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Bank verification failed.' };
        return { ok: true, accountName: res.accountName, bankName: res.bankName, accountNumber: res.accountNumber, bankCode: res.bankCode };
      } catch (e) {
        const msg = (e && e.message) || 'Bank verification failed.';
        return { ok: false, error: /not configured/i.test(msg) ? 'Bank verification is temporarily unavailable. You can add the account manually instead.' : msg };
      }
    },

    async getBankDirectory() {
      try {
        const res = await callFn('listBanks', {});
        if (res && res.ok && res.banks && res.banks.length) return res.banks;
      } catch (e) {}
      return MOCK.bankDirectory;
    },

    async removeBankAccount(id) {
      const f = await fb();
      if (!f) { await delay(400); return API.localRemoveBankAccount(id); }
      await ensureUser(f);
      const banks = await R.list('banks');
      const idx = banks.findIndex(b => b.id === id);
      if (idx === -1) return { ok: false, error: 'Bank account not found.' };
      const removed = banks[idx];
      const { db, mod } = f.refs();
      const b = mod.fs.writeBatch(db);
      b.delete(mod.fs.doc(db, 'users', f.uid(), 'banks', id));
      if (removed.default && banks.length > 1) {
        const next = banks.find(x => x.id !== id);
        b.update(mod.fs.doc(db, 'users', f.uid(), 'banks', next.id), { default: true });
      }
      await b.commit();
      return { ok: true };
    },

    async setDefaultBank(id) {
      const f = await fb();
      if (!f) { await delay(300); return API.localSetDefaultBank(id); }
      await ensureUser(f);
      const banks = await R.list('banks');
      const { db, mod } = f.refs();
      const b = mod.fs.writeBatch(db);
      banks.forEach(x => b.update(mod.fs.doc(db, 'users', f.uid(), 'banks', x.id), { default: x.id === id }));
      await b.commit();
      return { ok: true };
    },

    async getNotifications() {
      const f = await fb();
      if (!f) return load().notifications.slice().sort((a, b) => b.date - a.date);
      await ensureUser(f);
      return R.list('notifications');
    },

    async markNotificationRead(id) {
      const f = await fb();
      if (!f) { const s = load(); const n = s.notifications.find(x => x.id === id); if (n) { n.read = true; save(); } return; }
      await R.update('notifications', id, { read: true });
    },

    async markAllNotificationsRead() {
      const f = await fb();
      if (!f) { const s = load(); s.notifications.forEach(n => n.read = true); save(); return; }
      await ensureUser(f);
      const list = await R.list('notifications');
      const unread = list.filter(n => !n.read);
      if (!unread.length) return;
      const { db, mod } = f.refs();
      const b = mod.fs.writeBatch(db);
      unread.forEach(n => b.update(mod.fs.doc(db, 'users', f.uid(), 'notifications', n.id), { read: true }));
      await b.commit();
    },

    async unreadCount() {
      const f = await fb();
      if (!f) return load().notifications.filter(n => !n.read).length;
      const { db, mod } = f.refs();
      const q = mod.fs.query(mod.fs.collection(db, 'users', f.uid(), 'notifications'), mod.fs.where('read', '==', false));
      const snap = await mod.fs.getDocs(q);
      return snap.size;
    },

    async updateUser(patch) {
      const f = await fb();
      if (!f) { await delay(400); const s = load(); Object.assign(s.user, patch); save(); return s.user; }
      await R.userUpdate(patch);
      const merged = mergeUser(f.getUser(), await R.userDoc());
      setUserCache(merged);
      return merged;
    },

    async changePassword(currentPassword, newPassword) {
      if (typeof window !== 'undefined' && window.FlowPayPrivy?.enabled) return { ok: false, error: 'Your account uses email verification codes. There is no FlowPay password to change.' };
      const f = await fbAuth();
      if (!f) { await delay(900); return { ok: true }; }
      const { auth, mod } = f.refs();
      const au = f.getUser();
      try {
        const cred = mod.auth.EmailAuthProvider.credential(au.email, currentPassword);
        await mod.auth.reauthenticateWithCredential(au, cred);
        await mod.auth.updatePassword(au, newPassword);
        return { ok: true };
      } catch (e) {
        if (e.code === 'auth/wrong-password') return { ok: false, error: 'Current password is incorrect.' };
        if (e.code === 'auth/requires-recent-login') return { ok: false, error: 'For security, sign out and sign back in before changing your password.' };
        return { ok: false, error: 'Could not update password. ' + (e.message || '') };
      }
    },

    async getSessions() {
      const f = await fb();
      if (!f) return load().sessions;
      await ensureUser(f);
      const s = await R.metaGet('security');
      return (s && s.sessions) || [];
    },

    async revokeSession(id) {
      const f = await fb();
      if (!f) { const s = load(); s.sessions = s.sessions.filter(x => x.id !== id); save(); return; }
      const sec = await R.metaGet('security');
      await R.metaPut('security', Object.assign({}, sec, { sessions: (sec.sessions || []).filter(x => x.id !== id) }));
    },

    async getLoginHistory() {
      const f = await fb();
      if (!f) return load().loginHistory;
      await ensureUser(f);
      const s = await R.metaGet('security');
      return (s && s.loginHistory) || [];
    },

    async getConnectedWallets() {
      const f = await fb();
      if (!f) return load().connectedWallets;
      await ensureUser(f);
      const s = await R.metaGet('security');
      return (s && s.connectedWallets) || [];
    },

    async disconnectWallet(id) {
      const f = await fb();
      if (!f) { const s = load(); s.connectedWallets.forEach(w => { if (w.id === id) w.connected = false; }); save(); return; }
      const sec = await R.metaGet('security');
      const wallets = (sec.connectedWallets || []).map(w => { if (w.id === id) w.connected = false; return w; });
      await R.metaPut('security', Object.assign({}, sec, { connectedWallets: wallets }));
    },

    async getPrefs() {
      const f = await fb();
      if (!f) return load().prefs;
      await ensureUser(f);
      const p = await R.metaGet('prefs');
      return p || load().prefs;
    },

    async savePrefs(prefs) {
      const f = await fb();
      if (!f) { const s = load(); Object.assign(s.prefs, prefs); save(); return; }
      const cur = await R.metaGet('prefs');
      await R.metaPut('prefs', Object.assign({}, cur, prefs));
    },

    async openDispute(orderId, reason) {
      const f = await fb();
      if (!f) { await delay(500); return API.localOpenDispute(orderId, reason); }
      await ensureUser(f);
      const { db, mod } = f.refs();
      const uid = f.uid();
      const o = await R.get('orders', orderId);
      if (!o) return { ok: false, error: 'Order not found.' };
      const userName = API.currentUser() ? API.currentUser().name : 'You';
      const dispute = {
        id: 'DSP-' + Math.floor(2000 + Math.random() * 900), orderId, type: o.type,
        buyer: o.role === 'buyer' ? userName : o.counterparty.name,
        seller: o.role === 'seller' ? userName : o.counterparty.name,
        amount: o.amount, asset: 'USDT', fiat: '₦' + o.fiatAmount.toLocaleString(),
        reason, status: 'open', openedAt: Date.now(),
        evidence: [{ by: o.role, text: reason, at: Date.now() }]
      };
      const now = Date.now();
      const nid = newId('ntf');
      const b = mod.fs.writeBatch(db);
      b.update(mod.fs.doc(db, 'users', uid, 'orders', orderId), { status: 'disputed' });
      b.set(mod.fs.doc(db, 'users', uid, 'disputes', dispute.id), Object.assign({}, dispute, { _sort: now }));
      b.set(mod.fs.doc(db, 'users', uid, 'notifications', nid), {
        id: nid, type: 'security_alert', title: 'Dispute opened',
        body: 'Dispute ' + dispute.id + ' opened for order ' + orderId + '. Our team will review within 24 hours.',
        date: now, read: false, _sort: now
      });
      await b.commit();
      return { ok: true, dispute };
    },

    async getDisputes() {
      const f = await fb();
      if (!f) return load().disputes.slice().sort((a, b) => b.openedAt - a.openedAt);
      await ensureUser(f);
      return R.list('disputes');
    },

    async resolveDispute(id, resolution) {
      try {
        const d = await callFn('resolveDispute', { id, resolution });
        return { ok: true, dispute: d };
      } catch (e) {
        if (!/unavailable|offline|not found|permission/i.test(e.message || '')) return { ok: false, error: e.message };
      }
      const f = await fb();
      if (!f) { await delay(600); return API.localResolveDispute(id, resolution); }
      await ensureUser(f);
      const { db, mod } = f.refs();
      const uid = f.uid();
      const d = await R.get('disputes', id);
      if (!d) return { ok: false, error: 'Dispute not found.' };
      const b = mod.fs.writeBatch(db);
      b.update(mod.fs.doc(db, 'users', uid, 'disputes', id), { status: 'resolved', resolution, resolvedAt: Date.now() });
      b.update(mod.fs.doc(db, 'users', uid, 'orders', d.orderId), { status: 'completed' });
      await b.commit();
      return { ok: true, dispute: await R.get('disputes', id) };
    },

    async getAdminStats() {
      return await callFn('getAdminStats');
    },
    async getAdminUsers() {
      return await callFn('getAdminUsers');
    },
    async getAdminTransactions() {
      return await callFn('getAdminTransactions');
    },
    async getAdminOrders() {
      return await callFn('getAdminOrders');
    },
    async getAdminDisputes() {
      return await callFn('getAdminDisputes');
    },
    async getFraudAlerts() {
      return await callFn('getFraudAlerts');
    },
    async suspendUser(id, suspend) {
      await callFn('suspendUser', { uid: id, suspend: !!suspend });
      return { ok: true };
    },

    /* ============ LOCAL IMPLEMENTATIONS (used when Firebase is off) ============ */
    localCreateP2POrder: null, localAdvanceOrder: null, localExpireOrder: null,
    localSendCrypto: null, localCashOut: null, localAddBankAccount: null,
    localRemoveBankAccount: null, localSetDefaultBank: null,
    localOpenDispute: null, localResolveDispute: null,

    /* Shared local-store accessors so the attachLocal()
       implementations below mutate the SAME in-memory state
       the public getters read (single source of truth). */
    _load: load, _save: save
  };

  /* The local implementations below are attached after the return so the
     public surface above stays readable; they are only reached when
     Firebase is not active. */
})();

(function attachLocal() {
  const delay = (ms) => new Promise(r => setTimeout(r, ms ?? 200));
  const newId = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
  const randHash = () => {
    let h = '0x';
    const chars = '0123456789abcdef';
    for (let i = 0; i < 64; i++) h += chars[Math.floor(Math.random() * 16)];
    return h;
  };
  // Single source of truth: reuse the store owned by the API
  // closure. The public getters (getWalletBalance, getOrders,
  // getTransactions, ...) read through API._load, so these local
  // write implementations must persist through API._save or the
  // two caches silently diverge.
  const load = API._load;
  const save = API._save;

  API.localCreateP2POrder = async function (offer, amount, direction) {
    await delay(500);
    const s = load();
    const rate = offer.rate;
    const fiatAmount = Math.round(amount * rate);
    const defaultBank = s.banks.find(b => b.default) || s.banks[0];
    const order = {
      id: 'FP-ORD-' + Math.floor(90000 + Math.random() * 9999),
      type: direction, role: direction === 'buy' ? 'buyer' : 'seller',
      counterparty: { name: offer.name, completion: offer.completion, trades: offer.trades, verified: offer.verified },
      asset: 'USDT', rate, amount, fiatAmount, fee: 2000,
      payout: direction === 'buy' ? fiatAmount : fiatAmount - 2000,
      paymentMethod: offer.payment,
      bankRef: direction === 'buy' ? offer.payment : (defaultBank ? defaultBank.bank + ' ****' + defaultBank.accountNumber.slice(-4) : 'No bank linked'),
      status: direction === 'buy' ? 'payment_pending' : 'crypto_locked',
      createdAt: Date.now(), expiresAt: Date.now() + 15 * 60e3,
      timeline: direction === 'buy' ? ['created', 'crypto_locked', 'payment_pending'] : ['created', 'crypto_locked']
    };
    if (direction === 'sell') {
      const w = s.wallet.assets.USDT;
      if (w.balance < amount) return { ok: false, error: 'Insufficient USDT balance.' };
      w.balance = +(w.balance - amount).toFixed(2);
    }
    s.orders.unshift(order);
    s.transactions.unshift({
      id: 'TXN-' + Math.floor(78000 + Math.random() * 900), type: direction === 'buy' ? 'p2p_buy' : 'p2p_sell',
      desc: (direction === 'buy' ? 'Bought' : 'Sold') + ' ' + amount + ' USDT via P2P',
      detail: 'Order ' + order.id + ' · ' + order.paymentMethod, orderId: order.id, date: Date.now(),
      amount: direction === 'buy' ? amount : -amount, asset: 'USDT',
      fiat: '₦' + fiatAmount.toLocaleString(), status: 'pending'
    });
    s.notifications.unshift({ id: newId('ntf'), type: 'order_created', title: 'P2P order created', body: 'Order ' + order.id + ' · ' + (direction === 'buy' ? 'Buy' : 'Sell') + ' ' + amount + ' USDT at ₦' + rate.toLocaleString() + '/USDT.', date: Date.now(), read: false });
    if (direction === 'sell') s.notifications.unshift({ id: newId('ntf'), type: 'crypto_locked', title: 'Crypto locked in escrow', body: amount + ' USDT locked in escrow for order ' + order.id + '.', date: Date.now(), read: false });
    save();
    return { ok: true, order };
  };

  API.localAdvanceOrder = async function (id) {
    await delay(400);
    const s = load();
    const o = s.orders.find(x => x.id === id);
    if (!o) return { ok: false, error: 'Order not found.' };
    if (o.status === 'completed' || o.status === 'expired' || o.status === 'disputed') return { ok: false, error: 'Order is already ' + o.status + '.' };
    const now = Date.now();
    const notifs = [];
    let creditUSDT = 0;
    if (o.role === 'buyer') {
      if (o.status === 'payment_pending') { o.status = 'payment_sent'; o.timeline.push('payment_sent'); notifs.push({ type: 'payment_received', title: 'Payment sent', body: 'Your payment of ₦' + o.fiatAmount.toLocaleString() + ' to ' + o.counterparty.name + ' is awaiting confirmation.', date: now, read: false }); }
      else if (o.status === 'payment_sent') { o.status = 'payment_confirmed'; o.timeline.push('payment_confirmed'); }
      else if (o.status === 'payment_confirmed') { o.status = 'crypto_released'; o.timeline.push('crypto_released'); creditUSDT = o.amount; s.transactions.forEach(t => { if (t.orderId === id || (t.detail && t.detail.includes(id))) t.status = 'completed'; }); }
      else if (o.status === 'crypto_released') { o.status = 'completed'; o.timeline.push('completed'); notifs.push({ type: 'crypto_released', title: 'Crypto released', body: o.amount + ' USDT released to you · Order ' + o.id + ' completed.', date: now, read: false }); }
    } else {
      if (o.status === 'crypto_locked') { o.status = 'payment_pending'; o.timeline.push('payment_pending'); }
      else if (o.status === 'payment_pending') { o.status = 'payment_sent'; o.timeline.push('payment_sent'); notifs.push({ type: 'payment_received', title: 'Payment received', body: '₦' + o.fiatAmount.toLocaleString() + ' received from ' + o.counterparty.name + ' via ' + o.paymentMethod + '.', date: now, read: false }); }
      else if (o.status === 'payment_sent') { o.status = 'payment_confirmed'; o.timeline.push('payment_confirmed'); s.transactions.forEach(t => { if (t.orderId === id || (t.detail && t.detail.includes(id))) t.status = 'completed'; }); }
      else if (o.status === 'payment_confirmed') { o.status = 'crypto_released'; o.timeline.push('crypto_released'); }
      else if (o.status === 'crypto_released') { o.status = 'completed'; o.timeline.push('completed'); notifs.push({ type: 'crypto_released', title: 'Trade completed', body: o.amount + ' USDT trade completed · Order ' + o.id + '.', date: now, read: false }); }
    }
    if (creditUSDT > 0) {
      const w = s.wallet.assets.USDT;
      w.balance = +(w.balance + creditUSDT).toFixed(2);
    }
    notifs.forEach(n => s.notifications.unshift(Object.assign({ id: newId('ntf') }, n)));
    save();
    return { ok: true, order: o };
  };

  API.localExpireOrder = async function (id) {
    const s = load();
    const o = s.orders.find(x => x.id === id);
    if (o && ['payment_pending', 'payment_sent', 'crypto_locked', 'payment_confirmed', 'crypto_released'].includes(o.status)) {
      o.status = 'expired';
      if (o.role === 'seller' && o.timeline.includes('crypto_locked')) {
        const w = s.wallet.assets.USDT;
        w.balance = +(w.balance + o.amount).toFixed(2);
      }
      save();
    }
    return o;
  };

  API.localSendCrypto = async function (to, asset, amount) {
    await delay(1400);
    const s = load();
    const a = s.wallet.assets[asset];
    if (!a || !a.enabled) return { ok: false, error: 'Asset not supported yet.' };
    if (amount <= 0) return { ok: false, error: 'Enter a valid amount.' };
    if (amount > a.balance) return { ok: false, error: 'Insufficient ' + asset + ' balance.' };
    a.balance = +(a.balance - amount).toFixed(a.decimals);
    const tx = {
      id: 'TXN-' + Math.floor(78000 + Math.random() * 900), type: 'send',
      desc: 'Sent ' + amount + ' ' + asset, detail: 'To ' + to.slice(0, 6) + '…' + to.slice(-4),
      date: Date.now(), amount: -amount, asset, fiat: '₦' + Math.round(amount * 1520).toLocaleString(),
      status: 'completed', hash: randHash()
    };
    s.transactions.unshift(tx);
    s.notifications.unshift({ id: newId('ntf'), type: 'payment_received', title: 'Crypto sent', body: amount + ' ' + asset + ' sent to ' + to.slice(0, 8) + '…' + to.slice(-6) + ' on Base.', date: Date.now(), read: false });
    save();
    return { ok: true, tx };
  };

  API.localCashOut = async function (amountUsdt, bankId) {
    await delay(1500);
    const s = load();
    const w = s.wallet.assets.USDT;
    if (amountUsdt <= 0) return { ok: false, error: 'Enter a valid amount.' };
    if (amountUsdt > w.balance) return { ok: false, error: 'Insufficient USDT balance.' };
    const rate = 1520, subtotal = Math.round(amountUsdt * rate), fee = 2000, receive = subtotal - fee;
    const bank = s.banks.find(b => b.id === bankId) || s.banks.find(b => b.default) || s.banks[0];
    if (!bank) return { ok: false, error: 'Add a bank account first.' };
    w.balance = +(w.balance - amountUsdt).toFixed(2);
    const tx = {
      id: 'TXN-' + Math.floor(78000 + Math.random() * 900), type: 'cashout',
      desc: 'Cash out to ' + bank.name, detail: bank.name + ' ****' + bank.accountNumber.slice(-4),
      date: Date.now(), amount: 0, asset: 'NGN', fiat: '₦' + receive.toLocaleString(),
      status: 'completed', ref: 'FP-CO-' + Math.floor(50000 + Math.random() * 9000)
    };
    s.transactions.unshift(tx);
    s.notifications.unshift({ id: newId('ntf'), type: 'cashout_completed', title: 'Cash-out completed', body: '₦' + receive.toLocaleString() + ' has been sent to your ' + bank.name + ' ****' + bank.accountNumber.slice(-4) + ' account.', date: Date.now(), read: false });
    save();
    return { ok: true, tx, receive, fee, subtotal, bank };
  };

  API.localAddBankAccount = async function (data) {
    const s = load();
    const bank = {
      id: newId('bnk'), bank: data.bank, name: data.bank,
      bankCode: data.bankCode || null,
      accountNumber: data.accountNumber, accountName: data.accountName,
      verified: !!data.verified, default: s.banks.length === 0, addedAt: Date.now()
    };
    s.banks.push(bank); save();
    return { ok: true, bank };
  };

  API.localRemoveBankAccount = async function (id) {
    const s = load();
    const idx = s.banks.findIndex(b => b.id === id);
    if (idx === -1) return { ok: false, error: 'Bank account not found.' };
    const removed = s.banks.splice(idx, 1)[0];
    if (removed.default && s.banks[0]) s.banks[0].default = true;
    save(); return { ok: true };
  };

  API.localSetDefaultBank = async function (id) {
    const s = load();
    s.banks.forEach(b => b.default = b.id === id);
    save(); return { ok: true };
  };

  API.localOpenDispute = async function (orderId, reason) {
    const s = load();
    const o = s.orders.find(x => x.id === orderId);
    if (!o) return { ok: false, error: 'Order not found.' };
    o.status = 'disputed';
    const userName = API.currentUser() ? API.currentUser().name : 'You';
    const dispute = {
      id: 'DSP-' + Math.floor(2000 + Math.random() * 900), orderId, type: o.type,
      buyer: o.role === 'buyer' ? userName : o.counterparty.name,
      seller: o.role === 'seller' ? userName : o.counterparty.name,
      amount: o.amount, asset: 'USDT', fiat: '₦' + o.fiatAmount.toLocaleString(),
      reason, status: 'open', openedAt: Date.now(),
      evidence: [{ by: o.role, text: reason, at: Date.now() }]
    };
    s.disputes.unshift(dispute);
    s.notifications.unshift({ id: newId('ntf'), type: 'security_alert', title: 'Dispute opened', body: 'Dispute ' + dispute.id + ' opened for order ' + orderId + '. Our team will review within 24 hours.', date: Date.now(), read: false });
    save();
    return { ok: true, dispute };
  };

  API.localResolveDispute = async function (id, resolution) {
    const s = load();
    const d = s.disputes.find(x => x.id === id);
    if (!d) return { ok: false, error: 'Dispute not found.' };
    d.status = 'resolved'; d.resolution = resolution; d.resolvedAt = Date.now();
    const o = s.orders.find(x => x.id === d.orderId);
    if (o) o.status = 'completed';
    save();
    return { ok: true, dispute: d };
  };
})();
