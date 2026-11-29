// Shared sample data, formatters, icons and chart helpers for the Accountable mockups.
// "Today" is Monday 30 November 2026.

const TODAY = new Date(2026, 10, 30);

const STAGES = [
  { key: 'new', name: 'New', prob: 10, fill: '#06D6A0', ink: '#073B4C', text: '#037A5C', soft: '#CDF7EC' },
  { key: 'qualified', name: 'Qualified', prob: 25, fill: '#FFC145', ink: '#073B4C', text: '#8A5D00', soft: '#FFEFCC' },
  { key: 'proposal', name: 'Proposal', prob: 50, fill: '#F78C6B', ink: '#073B4C', text: '#B04A2C', soft: '#FDE2D9' },
  { key: 'negotiation', name: 'Negotiation', prob: 75, fill: '#118AB2', ink: '#FFFFFF', text: '#0E7396', soft: '#CFE8F0' },
  { key: 'won', name: 'Won', prob: 100, fill: '#073B4C', ink: '#FFFFFF', text: '#073B4C', soft: '#CDD8DB' },
  { key: 'lost', name: 'Lost', prob: 0, fill: '#9DB0B6', ink: '#073B4C', text: '#4F6E79', soft: '#E6ECEE' },
];
const STAGE = Object.fromEntries(STAGES.map(s => [s.key, s]));
const OPEN_STAGES = STAGES.slice(0, 4);
const ORDER = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));

function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function initials(name) { return name.split(' ').map(w => w[0]).join('').slice(0, 2); }
function deal(name, org, contact, stage, value, close, extra = {}) {
  return { name, org, contact, initials: initials(contact), stage, value, prob: STAGE[stage].prob, close: parseDate(close), ...extra };
}

const OPEN = [
  deal('Fleet tracking pilot', 'Harbor Logistics', 'Owen Clarke', 'new', 18000, '2027-01-29'),
  deal('Practice suite', 'Pinecrest Dental', 'Hannah Moss', 'new', 6500, '2027-02-12'),
  deal('Brand audit', 'Alder & Finch', 'Isla Finch', 'new', 9000, '2027-01-22'),
  deal('Supplier portal', 'Quayside Foods', 'Sofia Reyes', 'new', 24000, '2027-02-26'),
  deal('Staff licences', 'Brightwell Schools', 'Daniel Osei', 'new', 12000, '2027-03-15'),
  deal('Data review', 'Ostrander Labs', 'Mei Tanaka', 'new', 4500, '2027-02-05'),
  deal('Warehouse rollout', 'Northwind Ltd', 'Grace Liu', 'qualified', 42000, '2026-12-18'),
  deal('Field service app', 'Kestrel Energy', 'Arjun Mehta', 'qualified', 36000, '2027-01-14'),
  deal('Booking integration', 'Marlow Hotels', 'Lena Ortiz', 'qualified', 28000, '2026-11-20'),
  deal('Patient intake', 'Tidewater Clinics', 'Ruth Adeyemi', 'qualified', 15000, '2027-01-08'),
  deal('Loyalty program', 'Granite Peak Outdoor', 'Tom Becker', 'qualified', 19000, '2026-12-22'),
  deal('Annual contract', 'Copperline Media', 'Dana Whitfield', 'proposal', 64000, '2026-11-18'),
  deal('Project tracking', 'Redfern Architects', 'Felix Grant', 'proposal', 22000, '2026-12-11'),
  deal('Claims dashboard', 'Bluehaven Insurance', 'Mark Hollis', 'proposal', 48000, '2026-12-17'),
  deal('POS upgrade', 'Larkspur Retail', 'Chloe Park', 'proposal', 31000, '2026-12-23'),
  deal('Enterprise licence', 'Summit Health Group', 'Priya Nair', 'negotiation', 120000, '2026-12-10'),
  deal('Route planning', 'Vantage Freight', 'Raj Patel', 'negotiation', 55000, '2026-11-25'),
  deal('Compliance module', 'Elmstead Bank', 'James Whitaker', 'negotiation', 78000, '2026-12-15'),
];

const WON = [
  deal('Driver app', 'Harbor Logistics', 'Owen Clarke', 'won', 34000, '2026-11-27'),
  deal('Case portal', 'Fairmont Legal', 'Nora Quinn', 'won', 40000, '2026-11-18'),
  deal('Permit tracker', 'Westbrook Council', 'Sam Doyle', 'won', 22000, '2026-11-09'),
  deal('Broker portal', 'Bluehaven Insurance', 'Mark Hollis', 'won', 36000, '2026-10-28'),
  deal('Website rebuild', 'Alder & Finch', 'Isla Finch', 'won', 30000, '2026-10-14'),
  deal('Scheduling', 'Tidewater Clinics', 'Ruth Adeyemi', 'won', 22000, '2026-10-06'),
  deal('Clinic pilot', 'Summit Health Group', 'Priya Nair', 'won', 45000, '2026-09-24'),
  deal('Pilot', 'Northwind Ltd', 'Grace Liu', 'won', 29000, '2026-09-10'),
  deal('Asset register', 'Kestrel Energy', 'Arjun Mehta', 'won', 34000, '2026-08-19'),
  deal('Audit trail', 'Elmstead Bank', 'James Whitaker', 'won', 38000, '2026-07-29'),
  deal('Inventory sync', 'Quayside Foods', 'Sofia Reyes', 'won', 23000, '2026-07-08'),
  deal('Gift cards', 'Larkspur Retail', 'Chloe Park', 'won', 25000, '2026-06-26'),
  deal('Document vault', 'Redfern Architects', 'Felix Grant', 'won', 32000, '2026-06-11'),
  deal('Guest wifi portal', 'Marlow Hotels', 'Lena Ortiz', 'won', 18000, '2026-05-28'),
  deal('Parent app', 'Brightwell Schools', 'Daniel Osei', 'won', 27000, '2026-05-15'),
  deal('Online store', 'Granite Peak Outdoor', 'Tom Becker', 'won', 23000, '2026-05-04'),
  deal('Yard sensors', 'Vantage Freight', 'Raj Patel', 'won', 29000, '2026-04-22'),
  deal('Ad tracking', 'Copperline Media', 'Dana Whitfield', 'won', 30000, '2026-03-25'),
  deal('Dispatch module', 'Harbor Logistics', 'Owen Clarke', 'won', 22000, '2026-03-06'),
  deal('Staff rota', 'Summit Health Group', 'Priya Nair', 'won', 26000, '2026-02-20'),
  deal('Records scan', 'Westbrook Council', 'Sam Doyle', 'won', 20000, '2026-02-05'),
  deal('Billing review', 'Fairmont Legal', 'Nora Quinn', 'won', 21000, '2026-01-16'),
  deal('Booking site', 'Pinecrest Dental', 'Hannah Moss', 'won', 14000, '2025-12-17'),
  deal('Barcode labels', 'Northwind Ltd', 'Grace Liu', 'won', 24000, '2025-12-03'),
];

// `reached` is the furthest open stage a lost deal got to (docs/spec.md, Concern 4).
const LOST = [
  deal('Imaging add-on', 'Pinecrest Dental', 'Hannah Moss', 'lost', 8000, '2026-11-20', { reached: 'new' }),
  deal('Podcast ads', 'Copperline Media', 'Dana Whitfield', 'lost', 27000, '2026-10-30', { reached: 'proposal' }),
  deal('Lab portal', 'Ostrander Labs', 'Mei Tanaka', 'lost', 31000, '2026-10-12', { reached: 'negotiation' }),
  deal('Timetabling', 'Brightwell Schools', 'Daniel Osei', 'lost', 19000, '2026-09-17', { reached: 'qualified' }),
  deal('Revenue tool', 'Marlow Hotels', 'Lena Ortiz', 'lost', 42000, '2026-08-27', { reached: 'negotiation' }),
  deal('Staff app', 'Larkspur Retail', 'Chloe Park', 'lost', 16000, '2026-08-06', { reached: 'new' }),
  deal('Drone survey', 'Kestrel Energy', 'Arjun Mehta', 'lost', 38000, '2026-07-21', { reached: 'proposal' }),
  deal('Telehealth', 'Tidewater Clinics', 'Ruth Adeyemi', 'lost', 24000, '2026-06-23', { reached: 'qualified' }),
  deal('Customs documents', 'Vantage Freight', 'Raj Patel', 'lost', 21000, '2026-06-02', { reached: 'new' }),
  deal('Rental booking', 'Granite Peak Outdoor', 'Tom Becker', 'lost', 17000, '2026-05-13', { reached: 'qualified' }),
  deal('Print portal', 'Alder & Finch', 'Isla Finch', 'lost', 12000, '2026-04-24', { reached: 'new' }),
  deal('3D viewer', 'Redfern Architects', 'Felix Grant', 'lost', 26000, '2026-04-08', { reached: 'proposal' }),
  deal('Recall tracker', 'Quayside Foods', 'Sofia Reyes', 'lost', 33000, '2026-03-19', { reached: 'negotiation' }),
  deal('Branch kiosks', 'Elmstead Bank', 'James Whitaker', 'lost', 36000, '2026-02-23', { reached: 'negotiation' }),
  deal('Quote widget', 'Bluehaven Insurance', 'Mark Hollis', 'lost', 14000, '2026-02-09', { reached: 'new' }),
  deal('Parking app', 'Westbrook Council', 'Sam Doyle', 'lost', 22000, '2026-01-27', { reached: 'qualified' }),
  deal('Patient survey', 'Summit Health Group', 'Priya Nair', 'lost', 11000, '2025-12-15', { reached: 'new' }),
  deal('Contract review', 'Fairmont Legal', 'Nora Quinn', 'lost', 15000, '2025-12-04', { reached: 'proposal' }),
];

// Follow-ups that aren't done yet. `due` relative to TODAY.
const FOLLOWUPS = [
  { text: 'Call Dana about the revised quote', who: 'Dana Whitfield', deal: 'Annual contract', type: 'call', due: '2026-11-24' },
  { text: 'Send the security questionnaire', who: 'Raj Patel', deal: 'Route planning', type: 'email', due: '2026-11-26' },
  { text: 'Email the pricing options', who: 'Lena Ortiz', deal: 'Booking integration', type: 'email', due: '2026-11-27' },
  { text: 'Check in after the demo', who: 'Tom Becker', deal: 'Loyalty program', type: 'call', due: '2026-11-28' },
  { text: 'Agree contract terms with Priya', who: 'Priya Nair', deal: 'Enterprise licence', type: 'call', due: '2026-11-30' },
  { text: 'Send the proposal draft', who: 'Mark Hollis', deal: 'Claims dashboard', type: 'email', due: '2026-12-01' },
  { text: 'Book the onsite visit', who: 'James Whitaker', deal: 'Compliance module', type: 'note', due: '2026-12-02' },
  { text: 'Ask for trial feedback', who: 'Arjun Mehta', deal: 'Field service app', type: 'call', due: '2026-12-03' },
  { text: 'Intro call about the supplier portal', who: 'Sofia Reyes', deal: 'Supplier portal', type: 'call', due: '2026-12-04' },
].map(f => ({ ...f, due: parseDate(f.due) }));

const ACTIVITY = [
  { type: 'stage', text: 'Moved from Proposal to Negotiation', deal: 'Compliance module', who: 'Elmstead Bank', when: 'Today, 9:12', day: 'Today', to: 'negotiation' },
  { type: 'call', text: 'Talked through the rollout timeline. Grace wants to start in January.', deal: 'Warehouse rollout', who: 'Grace Liu', when: 'Today, 8:40', day: 'Today' },
  { type: 'stage', text: 'Moved from Negotiation to Won', deal: 'Driver app', who: 'Harbor Logistics', when: 'Fri 27 Nov', day: 'Friday 27 November', to: 'won' },
  { type: 'email', text: 'Sent the revised quote with the three-year discount.', deal: 'Annual contract', who: 'Dana Whitfield', when: 'Fri 27 Nov', day: 'Friday 27 November' },
  { type: 'note', text: 'Budget approved for next quarter. Waiting on their legal team.', deal: 'Enterprise licence', who: 'Priya Nair', when: 'Thu 26 Nov', day: 'Thursday 26 November' },
  { type: 'call', text: 'Discovery call. They need single sign-on before rollout.', deal: 'Field service app', who: 'Arjun Mehta', when: 'Thu 26 Nov', day: 'Thursday 26 November' },
  { type: 'stage', text: 'Moved from New to Qualified', deal: 'Loyalty program', who: 'Granite Peak Outdoor', when: 'Wed 25 Nov', day: 'Wednesday 25 November', to: 'qualified' },
  { type: 'email', text: 'Shared the Summit Health case study.', deal: 'Patient intake', who: 'Ruth Adeyemi', when: 'Wed 25 Nov', day: 'Wednesday 25 November' },
  { type: 'call', text: 'Left a voicemail about the security review.', deal: 'Route planning', who: 'Raj Patel', when: 'Tue 24 Nov', day: 'Tuesday 24 November' },
  { type: 'note', text: 'Met at the logistics expo. Interested in fleet tracking.', deal: 'Fleet tracking pilot', who: 'Owen Clarke', when: 'Mon 23 Nov', day: 'Monday 23 November' },
];

// ---------- Derived figures ----------
const expected = d => d.value * d.prob / 100;
const sum = (xs, f = x => x) => xs.reduce((a, x) => a + f(x), 0);
const isLate = d => ORDER[d.stage] < 4 && d.close < TODAY;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_SHORT = MONTH_NAMES.map(m => m.slice(0, 3));

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const date = new Date(2025, 11 + i, 1);
  const inMonth = d => d.close.getFullYear() === date.getFullYear() && d.close.getMonth() === date.getMonth();
  const won = WON.filter(inMonth), lost = LOST.filter(inMonth);
  return {
    date, label: MONTH_SHORT[date.getMonth()], full: `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
    year: date.getMonth() === 0 || i === 0 ? String(date.getFullYear()) : '',
    revenue: sum(won, d => d.value), wonCount: won.length, lostCount: lost.length, lostValue: sum(lost, d => d.value),
  };
});

const FIG = (() => {
  const openValue = sum(OPEN, d => d.value);
  const openExpected = sum(OPEN, expected);
  const wonValue = sum(WON, d => d.value);
  const lostValue = sum(LOST, d => d.value);
  const thisMonth = MONTHS[11], lastMonth = MONTHS[10];
  const late = OPEN.filter(isLate);
  const overdue = FOLLOWUPS.filter(f => f.due < TODAY);
  return {
    openValue, openExpected, openCount: OPEN.length, wonValue, wonCount: WON.length, lostValue, lostCount: LOST.length,
    winRate: Math.round(100 * WON.length / (WON.length + LOST.length)),
    thisMonth, lastMonth, change: Math.round(100 * (thisMonth.revenue - lastMonth.revenue) / lastMonth.revenue),
    late, lateValue: sum(late, d => d.value), overdue, upcoming: FOLLOWUPS.filter(f => f.due >= TODAY),
  };
})();

const BY_STAGE = STAGES.map(s => {
  const deals = s.key === 'won' ? WON : s.key === 'lost' ? LOST : OPEN.filter(d => d.stage === s.key);
  return { ...s, deals, count: deals.length, value: sum(deals, d => d.value), expected: sum(deals, expected) };
});

// Funnel: value of deals that reached each stage, New to Won.
const FUNNEL = STAGES.slice(0, 5).map((s, i) => {
  const reached = [...OPEN, ...WON, ...LOST].filter(d => (d.stage === 'lost' ? ORDER[d.reached] : ORDER[d.stage]) >= i);
  return { ...s, count: reached.length, value: sum(reached, d => d.value) };
});
FUNNEL.forEach((f, i) => { f.next = FUNNEL[i + 1] ? Math.round(100 * FUNNEL[i + 1].value / f.value) : null; });

// ---------- Formatters ----------
const trim = s => s.replace(/\.0$/, '');
function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
function moneyShort(n) {
  if (n >= 1e6) return '$' + trim((Math.round(n / 1e5) / 10).toFixed(1)) + 'M';
  if (n >= 1e3) return '$' + trim((Math.round(n / 100) / 10).toFixed(1)) + 'K';
  return '$' + n;
}
function shortDate(d) { return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}` + (d.getFullYear() !== TODAY.getFullYear() ? ` ${d.getFullYear()}` : ''); }
function fullDate(d) { return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`; }
function daysFrom(d) { return Math.round((d - TODAY) / 864e5); }
function relDay(d) {
  const n = daysFrom(d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n < 0) return `${-n} days overdue`;
  return `In ${n} days`;
}

// ---------- Icons (Lucide paths) ----------
const ICONS = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  pipeline: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
  note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};
function icon(name, cls = '') { return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`; }

const LOGO = '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="#06D6A0"/><path d="M8 14.5l4 4 8-9" stroke="#073B4C" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function sidebar(active) {
  const items = [['dashboard', 'Dashboard'], ['orgs', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline']];
  return `<nav class="sidebar" aria-label="Main">
    <div class="brand">${LOGO}<span class="wordmark">Accountable</span></div>
    <ul>${items.map(([k, l]) => `<li><a href="#" class="${k === active ? 'active' : ''}" ${k === active ? 'aria-current="page"' : ''} aria-label="${l}" data-rail-tip="${l}">${icon(k)}<span>${l}</span></a></li>`).join('')}</ul>
    <div class="today">Monday 30 November 2026</div>
  </nav>`;
}

// ---------- Tooltip ----------
function bindTips() {
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  document.addEventListener('mouseover', e => {
    const t = e.target.closest('[data-tip]');
    if (!t) { tip.style.opacity = 0; return; }
    tip.innerHTML = t.dataset.tip;
    tip.style.opacity = 1;
  });
  document.addEventListener('mousemove', e => {
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = (e.clientY + 16) + 'px';
  });
}

// ---------- Chart helpers ----------
// A bar with rounded data-end (top for up, bottom for down), square at the baseline.
function barPath(x, y, w, h, r = 4, dir = 'up') {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  if (dir === 'up') return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
}
// Horizontal bar with rounded right end.
function hbarPath(x, y, w, h, r = 4) {
  if (w <= 0) return '';
  r = Math.min(r, w, h / 2);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

// Line chart of money over months. pts: [{label, year, value, tip}]
function lineChart(el, pts, o) {
  const W = el.clientWidth, H = o.height || 240;
  const m = { l: 56, r: o.right ?? 28, t: 20, b: o.compactX ? 28 : 40 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const x = i => m.l + i * iw / (pts.length - 1);
  const y = v => m.t + ih - v / o.max * ih;
  let s = `<svg width="${W}" height="${H}" role="img" aria-label="${o.label}">`;
  o.ticks.forEach(t => {
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="#E1E8EA"/>`;
    s += `<text class="axis num" x="${m.l - 12}" y="${y(t) + 4}" text-anchor="end">${moneyShort(t)}</text>`;
  });
  pts.forEach((p, i) => {
    s += `<text class="axis" x="${x(i)}" y="${m.t + ih + 20}" text-anchor="middle">${p.label}</text>`;
    if (p.year && !o.compactX) s += `<text class="axis num" x="${x(i)}" y="${m.t + ih + 35}" text-anchor="middle">${p.year}</text>`;
  });
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('');
  s += `<path d="${line}L${x(pts.length - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="#06D6A0" opacity=".16"/>`;
  if (o.avg) {
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(o.avg)}" y2="${y(o.avg)}" stroke="#4F6E79" stroke-width="1.5" stroke-dasharray="4 4"/>`;
    s += `<text class="axis" x="${m.l + 6}" y="${y(o.avg) - 8}">${o.avgLabel}</text>`;
  }
  s += `<path d="${line}" fill="none" stroke="#037A5C" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (o.dots) pts.forEach((p, i) => { s += `<circle cx="${x(i)}" cy="${y(p.value)}" r="3.5" fill="#037A5C" stroke="#fff" stroke-width="1.5"/>`; });
  const li = pts.length - 1;
  s += `<circle cx="${x(li)}" cy="${y(pts[li].value)}" r="5" fill="#037A5C" stroke="#fff" stroke-width="2"/>`;
  if (o.lastLabel) s += `<text class="num" x="${x(li) - 10}" y="${y(pts[li].value) - 12}" text-anchor="end" font-size="13" font-weight="600" fill="#073B4C" style="font-family:var(--mono)">${o.lastLabel}</text>`;
  pts.forEach((p, i) => {
    const x0 = i ? (x(i - 1) + x(i)) / 2 : m.l - 8, x1 = i < li ? (x(i) + x(i + 1)) / 2 : W;
    s += `<g class="hover" data-tip="${p.tip}"><rect x="${x0}" y="${m.t}" width="${x1 - x0}" height="${ih}" fill="transparent"/>`;
    s += `<line class="cross" x1="${x(i)}" x2="${x(i)}" y1="${m.t}" y2="${m.t + ih}" stroke="#4F6E79" stroke-dasharray="2 3"/>`;
    s += `<circle class="hdot" cx="${x(i)}" cy="${y(p.value)}" r="5" fill="#037A5C" stroke="#fff" stroke-width="2"/></g>`;
  });
  el.innerHTML = s + '</svg>';
}

// Monthly won/lost counts as columns. mode: 'grouped' | 'stacked' | 'diverging'
function closedChart(el, months, mode, o = {}) {
  const W = el.clientWidth, H = o.height || 240;
  const m = { l: 32, r: 8, t: 16, b: 40 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const band = iw / months.length;
  const WON_C = '#06D6A0', LOST_C = '#9DB0B6';
  let s = `<svg width="${W}" height="${H}" role="img" aria-label="${o.label}">`;
  const tip = mo => `<b>${mo.full}</b><br>${mo.wonCount} won, ${money(mo.revenue)}<br>${mo.lostCount} lost, ${money(mo.lostValue)}`;
  months.forEach((mo, i) => {
    s += `<text class="axis" x="${m.l + band * i + band / 2}" y="${m.t + ih + 20}" text-anchor="middle">${mo.label}</text>`;
    if (mo.year) s += `<text class="axis num" x="${m.l + band * i + band / 2}" y="${m.t + ih + 35}" text-anchor="middle">${mo.year}</text>`;
  });
  if (mode === 'diverging') {
    const max = 3, mid = m.t + ih / 2, u = (ih / 2) / max;
    [-3, -2, -1, 1, 2, 3].forEach(t => {
      const yy = mid - t * u;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="#E1E8EA"/><text class="axis num" x="${m.l - 10}" y="${yy + 4}" text-anchor="end">${Math.abs(t)}</text>`;
    });
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${mid}" y2="${mid}" stroke="#4F6E79"/>`;
    const bw = Math.min(22, band - 10);
    months.forEach((mo, i) => {
      const bx = m.l + band * i + (band - bw) / 2;
      s += `<g data-tip="${tip(mo)}"><rect x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" fill="transparent"/>`;
      s += `<path d="${barPath(bx, mid - mo.wonCount * u, bw, mo.wonCount * u - 1, 4, 'up')}" fill="${WON_C}"/>`;
      s += `<path d="${barPath(bx, mid + 1, bw, mo.lostCount * u - 1, 4, 'down')}" fill="${LOST_C}"/></g>`;
    });
  } else {
    const max = mode === 'stacked' ? 5 : 3, u = ih / max;
    for (let t = 0; t <= max; t++) {
      const yy = m.t + ih - t * u;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="#E1E8EA"/><text class="axis num" x="${m.l - 10}" y="${yy + 4}" text-anchor="end">${t}</text>`;
    }
    months.forEach((mo, i) => {
      const base = m.t + ih;
      s += `<g data-tip="${tip(mo)}"><rect x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" fill="transparent"/>`;
      if (mode === 'grouped') {
        const bw = Math.min(14, (band - 14) / 2), x0 = m.l + band * i + (band - 2 * bw - 2) / 2;
        s += `<path d="${barPath(x0, base - mo.wonCount * u, bw, mo.wonCount * u)}" fill="${WON_C}"/>`;
        s += `<path d="${barPath(x0 + bw + 2, base - mo.lostCount * u, bw, mo.lostCount * u)}" fill="${LOST_C}"/>`;
      } else {
        const bw = Math.min(24, band - 10), bx = m.l + band * i + (band - bw) / 2;
        const wh = mo.wonCount * u, lh = mo.lostCount * u;
        s += `<path d="${barPath(bx, base - wh, bw, wh, lh ? 0 : 4)}" fill="${WON_C}"/>`;
        if (lh) s += `<path d="${barPath(bx, base - wh - lh, bw, lh - 2)}" fill="${LOST_C}"/>`;
      }
      s += '</g>';
    });
  }
  el.innerHTML = s + '</svg>';
}

const MONTH_POINTS = MONTHS.map(mo => ({
  label: mo.label, year: mo.year, value: mo.revenue,
  tip: `<b>${mo.full}</b><br>${money(mo.revenue)} won from ${mo.wonCount} deal${mo.wonCount === 1 ? '' : 's'}`,
}));

function activityIcon(a, size = 32) {
  const s = a.type === 'stage' ? STAGE[a.to] : null;
  const bg = s ? s.fill : '#E6ECEE', fg = s ? s.ink : '#073B4C';
  return `<span class="act-icon" style="width:${size}px;height:${size}px;background:${bg};color:${fg}" aria-label="${a.type === 'stage' ? 'Stage change' : a.type}">${icon(a.type)}</span>`;
}
