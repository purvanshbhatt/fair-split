// Fair Split core: exact-cent splitting, balances, fewest-payments settle up, fair rent, share links. No DOM, no network.
(function (root) {
  // Split `total` cents in proportion to `weights` so the parts always add up to the total exactly.
  // Leftover cents go to the largest fractional parts, ties broken by list order (largest-remainder method).
  function apportion(total, weights) {
    const sum = weights.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) throw new Error('Nobody to split between');
    const raw = weights.map(w => total * w / sum), parts = raw.map(Math.floor);
    let left = total - parts.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left > 0) { parts[i]++; left--; } });
    return parts;
  }

  // What each person owes for one expense, in cents.
  function shares(e) {
    const s = e.split || { type: 'equal', among: [] };
    if (s.type === 'exact') {
      const sum = Object.values(s.exact).reduce((a, b) => a + b, 0);
      if (sum !== e.cents) throw new Error(`Exact amounts add up to ${(sum / 100).toFixed(2)}, not ${(e.cents / 100).toFixed(2)}`);
      return { ...s.exact };
    }
    const ids = s.type === 'shares' ? Object.keys(s.shares).filter(id => s.shares[id] > 0) : s.among;
    const parts = apportion(e.cents, ids.map(id => s.type === 'shares' ? s.shares[id] : 1));
    return Object.fromEntries(ids.map((id, i) => [id, parts[i]]));
  }

  // Positive balance = gets money back, negative = owes. Payments move money between two people.
  function balances(g) {
    const b = Object.fromEntries(g.people.map(p => [p.id, 0]));
    for (const e of g.expenses) {
      if (e.kind === 'payment') { b[e.payer] += e.cents; b[e.to] -= e.cents; continue; }
      b[e.payer] += e.cents;
      for (const [id, c] of Object.entries(shares(e))) b[id] -= c;
    }
    return b;
  }

  // Greedy: biggest debtor pays biggest creditor until everyone is square. At most n-1 payments.
  function settle(bal) {
    const debt = Object.entries(bal).filter(([, v]) => v < 0).map(([id, v]) => [id, -v]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const cred = Object.entries(bal).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const out = [];
    let i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      const amt = Math.min(debt[i][1], cred[j][1]);
      out.push({ from: debt[i][0], to: cred[j][0], cents: amt });
      debt[i][1] -= amt; cred[j][1] -= amt;
      if (!debt[i][1]) i++;
      if (!cred[j][1]) j++;
    }
    return out;
  }

  // Fair rent: a share of the rent pays for common space and is split equally; the rest follows room size,
  // with an optional premium per room (private bathroom, balcony) as a percentage of its size.
  function fairRent({ rentCents, commonPct, rooms }) {
    if (!(rentCents > 0)) throw new Error('Enter the total rent');
    if (!rooms.length) throw new Error('Add at least one room');
    if (rooms.some(r => !(r.area > 0))) throw new Error('Every room needs a size');
    const common = Math.round(rentCents * Math.min(Math.max(commonPct, 0), 100) / 100);
    const eq = apportion(common, rooms.map(() => 1));
    const priv = apportion(rentCents - common, rooms.map(r => r.area * (1 + (r.premium || 0) / 100)));
    return rooms.map((r, i) => ({ name: r.name, cents: eq[i] + priv[i] }));
  }

  // ---------- Share links: the group rides in the URL after #, which browsers never send to a server ----------
  const b64url = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
  async function encodeGroup(g) { return b64url(await pipe(new TextEncoder().encode(JSON.stringify(g)), new CompressionStream('deflate-raw'))); }
  async function decodeGroup(s) {
    let json;
    try { json = JSON.parse(new TextDecoder().decode(await pipe(unb64url(s), new DecompressionStream('deflate-raw')))); }
    catch { throw new Error('This share link is damaged or incomplete'); }
    return validateGroup(json);
  }

  // A shared link or backup comes from someone else, so check every field before using it.
  function validateGroup(g) {
    const fail = m => { throw new Error('This group is not valid: ' + m); };
    if (!g || typeof g !== 'object' || !Array.isArray(g.people) || !Array.isArray(g.expenses)) fail('missing people or expenses');
    if (g.people.length > 50 || g.expenses.length > 5000) fail('too large');
    const id = v => String(v).replace(/[^\w-]/g, '').slice(0, 24);
    const people = g.people.map(p => ({ id: id(p.id), name: String(p.name || '').trim().slice(0, 40) || fail('a person has no name') }));
    const ids = new Set(people.map(p => p.id));
    if (ids.size !== people.length) fail('duplicate people');
    const who = v => ids.has(id(v)) ? id(v) : fail('an expense names someone not in the group');
    const cents = v => Number.isInteger(v) && v >= 0 && v <= 1e10 ? v : fail('an amount is invalid');
    const expenses = g.expenses.map(e => {
      const base = { id: id(e.id) || Math.random().toString(36).slice(2, 10), desc: String(e.desc || '').slice(0, 80), cents: cents(e.cents), payer: who(e.payer), date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : '' };
      if (e.kind === 'payment') return { ...base, kind: 'payment', to: who(e.to) };
      const s = e.split || {};
      const split = s.type === 'shares' ? { type: 'shares', shares: Object.fromEntries(Object.entries(s.shares || {}).map(([k, v]) => [who(k), Math.max(0, Number(v) || 0)])) }
        : s.type === 'exact' ? { type: 'exact', exact: Object.fromEntries(Object.entries(s.exact || {}).map(([k, v]) => [who(k), cents(v)])) }
        : { type: 'equal', among: (s.among || []).map(who) };
      const out = { ...base, kind: 'expense', split };
      shares(out); // throws if the split does not add up
      return out;
    });
    return { name: String(g.name || 'Shared expenses').slice(0, 60), currency: /^[A-Z]{3}$/.test(g.currency) ? g.currency : 'USD', people, expenses };
  }

  const FS = { apportion, shares, balances, settle, fairRent, encodeGroup, decodeGroup, validateGroup };
  if (typeof module !== 'undefined') module.exports = FS; else root.FS = FS;
})(this);
