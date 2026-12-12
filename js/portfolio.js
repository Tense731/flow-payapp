window.Portfolio = (() => {
  // USD values are estimates only. Crypto amounts retain exact blockchain units.
  function value(atomic, decimals, quote, now = Date.now()) {
    if (!quote || !Number.isFinite(quote.usd) || quote.usd <= 0 || !Number.isFinite(quote.updatedAt) || now - quote.updatedAt > 300000 || quote.updatedAt > now + 60000) return null;
    const price = BigInt(quote.usd.toFixed(8).replace('.', ''));
    return BigInt(atomic) * price / (10n ** BigInt(decimals));
  }
  function dollars(amount) {
    const cents = (amount + 500000n) / 1000000n;
    const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '$' + whole + '.' + (cents % 100n).toString().padStart(2, '0');
  }
  function total(networks, balances, quotes, now = Date.now()) {
    let sum = 0n, available = 0;
    for (const n of networks) {
      const balance = balances[n.id];
      if (!balance?.ok) continue;
      const amount = BigInt(balance.atomic) === 0n ? 0n : value(balance.atomic, n.decimals, quotes[n.symbol], now);
      if (amount === null) continue;
      sum += amount; available++;
    }
    return { formatted: available ? dollars(sum) : 'Unavailable', available, complete: available === networks.length };
  }
  let cached, pending;
  async function prices() {
    if (cached && Date.now() - cached.fetchedAt < 60000) return cached;
    if (!pending) pending = fetch('/.netlify/functions/market-data', { signal: AbortSignal.timeout(9000) }).then(async response => {
      if (!response.ok) throw Error('Prices unavailable');
      const result = await response.json();
      if (result.currency !== 'USD' || !result.prices || !Number.isFinite(result.fetchedAt)) throw Error('Invalid price response');
      cached = result; return result;
    }).finally(() => { pending = null; });
    return pending;
  }
  return { value, dollars, total, prices };
})();
