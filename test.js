// Run: node test.js
const assert = require('node:assert/strict');
const FS = require('./lib.js');

// Exact cents, always summing to the total
assert.deepEqual(FS.apportion(1000, [1, 1, 1]), [334, 333, 333]);
assert.deepEqual(FS.apportion(100, [2, 1]), [67, 33]);
assert.deepEqual(FS.apportion(5, [1, 1, 1, 1, 1, 1]), [1, 1, 1, 1, 1, 0]);
for (let t = 0; t < 200; t++) {
  const total = Math.floor(Math.random() * 1e6), w = Array.from({ length: 1 + (t % 7) }, () => Math.random() * 10 + 0.01);
  assert.equal(FS.apportion(total, w).reduce((a, b) => a + b, 0), total);
}
assert.throws(() => FS.apportion(100, []), /Nobody/);

const g = {
  name: 'Trip', currency: 'USD',
  people: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Chloe' }, { id: 'd', name: 'Dev' }],
  expenses: [
    { id: '1', desc: 'Apartment', cents: 48000, payer: 'a', split: { type: 'equal', among: ['a', 'b', 'c', 'd'] } },
    { id: '2', desc: 'Dinner', cents: 10000, payer: 'b', split: { type: 'shares', shares: { a: 1, b: 1, c: 2, d: 0 } } },
    { id: '3', desc: 'Taxi', cents: 3001, payer: 'c', split: { type: 'equal', among: ['b', 'c', 'd'] } },
    { id: '4', desc: 'Tickets', cents: 6000, payer: 'd', split: { type: 'exact', exact: { a: 1000, b: 2000, c: 3000 } } },
    { id: '5', desc: 'Ben paid Ana back', cents: 5000, payer: 'b', to: 'a', kind: 'payment' },
  ],
};
assert.deepEqual(FS.shares(g.expenses[2]), { b: 1001, c: 1000, d: 1000 });
const bal = FS.balances(g);
assert.equal(Object.values(bal).reduce((a, b) => a + b, 0), 0, 'balances must net to zero');
assert.deepEqual(bal, { a: 48000 - 12000 - 2500 - 1000 - 5000, b: 10000 - 12000 - 2500 - 1001 - 2000 + 5000, c: 3001 - 12000 - 5000 - 1000 - 3000, d: 6000 - 12000 - 1000 });

// Settling: at most n-1 payments and everyone ends at zero
const plan = FS.settle(bal);
assert.ok(plan.length <= 3);
const after = { ...bal };
for (const p of plan) { after[p.from] += p.cents; after[p.to] -= p.cents; assert.ok(p.cents > 0); }
assert.ok(Object.values(after).every(v => v === 0));
assert.deepEqual(FS.settle({ a: 0, b: 0 }), []);

// Exact split must match the total
assert.throws(() => FS.shares({ cents: 100, payer: 'a', split: { type: 'exact', exact: { a: 50, b: 40 } } }), /add up/);

// Fair rent sums to the rent and charges bigger rooms more
const rent = FS.fairRent({ rentCents: 300000, commonPct: 40, rooms: [{ name: 'Big', area: 200, premium: 10 }, { name: 'Mid', area: 150 }, { name: 'Small', area: 100 }] });
assert.equal(rent.reduce((a, r) => a + r.cents, 0), 300000);
assert.ok(rent[0].cents > rent[1].cents && rent[1].cents > rent[2].cents);
assert.equal(FS.fairRent({ rentCents: 300000, commonPct: 100, rooms: [{ name: 'A', area: 1 }, { name: 'B', area: 9 }] })[0].cents, 150000);
assert.throws(() => FS.fairRent({ rentCents: 1000, commonPct: 0, rooms: [{ name: 'A', area: 0 }] }), /size/);

// Share links round-trip, and hostile data is rejected or cleaned
(async () => {
  const link = await FS.encodeGroup(g);
  assert.match(link, /^[A-Za-z0-9_-]+$/);
  const back = await FS.decodeGroup(link);
  assert.deepEqual(FS.balances(back), bal);
  await assert.rejects(FS.decodeGroup('not-a-real-link'), /damaged/);
  assert.throws(() => FS.validateGroup({ people: [{ id: 'a', name: 'A' }], expenses: [{ cents: 100, payer: 'zz', split: { type: 'equal', among: ['a'] } }] }), /not in the group/);
  assert.throws(() => FS.validateGroup({ people: [{ id: 'a', name: 'A' }], expenses: [{ cents: -5, payer: 'a', split: { type: 'equal', among: ['a'] } }] }), /amount/);
  const clean = FS.validateGroup({ name: '<b>x</b>', people: [{ id: 'a"><img', name: '  Ana  ' }], expenses: [] });
  assert.equal(clean.people[0].id, 'aimg'); assert.equal(clean.people[0].name, 'Ana');
  console.log('all tests pass; share link for a 4-person, 5-expense group is', link.length, 'characters');
})();
