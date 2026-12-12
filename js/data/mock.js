const MOCK = (() => {
  const now = Date.now();
  const H = 36e5, D = 24 * H;

  // Canonical asset catalog — every supported asset, its display
  // name and on-chain precision. Balances start at zero; users
  // fund their wallet by depositing crypto.
  const assetCatalog = [
    { symbol: 'USDT', name: 'Tether USD', decimals: 2, enabled: true },
    { symbol: 'USDC', name: 'USD Coin', decimals: 2, enabled: true },
    { symbol: 'BTC', name: 'Bitcoin', decimals: 6, enabled: true },
    { symbol: 'ETH', name: 'Ethereum', decimals: 4, enabled: true },
    { symbol: 'BNB', name: 'BNB', decimals: 4, enabled: true },
    { symbol: 'SOL', name: 'Solana', decimals: 4, enabled: true },
    { symbol: 'XRP', name: 'XRP', decimals: 4, enabled: true },
    { symbol: 'ADA', name: 'Cardano', decimals: 4, enabled: true },
    { symbol: 'DOGE', name: 'Dogecoin', decimals: 4, enabled: true },
    { symbol: 'TRX', name: 'TRON', decimals: 4, enabled: true }
  ];

  const randHex = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
    return s;
  };

  // Fresh, empty wallet for a new signup — real structure, zero balances.
  const emptyWallet = () => ({
    address: '',
    network: 'Base',
    chainId: 8453,
    assets: Object.fromEntries(assetCatalog.map(a => [a.symbol, { balance: 0, usdValue: 0, decimals: a.decimals, enabled: a.enabled }]))
  });

  const emptySecurity = () => ({ sessions: [], loginHistory: [], connectedWallets: [] });

  // Nigerian banks with CBN NUBAN codes (used for account verification).
  const bankDirectory = [
    { name: 'Access Bank', code: '044' },
    { name: 'Ecobank Nigeria', code: '050' },
    { name: 'Fidelity Bank', code: '070' },
    { name: 'First Bank of Nigeria', code: '011' },
    { name: 'First City Monument Bank', code: '214' },
    { name: 'Globus Bank', code: '00103' },
    { name: 'Guaranty Trust Bank', code: '058' },
    { name: 'Jaiz Bank', code: '301' },
    { name: 'Keystone Bank', code: '082' },
    { name: 'Kuda Bank', code: '50211' },
    { name: 'Lotus Bank', code: '303' },
    { name: 'Moniepoint', code: '50515' },
    { name: 'PalmPay', code: '999991' },
    { name: 'Providus Bank', code: '101' },
    { name: 'Stanbic IBTC Bank', code: '221' },
    { name: 'Sterling Bank', code: '232' },
    { name: 'Union Bank of Nigeria', code: '032' },
    { name: 'United Bank for Africa', code: '033' },
    { name: 'Wema Bank', code: '035' },
    { name: 'Zenith Bank', code: '057' }
  ];

  const user = {
    id: 'usr_10293',
    firstName: 'Bamise',
    name: 'Bamise Okafor',
    email: 'bamise.okafor@mail.com',
    phone: '+234 803 444 2211',
    kycLevel: 2,
    kycStatus: 'verified',
    country: 'Nigeria',
    createdAt: now - 214 * D
  };

  const wallet = {
    address: '0x7aF3b9c1D2e4A6f80B3c5D7e9A1F2b4C6d8E0a91',
    network: 'Base',
    chainId: 8453,
    assets: {
      USDT: { balance: 1450.00, usdValue: 1450.00, decimals: 2, enabled: true },
      USDC: { balance: 500.00, usdValue: 500.00, decimals: 2, enabled: true },
      ETH: { balance: 2.083, usdValue: 500.82, decimals: 4, enabled: true },
      BTC: { balance: 0, usdValue: 0, decimals: 6, enabled: false }
    }
  };

  const portfolioHistory = [2280,2312,2295,2340,2318,2366,2390,2372,2405,2388,2420,2445,2412,2458,2470,2440,2462,2490,2475,2502,2468,2495,2518,2490,2525,2508,2540,2515,2560,2450.82];

  const offers = [
    { id:'of_01', side:'sell', name:'Chidi E.', avatar:'CE', verified:true, completion:98.7, trades:1245, rate:1520, available:5000, min:10000, max:5000000, payment:'Bank Transfer', online:true, location:'Lagos' },
    { id:'of_02', side:'sell', name:'Amina S.', avatar:'AS', verified:true, completion:97.2, trades:834, rate:1515, available:2500, min:5000, max:2000000, payment:'Bank Transfer', online:true, location:'Abuja' },
    { id:'of_03', side:'sell', name:'Tunde B.', avatar:'TB', verified:true, completion:99.1, trades:2103, rate:1528, available:8000, min:50000, max:10000000, payment:'Bank Transfer', online:true, location:'Ibadan' },
    { id:'of_04', side:'sell', name:'Ngozi A.', avatar:'NA', verified:false, completion:96.4, trades:412, rate:1505, available:1200, min:10000, max:1000000, payment:'Bank Transfer', online:false, location:'Port Harcourt' },
    { id:'of_05', side:'sell', name:'Emeka J.', avatar:'EJ', verified:true, completion:98.0, trades:976, rate:1522, available:3400, min:20000, max:4000000, payment:'Opay', online:true, location:'Lagos' },
    { id:'of_06', side:'sell', name:'Fatima K.', avatar:'FK', verified:true, completion:97.8, trades:655, rate:1518, available:4100, min:15000, max:3000000, payment:'Bank Transfer', online:true, location:'Kano' },
    { id:'of_07', side:'sell', name:'Ibrahim O.', avatar:'IO', verified:false, completion:95.9, trades:287, rate:1510, available:900, min:10000, max:800000, payment:'PalmPay', online:true, location:'Kaduna' },
    { id:'of_08', side:'sell', name:'Sandra M.', avatar:'SM', verified:true, completion:98.9, trades:1530, rate:1531, available:6200, min:100000, max:8000000, payment:'Moniepoint', online:true, location:'Lagos' },
    { id:'of_09', side:'buy', name:'Chidi E.', avatar:'CE', verified:true, completion:98.7, trades:1245, rate:1505, available:5000, min:10000, max:5000000, payment:'Bank Transfer', online:true, location:'Lagos' },
    { id:'of_10', side:'buy', name:'Tunde B.', avatar:'TB', verified:true, completion:99.1, trades:2103, rate:1512, available:7200, min:50000, max:9000000, payment:'Bank Transfer', online:true, location:'Ibadan' },
    { id:'of_11', side:'buy', name:'Sandra M.', avatar:'SM', verified:true, completion:98.9, trades:1530, rate:1508, available:4800, min:100000, max:7000000, payment:'Moniepoint', online:true, location:'Lagos' },
    { id:'of_12', side:'buy', name:'Emeka J.', avatar:'EJ', verified:true, completion:98.0, trades:976, rate:1498, available:2900, min:20000, max:3500000, payment:'Opay', online:true, location:'Lagos' },
    { id:'of_13', side:'buy', name:'Fatima K.', avatar:'FK', verified:true, completion:97.8, trades:655, rate:1500, available:3600, min:15000, max:2800000, payment:'Bank Transfer', online:true, location:'Kano' },
    { id:'of_14', side:'buy', name:'Ngozi A.', avatar:'NA', verified:false, completion:96.4, trades:412, rate:1492, available:1100, min:10000, max:900000, payment:'PalmPay', online:false, location:'Port Harcourt' }
  ];

  const transactions = [
    { id:'TXN-78234', type:'receive', desc:'Received 150 USDT', detail:'From 0x8B2e…9F4c', date: now - 2*H, amount:150, asset:'USDT', fiat:'₦228,000', status:'completed', hash:'0x4d8f2a91c3e7b5d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c8e0b2d4' },
    { id:'TXN-78231', type:'send', desc:'Sent 50 USDT', detail:'To 0x3C1d…7A9e', date: now - 7*H, amount:-50, asset:'USDT', fiat:'₦76,000', status:'completed', hash:'0x9b1c3d5e7f9a1b3c5d7e9f1a3b5c7d9e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c' },
    { id:'TXN-78226', type:'p2p_sell', desc:'Sold 200 USDT via P2P', detail:'Order FP-ORD-90331 · GTBank ****1234', date: now - 11*H, amount:-200, asset:'USDT', fiat:'₦302,000', status:'completed' },
    { id:'TXN-78219', type:'cashout', desc:'Cash out to GTBank', detail:'GTBank ****1234', date: now - 26*H, amount:0, asset:'NGN', fiat:'₦304,000', status:'completed', ref:'FP-CO-55210' },
    { id:'TXN-78210', type:'p2p_buy', desc:'Bought 100 USDT via P2P', detail:'Order FP-ORD-90298 · Bank Transfer', date: now - 1*D - 3*H, amount:100, asset:'USDT', fiat:'₦152,000', status:'completed' },
    { id:'TXN-78201', type:'deposit', desc:'Deposit from MetaMask', detail:'0x7aF3…a91', date: now - 2*D, amount:300, asset:'USDT', fiat:'₦456,000', status:'completed', hash:'0x2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4' },
    { id:'TXN-78190', type:'receive', desc:'Received 75 USDT', detail:'From 0xD4e6…2B8f', date: now - 3*D, amount:75, asset:'USDT', fiat:'₦114,000', status:'completed', hash:'0x6c8e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c8e' },
    { id:'TXN-78177', type:'withdrawal', desc:'Withdrawal to 0x3C1d…7A9e', detail:'Ethereum network', date: now - 4*D, amount:-40, asset:'USDT', fiat:'₦60,800', status:'failed', hash:'0x8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a' },
    { id:'TXN-78165', type:'cashout', desc:'Cash out to Access Bank', detail:'Access Bank ****5678', date: now - 5*D, amount:0, asset:'NGN', fiat:'₦150,000', status:'completed', ref:'FP-CO-54877' },
    { id:'TXN-78150', type:'p2p_buy', desc:'Bought 250 USDT via P2P', detail:'Order FP-ORD-90241 · Bank Transfer', date: now - 6*D, amount:250, asset:'USDT', fiat:'₦377,500', status:'completed' },
    { id:'TXN-78133', type:'send', desc:'Sent 25 USDT', detail:'To 0x9F1a…5C3d', date: now - 8*D, amount:-25, asset:'USDT', fiat:'₦38,000', status:'completed', hash:'0x1b3d5e7f9a1b3c5d7e9f1a3b5c7d9e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c3' },
    { id:'TXN-78118', type:'deposit', desc:'Deposit from MetaMask', detail:'0x7aF3…a91', date: now - 10*D, amount:500, asset:'USDT', fiat:'₦760,000', status:'completed', hash:'0x5d7f9a1b3c5d7e9f1a3b5c7d9e1f3a5b7c9d1e3f5a7b9c1d3e5f7a9b1c3d5e7' }
  ];

  const orders = [
    { id:'FP-ORD-90342', type:'buy', role:'buyer', counterparty:{name:'Tunde B.', completion:99.1, trades:2103, verified:true}, asset:'USDT', rate:1528, amount:100, fiatAmount:152800, fee:2000, payout:150800, paymentMethod:'Bank Transfer', bankRef:'GTBank ****1234', status:'payment_pending', createdAt: now - 9*60e3, expiresAt: now + 14*60e3, timeline:['created','crypto_locked','payment_pending'] },
    { id:'FP-ORD-90331', type:'sell', role:'seller', counterparty:{name:'Sandra M.', completion:98.9, trades:1530, verified:true}, asset:'USDT', rate:1508, amount:200, fiatAmount:301600, fee:2000, payout:299600, paymentMethod:'Moniepoint', bankRef:'Moniepoint ****9012', status:'completed', createdAt: now - 11*H, expiresAt: now - 10*H, timeline:['created','crypto_locked','payment_pending','payment_sent','payment_confirmed','crypto_released','completed'] },
    { id:'FP-ORD-90298', type:'buy', role:'buyer', counterparty:{name:'Chidi E.', completion:98.7, trades:1245, verified:true}, asset:'USDT', rate:1520, amount:100, fiatAmount:152000, fee:2000, payout:150000, paymentMethod:'Bank Transfer', bankRef:'GTBank ****1234', status:'completed', createdAt: now - 1*D - 3*H, expiresAt: now - 1*D - 2*H, timeline:['created','crypto_locked','payment_pending','payment_sent','payment_confirmed','crypto_released','completed'] },
    { id:'FP-ORD-90356', type:'sell', role:'seller', counterparty:{name:'Emeka J.', completion:98.0, trades:976, verified:true}, asset:'USDT', rate:1498, amount:50, fiatAmount:74900, fee:2000, payout:72900, paymentMethod:'Opay', bankRef:'Opay ****3345', status:'crypto_locked', createdAt: now - 22*60e3, expiresAt: now + 12*60e3, timeline:['created','crypto_locked'] }
  ];

  const notifications = [
    { id:'ntf_01', type:'cashout_completed', title:'Cash-out completed', body:'₦304,000 has been sent to your GTBank ****1234 account.', date: now - 2*H, read:false },
    { id:'ntf_02', type:'order_created', title:'P2P order created', body:'Order FP-ORD-90342 · Buy 100 USDT at ₦1,528/USDT.', date: now - 9*60e3, read:false },
    { id:'ntf_03', type:'crypto_locked', title:'Crypto locked in escrow', body:'100 USDT locked by the seller for order FP-ORD-90342.', date: now - 8*60e3, read:false },
    { id:'ntf_04', type:'payment_received', title:'Payment received', body:'You received ₦299,600 from Sandra M. for order FP-ORD-90331.', date: now - 11*H, read:true },
    { id:'ntf_05', type:'crypto_released', title:'Crypto released', body:'200 USDT released to Sandra M. · Order FP-ORD-90331 completed.', date: now - 10*H, read:true },
    { id:'ntf_06', type:'security_alert', title:'Security alert', body:'New login detected on Chrome · Lagos, NG. If this wasn\'t you, secure your account.', date: now - 1*D, read:true },
    { id:'ntf_07', type:'new_login', title:'New login', body:'Your account was signed in on Safari · iPhone · Lagos, NG.', date: now - 1*D - 4*H, read:true },
    { id:'ntf_08', type:'cashout_initiated', title:'Cash-out initiated', body:'₦150,000 cash-out to Access Bank ****5678 is being processed.', date: now - 5*D, read:true },
    { id:'ntf_09', type:'payment_confirmed', title:'Payment confirmed', body:'Your bank transfer for order FP-ORD-90298 was confirmed by the seller.', date: now - 1*D - 2*H, read:true },
    { id:'ntf_10', type:'crypto_locked', title:'Crypto locked in escrow', body:'250 USDT locked for order FP-ORD-90241.', date: now - 6*D, read:true }
  ];

  const banks = [
    { id:'bnk_01', bank:'GTBank', name:'GTBank', accountNumber:'0123456789', accountName:'Bamise Okafor', verified:true, default:true, addedAt: now - 200*D },
    { id:'bnk_02', bank:'Access Bank', name:'Access Bank', accountNumber:'0987654321', accountName:'Bamise Okafor', verified:true, default:false, addedAt: now - 90*D }
  ];

  const bankList = ['GTBank','Zenith Bank','Access Bank','FirstBank','UBA','Fidelity Bank','Union Bank','Keystone Bank','Wema Bank','Providus Bank','Moniepoint','Opay','PalmPay','Kuda'];

  const sessions = [
    { id:'ses_01', device:'Chrome on Windows', ip:'197.210.x.x', location:'Lagos, NG', current:true, lastActive: now },
    { id:'ses_02', device:'Safari on iPhone', ip:'105.112.x.x', location:'Lagos, NG', current:false, lastActive: now - 2*D },
    { id:'ses_03', device:'Chrome on Android', ip:'196.201.x.x', location:'Abuja, NG', current:false, lastActive: now - 5*D }
  ];

  const loginHistory = [
    { date: now - 3*60e3, device:'Chrome on Windows', location:'Lagos, NG', result:'Success' },
    { date: now - 2*D, device:'Safari on iPhone', location:'Lagos, NG', result:'Success' },
    { date: now - 5*D, device:'Chrome on Android', location:'Abuja, NG', result:'Success' },
    { date: now - 7*D, device:'Firefox on macOS', location:'London, UK', result:'Blocked' },
    { date: now - 12*D, device:'Chrome on Windows', location:'Lagos, NG', result:'Success' }
  ];

  const connectedWallets = [
    { id:'wlt_01', name:'MetaMask', address:'0x7aF3b9c1D2e4A6f80B3c5D7e9A1F2b4C6d8E0a91', network:'Base', connected:true, device:'This device' },
    { id:'wlt_02', name:'Trust Wallet', address:'0x2B8c4e6a0d2f4b6c8e0a2c4e6b8d0f2a4c6e8b0d', network:'Ethereum', connected:false, device:'iPhone' }
  ];

  const disputes = [
    { id:'DSP-2041', orderId:'FP-ORD-90342', type:'buy', buyer:'Bamise Okafor', seller:'Tunde B.', amount:100, asset:'USDT', fiat:'₦152,800', reason:'Seller has not confirmed payment after 45 minutes', status:'open', openedAt: now - 40*60e3, evidence:[{by:'buyer', text:'I sent the bank transfer 45 minutes ago. Reference: TRF-88214.', at: now - 40*60e3},{by:'seller', text:'I have not received any alert from my bank.', at: now - 22*60e3}] },
    { id:'DSP-2038', orderId:'FP-ORD-90310', type:'sell', buyer:'Chidi E.', seller:'Amina S.', amount:350, asset:'USDT', fiat:'₦526,750', reason:'Buyer claims partial payment was sent', status:'under_review', openedAt: now - 5*H, evidence:[{by:'buyer', text:'Sent ₦500,000 instead of ₦526,750 by mistake.', at: now - 5*H},{by:'seller', text:'Only ₦500,000 received. Waiting for balance before release.', at: now - 4*H - 40*60e3}] },
    { id:'DSP-2031', orderId:'FP-ORD-90188', type:'buy', buyer:'Ngozi A.', seller:'Bamise Okafor', amount:80, asset:'USDT', fiat:'₦121,600', reason:'Payment reference mismatch', status:'resolved', openedAt: now - 3*D, resolvedAt: now - 3*D + 2*H, resolution:'Payment verified via bank reference. Crypto released to buyer.', evidence:[{by:'buyer', text:'Used wrong reference number on transfer.', at: now - 3*D}] }
  ];

  const users = [
    { id:'usr_10293', name:'Bamise Okafor', email:'bamise.okafor@mail.com', joined: now - 214*D, kyc:'Level 2', volume:'$48,210', orders:184, status:'active', risk:12 },
    { id:'usr_20418', name:'Chidi Eze', email:'chidi.eze@mail.com', joined: now - 180*D, kyc:'Level 2', volume:'$112,840', orders:542, status:'active', risk:8 },
    { id:'usr_20771', name:'Amina Shehu', email:'amina.s@mail.com', joined: now - 96*D, kyc:'Level 1', volume:'$18,420', orders:96, status:'active', risk:22 },
    { id:'usr_21004', name:'Tunde Bakare', email:'tunde.b@mail.com', joined: now - 320*D, kyc:'Level 3', volume:'$268,900', orders:1021, status:'active', risk:15 },
    { id:'usr_21560', name:'Ngozi Adeyemi', email:'ngozi.a@mail.com', joined: now - 45*D, kyc:'Level 1', volume:'$3,180', orders:12, status:'active', risk:41 },
    { id:'usr_21892', name:'Emeka John', email:'emeka.j@mail.com', joined: now - 150*D, kyc:'Level 2', volume:'$74,650', orders:288, status:'active', risk:9 },
    { id:'usr_22117', name:'Fatima Kaur', email:'fatima.k@mail.com', joined: now - 68*D, kyc:'Level 2', volume:'$29,740', orders:132, status:'active', risk:18 },
    { id:'usr_22450', name:'Ibrahim Okafor', email:'ibrahim.o@mail.com', joined: now - 12*D, kyc:'Level 0', volume:'$890', orders:3, status:'active', risk:67 },
    { id:'usr_22601', name:'Sandra Mensah', email:'sandra.m@mail.com', joined: now - 410*D, kyc:'Level 3', volume:'$402,150', orders:1530, status:'active', risk:6 },
    { id:'usr_22910', name:'Victor Chukwu', email:'victor.c@mail.com', joined: now - 240*D, kyc:'Level 2', volume:'$91,320', orders:341, status:'suspended', risk:78 }
  ];

  const fraudAlerts = [
    { id:'frd_01', userId:'usr_22450', user:'Ibrahim Okafor', score:67, level:'high', time: now - 18*60e3, indicators:['New device','Unusual amount','Rapid account changes'], note:'First transaction above $500 within 12 days of signup. Device changed 3 times in 24h.' },
    { id:'frd_02', userId:'usr_22910', user:'Victor Chukwu', score:91, level:'high', time: now - 3*H, indicators:['Transaction velocity','Multiple failed attempts','Suspicious login'], note:'14 cash-out attempts in 2 hours, 9 failed bank verifications, login from 2 countries within 30 minutes.' },
    { id:'frd_03', userId:'usr_21560', user:'Ngozi Adeyemi', score:44, level:'medium', time: now - 7*H, indicators:['Unusual amount','New device'], note:'Single P2P purchase 6x larger than 90-day average. Review recommended before release.' },
    { id:'frd_04', userId:'usr_20771', user:'Amina Shehu', score:28, level:'low', time: now - 1*D, indicators:['Unusual wallet activity'], note:'First interaction with a wallet previously flagged by a counterparty dispute. No pattern match.' },
    { id:'frd_05', userId:'usr_20418', user:'Chidi Eze', score:12, level:'low', time: now - 2*D, indicators:['Transaction velocity'], note:'Higher than usual daily trade count during market hours. Consistent with historical behavior.' }
  ];

  const adminStats = {
    totalUsers: 48213, activeUsers: 12847, tradingVolume: 4280000, p2pVolume: 1900000000, transactions: 184302, ngnVolume: 6400000000, pendingOrders: 214, disputes: 17, revenue: 128400,
    volumeHistory: [38,42,40,46,44,52,49,55,58,54,61,57],
    ngnHistory: [5.1,5.4,5.2,5.8,5.6,6.0,5.9,6.2,6.5,6.3,6.7,6.4]
  };

  return { user, wallet, portfolioHistory, offers, transactions, orders, notifications, banks, bankList, sessions, loginHistory, connectedWallets, disputes, users, fraudAlerts, adminStats, assetCatalog, emptyWallet, emptySecurity, bankDirectory, randHex };
})();
