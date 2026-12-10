{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10); };
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'JPY', 'AED', 'SGD', 'CHF', 'SEK', 'NZD', 'MXN', 'BRL', 'ZAR'];
for (const id of ['#g-cur', '#r-cur']) $(id).innerHTML = CURRENCIES.map(c => `<option>${c}</option>`).join('');
const KEY = 'fair-split-v1';
const toCents = v => { const n = Number(String(v).replace(/[^\d.,-]/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };

const EXAMPLE = () => ({ id: uid(), example: true, name: 'Lisbon trip', currency: 'EUR',
  people: [{ id: 'p1', name: 'Ana' }, { id: 'p2', name: 'Ben' }, { id: 'p3', name: 'Chloe' }, { id: 'p4', name: 'Dev' }],
  expenses: [
    { id: 'x1', kind: 'expense', desc: 'Apartment, 3 nights', cents: 48000, payer: 'p1', date: today(), split: { type: 'equal', among: ['p1', 'p2', 'p3', 'p4'] } },
    { id: 'x2', kind: 'expense', desc: 'Seafood dinner', cents: 18650, payer: 'p2', date: today(), split: { type: 'equal', among: ['p1', 'p2', 'p3', 'p4'] } },
    { id: 'x3', kind: 'expense', desc: 'Airport taxi', cents: 3200, payer: 'p3', date: today(), split: { type: 'equal', among: ['p2', 'p3', 'p4'] } },
    { id: 'x4', kind: 'expense', desc: 'Tram day passes', cents: 2560, payer: 'p4', date: today(), split: { type: 'shares', shares: { p1: 1, p2: 1, p3: 1, p4: 1 } } },
  ] });

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
if (!state || !Array.isArray(state.groups) || !state.groups.length) state = { active: 0, groups: [EXAMPLE()] };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } };
const G = () => state.groups[state.active] || state.groups[0];
const money = c => new Intl.NumberFormat(undefined, { style: 'currency', currency: G().currency }).format(c / 100);
const nameOf = id => (G().people.find(p => p.id === id) || { name: '?' }).name;
let splitType = 'equal', editing = null;

// ---------- Split expenses ----------
function renderGroup() {
  const g = G();
  $('#g-select').innerHTML = state.groups.map((x, i) => `<option value="${i}"${i === state.active ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  $('#g-name').value = g.name; $('#g-cur').value = g.currency;
  $('#people').innerHTML = g.people.map(p => `<li>${esc(p.name)}<button type="button" data-rm="${p.id}" aria-label="Remove ${esc(p.name)}">×</button></li>`).join('') || '<li class="empty">Add the people in this group.</li>';
  $('#e-payer').innerHTML = g.people.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  renderWho(); renderBoard(); renderList();
  $('#ex-note').textContent = g.example ? 'Made-up example. Start your own with New group.' : '';
}
function renderWho(prefill) {
  const g = G();
  for (const b of document.querySelectorAll('.split-type button')) b.setAttribute('aria-pressed', String(b.dataset.split === splitType));
  $('#e-who').innerHTML = g.people.map(p => {
    if (splitType === 'equal') return `<label class="pick"><input type="checkbox" value="${p.id}" ${!prefill || prefill.among.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`;
    const v = prefill ? (splitType === 'shares' ? prefill.shares[p.id] || 0 : ((prefill.exact[p.id] || 0) / 100).toFixed(2)) : (splitType === 'shares' ? 1 : '');
    return `<label class="pick num-in">${esc(p.name)}<input class="in" inputmode="decimal" data-id="${p.id}" value="${v}" aria-label="${splitType === 'shares' ? 'Shares' : 'Amount'} for ${esc(p.name)}"></label>`;
  }).join('');
}
function renderBoard() {
  const g = G();
  let bal;
  try { bal = FS.balances(g); } catch { bal = Object.fromEntries(g.people.map(p => [p.id, 0])); }
  $('#total').textContent = money(g.expenses.filter(e => e.kind !== 'payment').reduce((t, e) => t + e.cents, 0));
  const max = Math.max(1, ...Object.values(bal).map(Math.abs));
  $('#bars').innerHTML = g.people.map(p => {
    const v = bal[p.id] || 0, w = Math.abs(v) / max * 50;
    return `<li><span class="who-n">${esc(p.name)}</span><span class="track"><i class="${v < 0 ? 'neg' : 'pos'}" style="width:${w}%;${v < 0 ? `right:50%` : 'left:50%'}"></i></span><span class="amt num ${v < 0 ? 'neg' : v > 0 ? 'pos' : ''}">${v > 0 ? 'gets back ' : v < 0 ? 'owes ' : 'square '}${v ? money(Math.abs(v)) : ''}</span></li>`;
  }).join('') || '<li class="empty">No one yet.</li>';
  const plan = FS.settle(bal);
  $('#plan').innerHTML = plan.length ? plan.map((t, i) => `<li><span><b>${esc(nameOf(t.from))}</b> pays <b>${esc(nameOf(t.to))}</b></span><span class="num">${money(t.cents)}</span><button class="btn small" type="button" data-paid="${i}">Mark paid</button></li>`).join('')
    : '<li class="empty">Everyone is square.</li>';
  $('#plan').dataset.plan = JSON.stringify(plan);
}
function renderList() {
  const g = G();
  const desc = e => e.kind === 'payment' ? `${esc(nameOf(e.payer))} paid ${esc(nameOf(e.to))}` : esc(e.desc);
  const how = e => e.kind === 'payment' ? 'Payment' : e.split.type === 'equal' ? (e.split.among.length === g.people.length ? 'Everyone' : e.split.among.map(nameOf).map(esc).join(', ')) : e.split.type === 'shares' ? 'By shares' : 'Exact amounts';
  $('#list').innerHTML = g.expenses.length ? `<thead><tr><th>What</th><th>Paid by</th><th>Split</th><th class="num">Amount</th><th></th></tr></thead><tbody>${g.expenses.slice().reverse().map(e => `<tr class="${e.kind === 'payment' ? 'pay' : ''}"><td><strong>${desc(e)}</strong></td><td>${esc(nameOf(e.payer))}</td><td class="note">${how(e)}</td><td class="num">${money(e.cents)}</td><td class="acts">${e.kind === 'payment' ? '' : `<button class="btn small" data-edit="${e.id}">Edit</button>`}<button class="btn small" data-del="${e.id}">Delete</button></td></tr>`).join('')}</tbody>`
    : '<tbody><tr><td class="empty">No expenses yet. Add the first one above.</td></tr></tbody>';
}
const commit = () => { delete G().example; save(); renderGroup(); };

$('#g-select').addEventListener('change', e => { state.active = +e.target.value; save(); resetExpense(); renderGroup(); });
$('#g-name').addEventListener('change', e => { G().name = e.target.value.trim().slice(0, 60) || 'Untitled group'; commit(); });
$('#g-cur').addEventListener('change', e => { G().currency = e.target.value; commit(); });
$('#g-new').addEventListener('click', () => {
  state.groups = state.groups.filter(g => !g.example);
  state.groups.push({ id: uid(), name: 'New group', currency: G() ? G().currency : 'USD', people: [], expenses: [] });
  state.active = state.groups.length - 1; save(); resetExpense(); renderGroup(); $('#p-name').focus();
});
$('#p-form').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#p-name').value.trim().slice(0, 40); if (!n) return;
  G().people.push({ id: uid(), name: n }); $('#p-name').value = ''; commit(); $('#p-name').focus();
});
$('#people').addEventListener('click', e => {
  const id = e.target.dataset && e.target.dataset.rm; if (!id) return;
  const used = G().expenses.some(x => x.payer === id || x.to === id || (x.split && (x.split.among || []).includes(id)) || (x.split && ((x.split.shares || {})[id] || (x.split.exact || {})[id])));
  if (used) { showErr(`${nameOf(id)} is in some expenses. Delete or edit those first.`); return; }
  G().people = G().people.filter(p => p.id !== id); commit();
});
for (const b of document.querySelectorAll('.split-type button')) b.addEventListener('click', () => { splitType = b.dataset.split; renderWho(); });

function showErr(m) { const p = $('#e-err'); p.textContent = m; p.hidden = !m; }
function resetExpense() { editing = null; $('#e-form').reset(); $('#e-date').value = today(); splitType = 'equal'; $('#e-title').textContent = 'Add an expense'; $('#e-save').textContent = 'Add expense'; $('#e-cancel').hidden = true; showErr(''); }
$('#e-cancel').addEventListener('click', () => { resetExpense(); renderWho(); });
$('#e-form').addEventListener('submit', e => {
  e.preventDefault(); showErr('');
  const g = G(), cents = toCents($('#e-amt').value);
  if (g.people.length < 2) return showErr('Add at least two people first.');
  if (!(cents > 0)) return showErr('Enter the amount, for example 24.50.');
  let split;
  if (splitType === 'equal') {
    const among = [...document.querySelectorAll('#e-who input:checked')].map(i => i.value);
    if (!among.length) return showErr('Tick at least one person to split with.');
    split = { type: 'equal', among };
  } else {
    const vals = Object.fromEntries([...document.querySelectorAll('#e-who input')].map(i => [i.dataset.id, splitType === 'shares' ? Math.max(0, Number(i.value) || 0) : toCents(i.value || 0)]));
    if (splitType === 'shares' && !Object.values(vals).some(v => v > 0)) return showErr('Give at least one person a share.');
    if (splitType === 'exact' && Object.values(vals).some(v => !(v >= 0))) return showErr('Check the exact amounts.');
    split = splitType === 'shares' ? { type: 'shares', shares: vals } : { type: 'exact', exact: vals };
  }
  const x = { id: editing || uid(), kind: 'expense', desc: $('#e-desc').value.trim().slice(0, 80) || 'Expense', cents, payer: $('#e-payer').value, date: $('#e-date').value, split };
  try { FS.shares(x); } catch (err) { return showErr(err.message); }
  g.expenses = editing ? g.expenses.map(y => y.id === editing ? x : y) : [...g.expenses, x];
  resetExpense(); commit(); $('#e-desc').focus();
});
$('#list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = G();
  if (b.dataset.del) {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete?'; return; }
    g.expenses = g.expenses.filter(x => x.id !== b.dataset.del); if (editing === b.dataset.del) resetExpense(); commit(); return;
  }
  const x = g.expenses.find(y => y.id === b.dataset.edit); if (!x) return;
  editing = x.id; splitType = x.split.type;
  $('#e-desc').value = x.desc; $('#e-amt').value = (x.cents / 100).toFixed(2); $('#e-payer').value = x.payer; $('#e-date').value = x.date || today();
  $('#e-title').textContent = 'Edit expense'; $('#e-save').textContent = 'Save changes'; $('#e-cancel').hidden = false;
  renderWho({ among: [], shares: {}, exact: {}, ...x.split }); $('#e-form').scrollIntoView({ block: 'center' });
});
$('#plan').addEventListener('click', e => {
  const i = e.target.dataset && e.target.dataset.paid; if (i == null) return;
  const t = JSON.parse($('#plan').dataset.plan)[+i];
  G().expenses.push({ id: uid(), kind: 'payment', desc: '', cents: t.cents, payer: t.from, to: t.to, date: today() }); commit();
});

// ---------- Share links ----------
$('#g-share').addEventListener('click', async () => {
  const out = $('#share-out'), g = G();
  const link = location.origin + location.pathname + '#g=' + await FS.encodeGroup({ name: g.name, currency: g.currency, people: g.people, expenses: g.expenses });
  out.hidden = false;
  out.innerHTML = '<label class="f">Send this link to the group. The expenses are inside the link itself, so nothing is stored online.<input class="in" readonly id="share-link"></label><div class="row"><button class="btn small" type="button" id="share-copy">Copy link</button><span class="note" id="share-len"></span></div>';
  $('#share-link').value = link;
  $('#share-len').textContent = link.length > 8000 ? 'This group is large; some chat apps cut very long links.' : '';
  const copy = async () => { try { await navigator.clipboard.writeText(link); $('#share-copy').textContent = 'Copied'; } catch { $('#share-link').select(); $('#share-copy').textContent = 'Select and copy it'; } };
  $('#share-copy').addEventListener('click', copy); copy();
});
async function openShared() {
  const m = location.hash.match(/^#g=([A-Za-z0-9_-]+)$/); if (!m) return;
  const card = $('#import-card');
  try {
    const g = await FS.decodeGroup(m[1]);
    card.hidden = false;
    card.innerHTML = `<p><strong>Someone shared "${esc(g.name)}" with you:</strong> ${g.people.length} people and ${g.expenses.length} entries.</p><div class="row"><button class="btn pri" type="button" id="imp-yes">Open it</button><button class="btn" type="button" id="imp-no">Not now</button></div>`;
    $('#imp-yes').addEventListener('click', () => {
      state.groups = state.groups.filter(x => !x.example);
      state.groups.push({ id: uid(), ...g }); state.active = state.groups.length - 1;
      save(); card.hidden = true; history.replaceState(null, '', location.pathname); setTab('split'); renderGroup();
    });
    $('#imp-no').addEventListener('click', () => { card.hidden = true; history.replaceState(null, '', location.pathname); });
  } catch (err) { card.hidden = false; card.innerHTML = ''; const p = document.createElement('p'); p.className = 'warn'; p.textContent = err.message; card.append(p); }
}

// ---------- Fair rent ----------
let rooms = [{ name: 'Big bedroom', area: 180, premium: 10 }, { name: 'Middle bedroom', area: 140, premium: 0 }, { name: 'Small bedroom', area: 110, premium: 0 }];
function renderRooms() {
  $('#rooms').innerHTML = rooms.map((r, i) => `<tr><td><input class="in" data-i="${i}" data-k="name" value="${esc(r.name)}" aria-label="Bedroom name"></td><td><input class="in" data-i="${i}" data-k="area" inputmode="decimal" value="${r.area}" aria-label="Size of ${esc(r.name)}"></td><td><input class="in" data-i="${i}" data-k="premium" inputmode="decimal" value="${r.premium}" aria-label="Extra percent for ${esc(r.name)}"></td><td><button class="btn small" type="button" data-rmroom="${i}" aria-label="Remove ${esc(r.name)}">×</button></td></tr>`).join('');
  calcRent();
}
let rentText = '';
function calcRent() {
  const err = $('#r-err'); err.hidden = true;
  const cur = $('#r-cur').value, m = c => new Intl.NumberFormat(undefined, { style: 'currency', currency: cur }).format(c / 100);
  $('#r-pct-out').textContent = $('#r-pct').value + '%';
  try {
    const res = FS.fairRent({ rentCents: toCents($('#r-rent').value), commonPct: +$('#r-pct').value, rooms: rooms.map(r => ({ ...r, area: Number(r.area), premium: Number(r.premium) || 0 })) });
    const max = Math.max(...res.map(r => r.cents));
    $('#r-out').innerHTML = res.map(r => `<li><span class="who-n">${esc(r.name)}</span><span class="track"><i class="pos" style="left:0;width:${r.cents / max * 100}%"></i></span><span class="amt num">${m(r.cents)}</span></li>`).join('');
    rentText = `Rent split (${m(toCents($('#r-rent').value))} a month, ${$('#r-pct').value}% for shared space split equally, the rest by room size):\n` + res.map(r => `${r.name}: ${m(r.cents)}`).join('\n') + '\nWorked out with Fair Split';
  } catch (e) { $('#r-out').innerHTML = ''; err.textContent = e.message; err.hidden = false; rentText = ''; }
}
$('#rooms').addEventListener('input', e => { const { i, k } = e.target.dataset; if (i == null) return; rooms[+i][k] = e.target.value; calcRent(); });
$('#rooms').addEventListener('click', e => { const i = e.target.dataset && e.target.dataset.rmroom; if (i == null) return; rooms.splice(+i, 1); renderRooms(); });
$('#r-add').addEventListener('click', () => { rooms.push({ name: `Bedroom ${rooms.length + 1}`, area: 120, premium: 0 }); renderRooms(); });
for (const id of ['#r-rent', '#r-pct', '#r-cur']) $(id).addEventListener('input', calcRent);
$('#r-copy').addEventListener('click', async e => { if (!rentText) return; try { await navigator.clipboard.writeText(rentText); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy blocked by the browser'; } setTimeout(() => { e.target.textContent = 'Copy the split to send'; }, 1600); });

// ---------- Tabs and start ----------
function setTab(t) {
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', String(b.dataset.tab === t));
  for (const p of document.querySelectorAll('[data-pane]')) p.hidden = p.dataset.pane !== t;
}
for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => setTab(b.dataset.tab));
$('#r-cur').value = 'USD';
resetExpense(); renderGroup(); renderRooms();
setTab(document.body.dataset.preset === 'rent' ? 'rent' : 'split');
openShared();
addEventListener('hashchange', openShared); // a link pasted into an open tab only changes the hash
}
