// Shared sample data, formatting, icons and chart drawing for the three mockups.
// Everything is static: "today" is fixed so the figures always match.

const TODAY = new Date(2026, 11, 14);

const STAGES = [
  { key: 'new', name: 'New', color: '#06D6A0', text: '#073B4C', prob: 5 },
  { key: 'qualified', name: 'Qualified', color: '#FFC145', text: '#073B4C', prob: 10 },
  { key: 'proposal', name: 'Proposal', color: '#F78C6B', text: '#073B4C', prob: 20 },
  { key: 'negotiation', name: 'Negotiation', color: '#118AB2', text: '#FFFFFF', prob: 40 },
  { key: 'won', name: 'Won', color: '#05A87D', text: '#073B4C', prob: 100 },
  { key: 'lost', name: 'Lost', color: '#8A9BA1', text: '#073B4C', prob: 0 },
];
const OPEN = ['new', 'qualified', 'proposal', 'negotiation'];
const stage = (k) => STAGES.find((s) => s.key === k);

// [name, organization, main contact, stage, value, close date]
const RAW = [
  ['Warehouse scanners', 'Halden Logistics', 'Priya Nair', 'new', 8500, '2027-03-20'],
  ['Clinic booking system', 'Brightwater Dental', 'Tom Becker', 'new', 12000, '2027-02-26'],
  ['Data audit', 'Corvid Analytics', 'Aisha Khan', 'new', 15500, '2027-04-09'],
  ['Menu boards', 'Pinecrest Foods', 'Marcus Lee', 'new', 9000, '2027-03-05'],
  ['Studio fit-out', 'Lumen Architecture', 'Elena Rossi', 'new', 14000, '2027-04-23'],
  ['Staff training', 'Juniper Schools', 'Sam Okafor', 'new', 11000, '2026-12-04'],
  ['Fleet tracking', 'Atlas Freight', 'Grace Liu', 'new', 18000, '2027-05-14'],
  ['Website refresh', 'Saltmarsh Brewing', 'Daniel Ortiz', 'new', 8000, '2027-01-29'],

  ['Patient portal', 'Tessera Health', 'Hannah Weiss', 'qualified', 24000, '2027-02-12'],
  ['Retail displays', 'Ridgeway Outdoors', 'Ravi Patel', 'qualified', 18500, '2027-01-22'],
  ['Plant sensors', 'Ferro Manufacturing', 'Chloe Martin', 'qualified', 32000, '2027-03-12'],
  ['Case archive', 'Kestrel Legal', 'Jonas Berg', 'qualified', 15000, '2026-12-09'],
  ['Guest wifi', 'Quayside Hotels', 'Nadia Costa', 'qualified', 21000, '2027-02-05'],
  ['Print workflow', 'Orbital Print Co.', 'Leo Fischer', 'qualified', 12500, '2027-01-15'],
  ['Solar monitoring', 'Verdant Energy', 'Maya Brooks', 'qualified', 19500, '2027-03-26'],

  ['Annual support plan', 'Ferro Manufacturing', 'Chloe Martin', 'proposal', 42000, '2027-01-29'],
  ['Route planning', 'Halden Logistics', 'Priya Nair', 'proposal', 28500, '2026-12-11'],
  ['Reporting suite', 'Corvid Analytics', 'Owen Grant', 'proposal', 35000, '2027-02-19'],
  ['Front desk tablets', 'Brightwater Dental', 'Tom Becker', 'proposal', 19500, '2027-01-08'],
  ['Booking engine', 'Quayside Hotels', 'Nadia Costa', 'proposal', 38000, '2027-02-26'],
  ['Cold room sensors', 'Pinecrest Foods', 'Marcus Lee', 'proposal', 24000, '2026-12-18'],

  ['Network upgrade', 'Tessera Health', 'Hannah Weiss', 'negotiation', 58000, '2026-12-31'],
  ['Point of sale', 'Ridgeway Outdoors', 'Ravi Patel', 'negotiation', 36800, '2026-12-03'],
  ['Grid analytics', 'Verdant Energy', 'Maya Brooks', 'negotiation', 44000, '2027-01-15'],
  ['Document management', 'Marlow & Finch', 'Isla Murray', 'negotiation', 26000, '2026-12-22'],

  ['Payroll integration', 'Lumen Architecture', 'Elena Rossi', 'won', 28500, '2026-12-13'],
  ['Security cameras', 'Atlas Freight', 'Grace Liu', 'won', 18000, '2026-12-04'],
  ['Loyalty app', 'Saltmarsh Brewing', 'Daniel Ortiz', 'won', 36200, '2026-11-24'],
  ['Laptop refresh', 'Kestrel Legal', 'Jonas Berg', 'won', 22000, '2026-11-09'],
  ['Inventory system', 'Pinecrest Foods', 'Marcus Lee', 'won', 34800, '2026-10-28'],
  ['Room sensors', 'Quayside Hotels', 'Nadia Costa', 'won', 22000, '2026-10-17'],
  ['Backup service', 'Marlow & Finch', 'Isla Murray', 'won', 15000, '2026-10-06'],
  ['Telehealth setup', 'Tessera Health', 'Hannah Weiss', 'won', 26100, '2026-09-25'],
  ['Store wifi', 'Ridgeway Outdoors', 'Ravi Patel', 'won', 18000, '2026-09-11'],
  ['Machine monitoring', 'Ferro Manufacturing', 'Chloe Martin', 'won', 32300, '2026-08-27'],
  ['Dashboards', 'Corvid Analytics', 'Owen Grant', 'won', 20000, '2026-08-12'],
  ['Classroom tablets', 'Juniper Schools', 'Sam Okafor', 'won', 24600, '2026-07-30'],
  ['Label printers', 'Orbital Print Co.', 'Leo Fischer', 'won', 15000, '2026-07-14'],
  ['Depot cameras', 'Halden Logistics', 'Priya Nair', 'won', 30900, '2026-06-26'],
  ['Meter rollout', 'Verdant Energy', 'Maya Brooks', 'won', 18000, '2026-06-09'],
  ['Phone system', 'Brightwater Dental', 'Tom Becker', 'won', 22500, '2026-05-21'],
  ['Site survey', 'Ferro Manufacturing', 'Chloe Martin', 'won', 21800, '2026-04-23'],
  ['Email migration', 'Kestrel Legal', 'Jonas Berg', 'won', 15000, '2026-04-08'],
  ['Staff onboarding', 'Quayside Hotels', 'Nadia Costa', 'won', 26200, '2026-03-26'],
  ['Signage', 'Saltmarsh Brewing', 'Daniel Ortiz', 'won', 15000, '2026-03-12'],
  ['Server move', 'Corvid Analytics', 'Aisha Khan', 'won', 24000, '2026-02-19'],
  ['Handheld scanners', 'Halden Logistics', 'Priya Nair', 'won', 18500, '2026-01-22'],

  ['Event ticketing', 'Quayside Hotels', 'Nadia Costa', 'lost', 12000, '2026-12-10'],
  ['Fleet leasing', 'Atlas Freight', 'Grace Liu', 'lost', 45000, '2026-11-20'],
  ['Kiosk app', 'Pinecrest Foods', 'Marcus Lee', 'lost', 8500, '2026-10-14'],
  ['Planning pilot', 'Ferro Manufacturing', 'Chloe Martin', 'lost', 22000, '2026-09-03'],
  ['Clinic tablets', 'Tessera Health', 'Hannah Weiss', 'lost', 16000, '2026-07-22'],
  ['Data centre move', 'Corvid Analytics', 'Owen Grant', 'lost', 30000, '2026-05-29'],
  ['Brewery sensors', 'Saltmarsh Brewing', 'Daniel Ortiz', 'lost', 9500, '2026-03-18'],
  ['Research tool', 'Kestrel Legal', 'Jonas Berg', 'lost', 19000, '2026-02-06'],
];

const DEALS = RAW.map(([name, org, contact, st, value, close]) => {
  const d = new Date(close + 'T00:00:00');
  return {
    name, org, contact, stage: st, value, close: d,
    prob: stage(st).prob,
    late: OPEN.includes(st) && d < TODAY,
  };
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const wonByMonth = MONTHS.map((_, m) => DEALS.filter((d) => d.stage === 'won' && d.close.getMonth() === m));
const REVENUE = wonByMonth.map((ds) => ds.reduce((a, d) => a + d.value, 0));
const WON_COUNT = wonByMonth.map((ds) => ds.length);

function totals(key) {
  const ds = DEALS.filter((d) => d.stage === key);
  const value = ds.reduce((a, d) => a + d.value, 0);
  const expected = ds.reduce((a, d) => a + (d.value * d.prob) / 100, 0);
  return { count: ds.length, value, expected };
}
const openDeals = DEALS.filter((d) => OPEN.includes(d.stage));
const OPEN_VALUE = openDeals.reduce((a, d) => a + d.value, 0);
const OPEN_EXPECTED = openDeals.reduce((a, d) => a + (d.value * d.prob) / 100, 0);
const LATE_COUNT = openDeals.filter((d) => d.late).length;

// Value of deals that reached each stage in the last 12 months (from stage history).
const FUNNEL = [
  { key: 'new', count: 50, value: 1042000 },
  { key: 'qualified', count: 41, value: 918500 },
  { key: 'proposal', count: 33, value: 802000 },
  { key: 'negotiation', count: 27, value: 696300 },
  { key: 'won', count: 22, value: REVENUE.reduce((a, b) => a + b, 0) },
];

const FOLLOW_UPS = {
  overdue: [
    { type: 'call', text: 'Call Hannah Weiss about contract terms', on: 'Network upgrade', due: 'Dec 10', ago: '4 days overdue' },
    { type: 'email', text: 'Send the revised quote to Priya Nair', on: 'Route planning', due: 'Dec 11', ago: '3 days overdue' },
    { type: 'email', text: 'Send Jonas Berg the scope document', on: 'Case archive', due: 'Dec 12', ago: '2 days overdue' },
  ],
  upcoming: [
    { type: 'call', text: 'Product demo with Grace Liu', on: 'Fleet tracking', due: 'Dec 15', ago: 'Tomorrow' },
    { type: 'note', text: 'Check redlines from Isla Murray', on: 'Document management', due: 'Dec 16', ago: 'Wednesday' },
    { type: 'call', text: 'Agree rollout dates with Ravi Patel', on: 'Point of sale', due: 'Dec 17', ago: 'Thursday' },
    { type: 'email', text: 'Send sample menu boards to Marcus Lee', on: 'Menu boards', due: 'Dec 18', ago: 'Friday' },
    { type: 'call', text: 'Follow up with Nadia Costa on pricing', on: 'Booking engine', due: 'Dec 21', ago: 'Next Monday' },
  ],
};

const RECENT = [
  { type: 'stage', from: 'proposal', to: 'negotiation', text: 'Moved from Proposal to Negotiation', on: 'Document management', when: '2 hours ago' },
  { type: 'call', text: 'Legal review is done. Waiting on finance sign-off.', on: 'Network upgrade', who: 'Hannah Weiss', when: '3 hours ago' },
  { type: 'stage', from: 'negotiation', to: 'won', text: 'Moved from Negotiation to Won', on: 'Payroll integration', when: 'Yesterday' },
  { type: 'email', text: 'Sent support plan pricing for 2027', on: 'Annual support plan', who: 'Chloe Martin', when: 'Yesterday' },
  { type: 'note', text: 'Wants a pilot on 10 trucks before the full order.', on: 'Fleet tracking', who: 'Grace Liu', when: '2 days ago' },
  { type: 'stage', from: 'new', to: 'qualified', text: 'Moved from New to Qualified', on: 'Solar monitoring', when: '2 days ago' },
  { type: 'call', text: 'Walked through the tablet options.', on: 'Front desk tablets', who: 'Tom Becker', when: '3 days ago' },
  { type: 'stage', from: 'negotiation', to: 'lost', text: 'Moved from Negotiation to Lost', on: 'Event ticketing', when: '4 days ago' },
  { type: 'email', text: 'Shared case studies from two hotel groups.', on: 'Booking engine', who: 'Nadia Costa', when: '5 days ago' },
  { type: 'note', text: 'Budget confirmed for Q1.', on: 'Grid analytics', who: 'Maya Brooks', when: '6 days ago' },
];

// ---------- Formatting ----------
const money = (v) => 'US$' + Math.round(v).toLocaleString('en-US');
function shortMoney(v) {
  if (v >= 1e6) return 'US$' + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (v >= 1e3) return 'US$' + (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return 'US$' + v;
}
const MON = MONTHS;
const fmtDate = (d) => `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
const fmtShort = (d) => (d.getFullYear() === TODAY.getFullYear() ? `${MON[d.getMonth()]} ${d.getDate()}` : `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`);
const initials = (n) => n.split(' ').map((p) => p[0]).join('').slice(0, 2);
const pct = (a, b) => Math.round((a / b) * 100) + '%';

// ---------- Icons ----------
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  organizations: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M8 7h4M8 11h4M8 15h4M3 21h18"/>',
  contacts: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  deals: '<path d="M12 2v20"/><path d="M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
};
const icon = (name, size = 18, sw = 1.8) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

const NAV = [
  { key: 'dashboard', name: 'Dashboard' },
  { key: 'organizations', name: 'Organizations' },
  { key: 'contacts', name: 'Contacts' },
  { key: 'deals', name: 'Deals' },
  { key: 'pipeline', name: 'Pipeline' },
];

// ---------- Charts (plain SVG) ----------
function niceMax(v, ticks = 4) {
  const raw = v / ticks;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = [1, 2, 2.5, 5, 10].find((s) => s * p >= raw);
  return n * p * ticks;
}

function lineChart(el, { values, labels, color = '#118AB2', height = 240, fmt = shortMoney, ticks = 4, grid = '#E6EDEF', ink = 'rgba(7,59,76,.6)' }) {
  const W = el.clientWidth, H = height, m = { t: 14, r: 12, b: 28, l: 58 };
  const max = niceMax(Math.max(...values), ticks);
  const x = (i) => m.l + (i * (W - m.l - m.r)) / (values.length - 1);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / max);
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  let s = `<svg width="${W}" height="${H}" role="img" aria-label="Revenue won per month, last 12 months"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
  for (let k = 0; k <= ticks; k++) {
    const v = (max * k) / ticks;
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}" stroke-width="1"/>`;
    s += `<text x="${m.l - 10}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${ink}" font-family="JetBrains Mono, monospace">${fmt(v)}</text>`;
  }
  const pts = values.map((v, i) => `${x(i)},${y(v)}`);
  s += `<path d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(values.length - 1)},${y(0)} Z" fill="url(#${id})"/>`;
  s += `<path d="M${pts.join(' L')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  values.forEach((v, i) => {
    const last = i === values.length - 1;
    s += `<circle cx="${x(i)}" cy="${y(v)}" r="${last ? 5 : 3}" fill="${last ? color : '#fff'}" stroke="${color}" stroke-width="2"><title>${labels[i]}: ${money(v)}</title></circle>`;
    s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${ink}">${labels[i]}</text>`;
  });
  el.innerHTML = s + '</svg>';
}

function barChart(el, { values, labels, color = '#FFC145', height = 240, ticks = 4, grid = '#E6EDEF', ink = 'rgba(7,59,76,.6)', highlight = null, label = 'Deals won per month, last 12 months' }) {
  const W = el.clientWidth, H = height, m = { t: 14, r: 8, b: 28, l: 30 };
  const max = niceMax(Math.max(...values), ticks);
  const band = (W - m.l - m.r) / values.length;
  const bw = Math.min(28, band * 0.62);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / max);
  let s = `<svg width="${W}" height="${H}" role="img" aria-label="${label}">`;
  for (let k = 0; k <= ticks; k++) {
    const v = (max * k) / ticks;
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/>`;
    s += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${ink}" font-family="JetBrains Mono, monospace">${v}</text>`;
  }
  values.forEach((v, i) => {
    const cx = m.l + band * i + band / 2;
    const h = y(0) - y(v);
    const c = highlight === null || highlight === i ? color : color + '80';
    s += `<rect x="${cx - bw / 2}" y="${y(v)}" width="${bw}" height="${Math.max(h, 0)}" rx="4" fill="${c}"><title>${labels[i]}: ${v} deals won</title></rect>`;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${ink}">${labels[i]}</text>`;
  });
  el.innerHTML = s + '</svg>';
}

function sparkline(el, { values, color = '#118AB2', height = 36 }) {
  const W = el.clientWidth, H = height;
  const max = Math.max(...values), min = Math.min(...values);
  const x = (i) => 2 + (i * (W - 4)) / (values.length - 1);
  const y = (v) => 3 + (H - 6) * (1 - (v - min) / (max - min || 1));
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(' L');
  el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"><path d="M${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x(values.length - 1)}" cy="${y(values[values.length - 1])}" r="3" fill="${color}"/></svg>`;
}

function renderAllCharts(fn) {
  const go = () => fn();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
}
