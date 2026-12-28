// Sample data, figures, charts and drag and drop shared by the three mockups.
// Everything is invented. Every total on screen is worked out from this data.
const TODAY = '2026-12-28';
const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const OPEN = STAGES.slice(0, 4);
const PROB = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };
const COLOR = { New: '#06D6A0', Qualified: '#FFC145', Proposal: '#F78C6B', Negotiation: '#118AB2', Won: '#073B4C', Lost: '#9DB0B7' };
const PALE = { New: '#DDF8F0', Qualified: '#FFF3DA', Proposal: '#FEEBE5', Negotiation: '#DDEFF5', Won: '#D5E0E4', Lost: '#E6ECEE' };

let deals = [
  // name, organization, stage, value, close date, probability set by hand
  ['Clinic booking screens', 'Fernhill Dental', 'New', 18500, '2027-03-12'],
  ['Warehouse labels', 'Harbor Freightways', 'New', 26000, '2027-03-30'],
  ['Spring menu boards', 'Copper Kettle Cafes', 'New', 9400, '2027-02-26'],
  ['Fleet tracking trial', 'Tidewater Couriers', 'New', 42000, '2027-04-15', 20],
  ['Classroom tablets', 'Oakridge Schools', 'New', 31500, null],
  ['Cold store sensors', 'Northfield Foods', 'Qualified', 38000, '2027-02-19'],
  ['Showroom lighting', 'Marlow Interiors', 'Qualified', 22750, '2026-12-18'],
  ['Payroll changeover', 'Brightwater Hotels', 'Qualified', 47000, '2027-03-05', 40],
  ['Site safety kit', 'Granite Peak Builders', 'Qualified', 29800, '2027-02-08'],
  ['Regional rollout', 'Harbor Freightways', 'Proposal', 84000, '2027-01-29'],
  ['Packing line upgrade', 'Northfield Foods', 'Proposal', 61500, '2027-02-12', 60],
  ['Guest Wi-Fi refresh', 'Brightwater Hotels', 'Proposal', 27400, '2026-12-21'],
  ['Patient check-in desks', 'Fernhill Dental', 'Proposal', 19900, '2027-01-22'],
  ['Three-year service plan', 'Granite Peak Builders', 'Negotiation', 96000, '2027-01-15', 85],
  ['Depot refit', 'Tidewater Couriers', 'Negotiation', 54200, '2027-01-08'],
  ['Library furniture', 'Oakridge Schools', 'Negotiation', 23600, '2026-12-11'],
  ['Holiday stock system', 'Copper Kettle Cafes', 'Won', 34500, '2026-12-22'],
  ['Loading bay doors', 'Harbor Freightways', 'Won', 41200, '2026-12-16'],
  ['Kitchen fit-out', 'Marlow Interiors', 'Won', 18900, '2026-12-09'],
  ['Night audit tools', 'Brightwater Hotels', 'Won', 12800, '2026-12-03'],
  ['Crane hire contract', 'Granite Peak Builders', 'Won', 36400, '2026-11-20'],
  ['X-ray room refit', 'Fernhill Dental', 'Won', 28700, '2026-11-06'],
  ['Van branding', 'Tidewater Couriers', 'Won', 15600, '2026-10-27'],
  ['Freezer monitoring', 'Northfield Foods', 'Won', 44300, '2026-10-14'],
  ['Sports hall seating', 'Oakridge Schools', 'Won', 21900, '2026-10-05'],
  ['Loyalty card scheme', 'Copper Kettle Cafes', 'Lost', 16200, '2026-12-14', null, 'Proposal'],
  ['Courtyard furniture', 'Marlow Interiors', 'Lost', 24800, '2026-11-25', null, 'Negotiation'],
  ['Pool heating', 'Brightwater Hotels', 'Lost', 39000, '2026-10-30', null, 'Qualified'],
  ['Scaffold tracking', 'Granite Peak Builders', 'Lost', 13500, '2026-10-09', null, 'New'],
].map((r, i) => ({ id: i + 1, name: r[0], org: r[1], stage: r[2], value: r[3], close: r[4], prob: r[5] ?? PROB[r[2]], last: r[6] }));

// Deals closed too long ago for the board, but counted on the dashboard
const older = [
  ...[['01', 14200], ['01', 19800], ['02', 27500], ['03', 12600], ['03', 22400], ['03', 17100], ['04', 31800], ['04', 9700],
    ['05', 24600], ['05', 18300], ['05', 11900], ['05', 16400], ['06', 38200], ['06', 14900], ['06', 9300], ['07', 26700], ['07', 21500],
    ['08', 33100], ['08', 19400], ['08', 12200], ['09', 29900], ['09', 24100], ['09', 13800], ['09', 17600]].map(([m, value]) => ({ stage: 'Won', value, close: `2026-${m}-15` })),
  ...[['02', 21000, 'New'], ['03', 34000, 'Qualified'], ['05', 18500, 'New'], ['06', 27000, 'Proposal'], ['07', 42000, 'Qualified'],
    ['08', 15500, 'Negotiation'], ['09', 30500, 'New']].map(([m, value, last]) => ({ stage: 'Lost', value, last, close: `2026-${m}-20` })),
];

const followUps = [
  ['Library furniture', 'Chase the signed order', '2026-12-22'],
  ['Priya Raman', 'Send the case studies promised on the call', '2026-12-24'],
  ['Depot refit', 'Call Tom about the revised price', '2026-12-28'],
  ['Marcus Bell', 'Confirm the site visit for January', '2026-12-28'],
  ['Regional rollout', 'Send the final proposal', '2026-12-30'],
  ['Payroll changeover', 'Check who signs off the budget', '2027-01-04'],
  ['Elena Fischer', 'Introduce the service team', '2027-01-06'],
  ['Cold store sensors', 'Book the product demo', '2027-01-11'],
  ['Classroom tablets', 'Ask about the spring budget', '2027-01-18'],
].map(([who, text, date]) => ({ who, text, date }));

const activity = [
  ['email', 'Regional rollout', 'Sent draft terms for the first four depots', 'Today, 9:40 AM'],
  ['call', 'Marcus Bell', 'Wants to see the kit on site before he commits', 'Today, 9:05 AM'],
  ['stage', 'Depot refit', 'Moved from Proposal to Negotiation', 'Dec 23, 4:20 PM'],
  ['stage', 'Holiday stock system', 'Moved from Negotiation to Won', 'Dec 22, 2:10 PM'],
  ['note', 'Holiday stock system', 'Wants all nine cafes live by the end of January', 'Dec 22, 2:15 PM'],
  ['call', 'Priya Raman', 'Asked for two case studies from hotels', 'Dec 21, 11:30 AM'],
  ['email', 'Library furniture', 'Sent the order form for signing', 'Dec 18, 3:45 PM'],
  ['stage', 'Loading bay doors', 'Moved from Negotiation to Won', 'Dec 16, 10:00 AM'],
  ['stage', 'Loyalty card scheme', 'Moved from Proposal to Lost', 'Dec 14, 5:05 PM'],
  ['note', 'Packing line upgrade', 'Prefers to install over a weekend', 'Dec 11, 1:20 PM'],
].map(([type, who, text, when]) => ({ type, who, text, when }));
[activity[3], activity[4]] = [activity[4], activity[3]];

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const shortMoney = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n ? '$' + Math.round(n / 1000) + 'k' : '$0';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (iso, year) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}${year ? ', ' + iso.slice(0, 4) : ''}`;
const daysFrom = iso => Math.round((Date.parse(iso) - Date.parse(TODAY)) / 864e5);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isLate = d => OPEN.includes(d.stage) && d.close && d.close < TODAY;
const expected = d => d.value * d.prob / 100;
const inStage = s => deals.filter(d => d.stage === s);

function figures() {
  const all = [...deals, ...older], open = deals.filter(d => OPEN.includes(d.stage));
  const months = MONTHS.map((label, i) => {
    const won = all.filter(d => d.stage === 'Won' && +d.close.slice(5, 7) === i + 1);
    return { label, revenue: sum(won, d => d.value), count: won.length };
  });
  const reached = d => d.stage === 'Won' ? 4 : d.stage === 'Lost' ? STAGES.indexOf(d.last || 'New') : STAGES.indexOf(d.stage);
  return {
    months, thisMonth: months[11],
    open: { count: open.length, value: sum(open, d => d.value), expected: sum(open, expected) },
    stages: OPEN.map(s => ({ stage: s, count: inStage(s).length, value: sum(inStage(s), d => d.value), expected: sum(inStage(s), expected) })),
    funnel: STAGES.slice(0, 5).map((stage, i) => {
      const got = all.filter(d => reached(d) >= i);
      return { stage, count: got.length, value: sum(got, d => d.value) };
    }),
  };
}

const tipAttrs = text => `tabindex="0" role="img" data-tip="${text}" aria-label="${text}"`;

function niceMax(max, step) { return Math.ceil(max / step) * step; }

function lineChart(el, { height = 240, color = '#04785A', fill = 'none', labels = [11] } = {}) {
  const data = figures().months, W = el.clientWidth, H = height, L = 44, R = 28, T = 26, B = 26;
  const max = niceMax(Math.max(...data.map(m => m.revenue)), 40000);
  const x = i => L + 12 + i * (W - L - R - 12) / 11, y = v => T + (1 - v / max) * (H - T - B);
  const pts = data.map((m, i) => [x(i), y(m.revenue)]);
  const path = 'M' + pts.map(p => p.join(',')).join('L');
  let s = '';
  for (let v = 0; v <= max; v += 40000) s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="tick num">${shortMoney(v)}</text>`;
  if (fill !== 'none') s += `<defs><linearGradient id="soft" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${fill}" stop-opacity=".32"/><stop offset="1" stop-color="${fill}" stop-opacity="0"/></linearGradient></defs><path d="${path}L${x(11)},${y(0)}L${x(0)},${y(0)}Z" fill="url(#soft)"/>`;
  s += `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  data.forEach((m, i) => {
    const w = (W - L - R - 12) / 11;
    s += `<g class="hit" ${tipAttrs(`${m.label} 2026: ${money(m.revenue)} won`)}><rect x="${x(i) - w / 2}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent"/><circle cx="${x(i)}" cy="${y(m.revenue)}" r="${labels.includes(i) ? 5 : 3.5}" fill="${color}" stroke="#fff" stroke-width="2"/></g>`;
    s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="tick">${m.label}</text>`;
    if (labels.includes(i)) s += `<text x="${x(i)}" y="${y(m.revenue) - 12}" text-anchor="${i === 11 ? 'end' : 'middle'}" dx="${i === 11 ? 14 : 0}" class="mark num">${money(m.revenue)}</text>`;
  });
  el.innerHTML = `<svg width="${W}" height="${H}">${s}</svg>`;
}

function barChart(el, { height = 240, color = '#06D6A0', now = color } = {}) {
  const data = figures().months, W = el.clientWidth, H = height, T = 24, B = 26, w = W / 12;
  const max = Math.max(...data.map(m => m.count)), bw = Math.min(30, w - 8);
  el.innerHTML = `<svg width="${W}" height="${H}"><line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" class="grid"/>` + data.map((m, i) => {
    const h = m.count / max * (H - T - B), x0 = i * w + (w - bw) / 2, y0 = H - B - h, r = 4;
    return `<g class="hit" ${tipAttrs(`${m.label} 2026: ${plural(m.count, 'deal')} won`)}><rect x="${i * w}" y="0" width="${w}" height="${H - B}" fill="transparent"/>
      <path d="M${x0},${H - B}V${y0 + r}q0,-${r} ${r},-${r}h${bw - 2 * r}q${r},0 ${r},${r}V${H - B}Z" fill="${i === 11 ? now : color}"/></g>
      <text x="${i * w + w / 2}" y="${y0 - 7}" text-anchor="middle" class="mark num">${m.count}</text>
      <text x="${i * w + w / 2}" y="${H - 6}" text-anchor="middle" class="tick">${m.label}</text>`;
  }).join('') + '</svg>';
}

const followState = f => { const n = daysFrom(f.date); return n < 0 ? 'overdue' : n === 0 ? 'today' : 'soon'; };
const followLabel = f => { const n = daysFrom(f.date); return n < 0 ? `${plural(-n, 'day')} overdue` : n === 0 ? 'Due today' : date(f.date, f.date.slice(0, 4) !== '2026'); };
const followItem = f => `<li class="follow ${followState(f)}"><input type="checkbox" aria-label="Mark done: ${f.text}"><div><p>${f.text}</p><a href="#">${f.who}</a></div><span class="due">${followLabel(f)}</span></li>`;
const TYPE = { email: 'Email', call: 'Call', note: 'Note', stage: 'Stage' };
const activityItem = a => `<li class="act"><span class="type ${a.type}">${TYPE[a.type]}</span><div><p>${a.text}</p><span class="meta"><a href="#">${a.who}</a> <time>${a.when}</time></span></div></li>`;

const cardHtml = d => `<article class="card${isLate(d) ? ' late' : ''}" draggable="true" tabindex="0" data-id="${d.id}">
  <h3>${d.name}</h3><p class="org">${d.org}</p>
  <div class="row"><b class="num">${money(d.value)}</b><span class="num prob">${d.prob}%</span></div>
  <div class="when">${isLate(d) ? `<span class="tag">Late</span> ` : ''}${d.close ? `<span>${OPEN.includes(d.stage) ? 'Closes' : 'Closed'} ${date(d.close, d.close.slice(0, 4) !== '2026')}</span>` : '<span>No close date</span>'}</div></article>`;

// Drag a card anywhere: the rules in D1 to D3 apply and every figure changes on drop
function enableDrag(redraw) {
  let id = null;
  const clear = () => $$('.over,.above').forEach(e => e.classList.remove('over', 'above'));
  const below = (list, y) => $$('.card:not(.dragging)', list).find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
  document.addEventListener('dragstart', e => { const c = e.target.closest?.('.card'); if (!c) return; id = +c.dataset.id; e.dataTransfer.setData('text/plain', id); setTimeout(() => c.classList.add('dragging')); });
  document.addEventListener('dragover', e => { const col = e.target.closest?.('[data-stage]'); if (!id || !col) return; e.preventDefault(); clear(); col.classList.add('over'); below(col, e.clientY)?.classList.add('above'); });
  document.addEventListener('dragend', () => { id = null; clear(); $$('.dragging').forEach(c => c.classList.remove('dragging')); });
  document.addEventListener('drop', e => {
    const col = e.target.closest?.('[data-stage]'); if (!id || !col) return; e.preventDefault();
    const next = below(col, e.clientY), d = deals.find(x => x.id === id), to = col.dataset.stage;
    if (d.stage !== to) {
      if (OPEN.includes(d.stage)) d.last = d.stage;
      d.close = !OPEN.includes(to) ? TODAY : OPEN.includes(d.stage) ? d.close : null;
      d.stage = to; d.prob = PROB[to];
    }
    deals = deals.filter(x => x !== d);
    const at = next ? deals.findIndex(x => x.id === +next.dataset.id) : deals.length;
    deals.splice(at, 0, d); id = null; redraw();
  });
}

function start(draw) {
  const tip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tip' }));
  const show = (el, x, y) => { tip.textContent = el.dataset.tip; tip.style.display = 'block'; tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = y - 38 + 'px'; };
  document.addEventListener('pointermove', e => { const el = e.target.closest?.('[data-tip]'); el ? show(el, e.clientX, e.clientY) : tip.style.display = 'none'; });
  document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); show(el, r.left + r.width / 2, r.top + 20); } else tip.style.display = 'none'; });
  document.addEventListener('click', e => { if (e.target.closest('a[href="#"]')) e.preventDefault(); });
  document.addEventListener('change', e => { const li = e.target.closest('.follow'); if (li) li.classList.toggle('done', e.target.checked); });
  const go = () => {
    const view = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
    $$('[data-view]').forEach(v => v.hidden = v.dataset.view !== view);
    $$('nav a').forEach(a => a.getAttribute('href') === '#' + view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    draw(view);
  };
  addEventListener('hashchange', () => { go(); scrollTo(0, 0); }); addEventListener('resize', go); enableDrag(go);
  document.fonts.ready.then(go); go();
}

const ICON = {
  Dashboard: '<path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>',
  Organizations: '<path d="M4 20V5h9v15M13 10h7v10M3 20h18M7 9h3M7 13h3M16 14h1"/>',
  Contacts: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
  Deals: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>',
  Pipeline: '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"/>',
};
const navLinks = () => Object.entries(ICON).map(([n, p]) => `<a href="${n === 'Dashboard' ? '#dashboard' : n === 'Pipeline' ? '#pipeline' : '#'}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${p}</svg><span>${n}</span></a>`).join('');
