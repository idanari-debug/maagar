// המוח של המאגר: תחומים, תקציב, קצב, מסלול, ציון, התרעות ותובנות.
// הכל חישוב טהור על נתונים מפוענחים בזיכרון. שום דבר כאן לא יוצא מהמכשיר.

export const KINDS = { var: 'משתנה', fixed: 'קבוע', once: 'חד־פעמי' };

// ברירת מחדל לתחומים. הסכומים עצמם נשמרים רק בכספת המוצפנת.
export const DEFAULT_CATS = [
  { k: 'eat', name: 'אוכל בחוץ', icon: 'coffee', period: 'week' },
  { k: 'ins', name: 'ביטוחים ובריאות', icon: 'shield' },
  { k: 'fit', name: 'כושר', icon: 'dumbbell' },
  { k: 'groom', name: 'טיפוח', icon: 'scissors' },
  { k: 'fuel', name: 'דלק', icon: 'fuel' },
  { k: 'fun', name: 'בילויים ותרבות', icon: 'ticket' },
  { k: 'career', name: 'השקעה בקריירה', icon: 'star' },
  { k: 'bit', name: 'שונות קטנות', icon: 'coins' },
  { k: 'shop', name: 'קניות ומוצרים', icon: 'bag' },
  { k: 'super', name: 'סופר ומכולת', icon: 'cart' },
  { k: 'lotto', name: 'לוטו', icon: 'clover' },
  { k: 'subs', name: 'מינויים ובידור', icon: 'play' },
  { k: 'fund', name: 'קרן חד־פעמי וקריירה', icon: 'box' }
];

export const WALLETS = [
  { k: 'isracard', name: 'ישראכרט' },
  { k: 'hatzdaa', name: 'בהצדעה' },
  { k: 'bit', name: 'ביט' },
  { k: 'onezero', name: 'וואן זירו' },
  { k: 'cash', name: 'מזומן' }
];

export const MODES = [
  { k: 'bridge', name: 'גישור', desc: 'תקופה בלי הכנסה קבועה. הכי חשוב: כמה זמן החיסכון מחזיק.' },
  { k: 'transition', name: 'מעבר', desc: 'הכנסה חלקית או לא סדירה. הכי חשוב: לבנות כרית ולא לשרוף אותה.' },
  { k: 'stable', name: 'יציב', desc: 'משכורת קבועה. הכי חשוב: לחסוך כל חודש ולהתקדם למטרות.' },
  { k: 'self', name: 'עצמאי', desc: 'הכנסה משתנה מלקוחות. הכי חשוב: כרית, הפרשה למס ומשכורת קבועה לעצמך.' }
];

// משקלות הציון לפי מצב החיים
const WEIGHTS = {
  bridge: { runway: 35, pace: 30, goals: 10, fixed: 10, log: 15 },
  transition: { runway: 25, pace: 30, goals: 20, fixed: 10, log: 15 },
  stable: { runway: 15, pace: 25, goals: 35, fixed: 10, log: 15 },
  self: { runway: 30, pace: 25, goals: 15, fixed: 10, log: 20 }
};
const PART_NAMES = { runway: 'מסלול וכרית', pace: 'קצב מול התקציב', goals: 'התקדמות לקופות', fixed: 'סדר בקבועים', log: 'שלמות הרישום' };

export function defaultSettings() {
  return {
    type: 'settings', mode: 'bridge',
    cats: DEFAULT_CATS.map(c => Object.assign({ cap: 0 }, c)),
    rules: [], commitments: [], funds: [],
    savings: null, savingsAt: null, redLine: 3,
    income: { partial: 1500, target: 6000 },
    lottoLast: null
  };
}

// ---------- עזרי תאריך ומספר ----------
export const r2 = x => Math.round(x * 100) / 100;
export const pad = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const ym = s => String(s).slice(0, 7);
export const today = () => iso(new Date());
export const dim = ymStr => { const [y, m] = ymStr.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const addMonths = (ymStr, n) => { const [y, m] = ymStr.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const dayNum = s => Math.floor(Date.parse(s + 'T12:00:00') / 86400000);
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const MONTHS_S = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
export const monthName = ymStr => { const [y, m] = ymStr.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
export const monthShort = ymStr => MONTHS_S[Number(ymStr.split('-')[1]) - 1];
export const ils = (n, dec = 0) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('he-IL', { minimumFractionDigits: dec, maximumFractionDigits: dec });

// ---------- סיווג ----------
export const normMerchant = s => String(s || '')
  .replace(/\d{4,}/g, ' ') // אף פעם לא שומרים רצף ספרות ארוך (מספרי כרטיס, חשבון, אסמכתא)
  .replace(/["'״׳]/g, '').replace(/\s+/g, ' ').trim();

export function categorize(settings, merchant) {
  const m = normMerchant(merchant);
  let best = null;
  for (const r of settings.rules || []) {
    if (r.match && m.includes(r.match) && (!best || r.match.length > best.match.length)) best = r;
  }
  return best ? { cat: best.cat, kind: best.kind || 'var' } : null;
}

// כלל חדש נלמד מבית העסק, בלי מספרי סניפים
export function ruleKey(merchant) {
  return normMerchant(merchant).replace(/\(.*?\)/g, '').replace(/\s+\d+$/, '').trim();
}

// בית העסק שייך להתחייבות רק אם שם ההתחייבות מופיע בו כמילה שלמה ("סונו" לא תופס את "סונול")
export const hasWord = (text, word) => !!word && (' ' + text + ' ').includes(' ' + word + ' ');

export function learnRule(settings, merchant, cat, kind) {
  const match = ruleKey(merchant);
  if (!match || match.length < 2) return settings;
  const rules = (settings.rules || []).filter(r => r.match !== match);
  rules.push({ match, cat, kind: kind || 'var' });
  return Object.assign({}, settings, { rules });
}

export const catOf = (settings, k) => (settings.cats || []).find(c => c.k === k) || { k, name: 'לא מסווג', icon: 'dot', cap: 0 };
export const activeCats = settings => (settings.cats || []).filter(c => !c.hidden);
export const totalBudget = settings => r2(activeCats(settings).reduce((s, c) => s + (Number(c.cap) || 0), 0));

// חד־פעמי נספר תמיד בקרן החד־פעמית ולא בשגרה
export const effCat = t => t.kind === 'once' ? 'fund' : t.cat;
export const live = txs => txs.filter(t => !t.deleted);
export const inMonth = (txs, m) => live(txs).filter(t => ym(t.date) === m);

export function spentByCat(txs, m) {
  const out = {};
  for (const t of inMonth(txs, m)) { const k = effCat(t) || 'none'; out[k] = r2((out[k] || 0) + Number(t.amount)); }
  return out;
}
export const monthTotal = (txs, m) => r2(inMonth(txs, m).reduce((s, t) => s + Number(t.amount), 0));
export const routineTotal = (txs, m) => r2(inMonth(txs, m).filter(t => t.kind !== 'once').reduce((s, t) => s + Number(t.amount), 0));

// ---------- קצב ----------
// משתנה: מה שכבר יצא + קצב יומי של 28 הימים האחרונים × הימים שנשארו.
// קבוע: מה שכבר יצא + התחייבויות פעילות שעוד לא חויבו החודש.
export function pace(settings, txs, cat, now = today()) {
  const m = ym(now);
  const days = dim(m), day = Number(now.slice(8, 10)), left = days - day;
  const spent = spentByCat(txs, m)[cat.k] || 0;
  const cap = Number(cat.cap) || 0;
  const n0 = dayNum(now);
  const recent = live(txs).filter(t => effCat(t) === cat.k && t.kind === 'var' && dayNum(t.date) > n0 - 28 && dayNum(t.date) <= n0);
  const rate = recent.reduce((s, t) => s + Number(t.amount), 0) / 28;
  const chargedN = {};
  const charges = inMonth(txs, m).filter(t => Number(t.amount) > 0).map(t => ruleKey(t.merchant));
  let pendingFixed = 0;
  for (const c of (settings.commitments || []).filter(c => c.cat === cat.k && c.payer === 'me' && c.status === 'active')) {
    const i = charges.findIndex(k => hasWord(k, ruleKey(c.match || c.name)));
    if (i >= 0) charges.splice(i, 1); else pendingFixed += Number(c.monthly) || 0;
  }
  const projected = cat.k === 'fund' ? spent : r2(spent + rate * left + pendingFixed);
  let status = 'ok';
  if (cap > 0 && spent > cap) status = 'over';
  else if (cap > 0 && projected > cap * 1.03 && spent > cap * 0.25) status = 'warn';
  return { spent, cap, projected, status, ratio: cap ? spent / cap : 0 };
}

// אוכל בחוץ בשבוע: כמה ביקורים עוד נכנסים בתקרה השבועית
export function weekVisits(settings, txs, now = today()) {
  const cat = catOf(settings, 'eat');
  if (!cat.cap) return null;
  const d = new Date(now + 'T12:00:00');
  const start = new Date(d); start.setDate(d.getDate() - d.getDay());
  const s0 = iso(start);
  const weekCap = cat.cap * 7 / dim(ym(now));
  const eat = live(txs).filter(t => t.cat === 'eat' && t.kind !== 'once' && Number(t.amount) > 0);
  const spentWeek = eat.filter(t => t.date >= s0 && t.date <= now).reduce((s, t) => s + Number(t.amount), 0);
  const n0 = dayNum(now);
  const last = eat.filter(t => dayNum(t.date) > n0 - 60);
  const avg = last.length >= 3 ? last.reduce((s, t) => s + Number(t.amount), 0) / last.length : 60;
  const room = weekCap - spentWeek;
  // גם בחודש שכבר חרג, לא מבטיחים ביקורים שהתקרה החודשית לא מכסה
  const monthRoom = cat.cap - (spentByCat(txs, ym(now)).eat || 0);
  const visits = Math.max(0, Math.floor(Math.min(room, monthRoom) / avg));
  return { visits, avg: Math.round(avg), weekCap: Math.round(weekCap), spentWeek: r2(spentWeek) };
}

// ---------- מסלול ----------
export function scenarioIncome(settings, sc) {
  return sc === 'none' ? 0 : sc === 'target' ? Number(settings.income.target) || 0 : Number(settings.income.partial) || 0;
}

export function runway(settings, sc = 'none', extra = null, now = today()) {
  if (settings.savings == null) return null;
  const burn = totalBudget(settings);
  const inc = scenarioIncome(settings, sc);
  const red = (Number(settings.redLine) || 3) * burn;
  const start = ym(now);
  let bal = Number(settings.savings);
  const pts = [{ m: start, bal }];
  let landing = null, redAt = null, months = null;
  const funds = (settings.funds || []).filter(f => !f.done);
  // החודש הנוכחי: רק החלק שנשאר ממנו
  const frac0 = (dim(start) - Number(now.slice(8, 10))) / dim(start);
  for (let i = 0; i < 60; i++) {
    const m = addMonths(start, i);
    const before = bal;
    const f = i === 0 ? frac0 : 1;
    bal -= (burn - inc) * f;
    for (const fd of funds) if (fd.due === m) bal -= Math.max(0, (Number(fd.target) || 0) - (Number(fd.saved) || 0));
    if (extra && extra.m === m) bal -= extra.amount;
    if (redAt === null && bal < red) redAt = m;
    if (landing === null && bal < 0) {
      landing = m;
      const drop = before - bal;
      months = r2((i === 0 ? 0 : i - 1 + frac0) + (drop > 0 ? before / drop : 0));
    }
    pts.push({ m: addMonths(start, i + 1), bal: r2(bal) });
    if (landing && i > 2 && bal < -red) break;
  }
  return { burn, inc, red, pts, landing, redAt, months: months == null ? (burn - inc > 0 ? null : Infinity) : Math.max(0, months), net: burn - inc };
}

export const runwayLabel = rw => !rw ? null : rw.months === Infinity ? 'יציב' : rw.months == null ? '60+' : rw.months.toFixed(1);

// ---------- התחייבויות והתרעות ----------
export function alerts(settings, txs, now = today()) {
  const out = [];
  const m = ym(now), prev = addMonths(m, -1);
  const cur = inMonth(txs, m), last = inMonth(txs, prev);
  const freq = {};
  for (const t of live(txs)) { const k = ruleKey(t.merchant); freq[k] = (freq[k] || 0) + 1; }

  const mx = cur.filter(t => /מקס/.test(t.merchant));
  if (mx.length) out.push({ lvl: 'bad', k: 'max', title: 'חיוב של מקס', text: 'מקס חייבו ' + (mx.length > 1 ? mx.length + ' פעמים, ' : '') + ils(mx.reduce((a, t) => a + Number(t.amount), 0)) + ' ₪. זה היה אמור להיות חד־פעמי.' });

  // חיוב כפול: אותו בית עסק ואותו סכום תוך 3 ימים, במקום שלא מבקרים בו הרבה
  const seen = new Map();
  for (const t of [...cur].sort((a, b) => a.date.localeCompare(b.date))) {
    const key = ruleKey(t.merchant) + '|' + Number(t.amount).toFixed(2);
    const p = seen.get(key);
    if (p && dayNum(t.date) - dayNum(p.date) <= 3 && (freq[ruleKey(t.merchant)] || 0) < 6 && !t.dupOk) out.push({ lvl: 'warn', k: 'dup:' + t.id, title: 'אולי חיוב כפול', text: t.merchant + ': ' + ils(t.amount, 2) + ' ₪ פעמיים תוך כמה ימים.', tx: t.id });
    seen.set(key, t);
  }

  const commits = settings.commitments || [];
  const ckey = c => ruleKey(c.match || c.name);
  const near = (a, b) => b && Math.abs(a - b) / b <= 0.05;
  for (const t of cur) {
    if (Number(t.amount) <= 0) continue;
    const k = ruleKey(t.merchant);
    const group = commits.filter(c => hasWord(k, ckey(c)));
    if (!group.length) continue;
    const name = group[0].name;
    if (group.every(c => c.status === 'cancelled')) out.push({ lvl: 'bad', k: 'back:' + k, title: 'מינוי שבוטל חזר', text: name + ' חייב שוב ' + ils(t.amount, 2) + ' ₪.' });
    else if (group.every(c => c.payer === 'family')) out.push({ lvl: 'warn', k: 'fam:' + k, title: 'חיוב שאמור להיות של בן משפחה', text: name + ' ירד מהכרטיס שלך.' });
    else {
      const mine = group.filter(c => c.payer === 'me' && c.status === 'active' && Number(c.monthly) > 0);
      if (mine.length && !mine.some(c => near(Number(t.amount), Number(c.monthly)))) {
        const best = mine.reduce((a, c) => Math.abs(c.monthly - t.amount) < Math.abs(a.monthly - t.amount) ? c : a);
        if (!out.some(o => o.k === 'price:' + k)) out.push({ lvl: 'warn', k: 'price:' + k + ':' + t.amount, title: 'מחיר השתנה', text: best.name + ': ' + ils(t.amount, 2) + ' ₪ במקום ' + ils(best.monthly, 2) + ' ₪.', cid: best.id, amount: t.amount });
      }
    }
  }

  // מינוי חדש: בית עסק שחויב בשני החודשים בסכום דומה, ולא מוגדר כהתחייבות
  const known = commits.map(c => ruleKey(c.match || c.name));
  for (const t of cur) {
    const k = ruleKey(t.merchant);
    if (t.kind === 'once' || known.some(x => hasWord(k, x))) continue;
    const p = last.find(x => ruleKey(x.merchant) === k && Math.abs(x.amount - t.amount) <= Math.max(1, t.amount * 0.05));
    if (p && (freq[k] || 0) <= 3 && !out.some(o => o.k === 'new:' + k)) out.push({ lvl: 'warn', k: 'new:' + k, title: 'נראה כמו מינוי חדש', text: t.merchant + ' חויב ' + ils(t.amount, 2) + ' ₪ גם בחודש שעבר.', merchant: t.merchant, amount: t.amount, cat: t.cat });
  }

  // כלל הלוטו: טופס אחד בחודש, בסכום של הטופס הקודם
  const lot = cur.filter(t => t.cat === 'lotto' && Number(t.amount) > 0);
  if (lot.length > 1) out.push({ lvl: 'bad', k: 'lotto-n', title: 'כלל הלוטו', text: 'יש ' + lot.length + ' טפסים החודש. הכלל שקבעת: טופס אחד בחודש.' });
  const lastForm = settings.lottoLast;
  if (lot.length && lastForm && Number(lot[0].amount) > Number(lastForm) + 0.5) out.push({ lvl: 'warn', k: 'lotto-a', title: 'כלל הלוטו', text: 'הטופס עלה ' + ils(lot[0].amount) + ' ₪, יותר מהטופס הקודם (' + ils(lastForm) + ' ₪).' });

  for (const c of activeCats(settings)) {
    const p = pace(settings, txs, c, now);
    if (p.status === 'over' && c.k !== 'fund') out.push({ lvl: 'bad', k: 'over:' + c.k, title: 'חריגה: ' + c.name, text: ils(p.spent) + ' ₪ מתוך ' + ils(c.cap) + ' ₪.' });
  }
  return out;
}

// ---------- ציון ----------
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
export function score(settings, txs, now = today()) {
  const w = WEIGHTS[settings.mode] || WEIGHTS.bridge;
  const rw = runway(settings, settings.mode === 'stable' ? 'target' : 'none', null, now);
  const months = rw ? (rw.months === Infinity ? 24 : rw.months == null ? 24 : rw.months) : null;
  const target = settings.mode === 'stable' ? 6 : 9;
  const parts = {};
  parts.runway = months == null ? 50 : clamp(months / target * 100);
  const cats = activeCats(settings).filter(c => c.cap > 0 && c.k !== 'fund');
  let pen = 0, tot = 0;
  for (const c of cats) { const p = pace(settings, txs, c, now); tot += c.cap; pen += Math.max(0, p.projected - c.cap); }
  parts.pace = tot ? clamp(100 - pen / tot * 250) : 70;
  const funds = (settings.funds || []).filter(f => !f.done && f.target > 0);
  parts.goals = funds.length ? clamp(funds.reduce((s, f) => s + Math.min(1, (f.saved || 0) / f.target), 0) / funds.length * 100 + 20) : 60;
  const al = alerts(settings, txs, now).filter(a => !String(a.k).startsWith('over:'));
  parts.fixed = clamp(100 - al.length * 18);
  const n0 = dayNum(now);
  const days = new Set(live(txs).filter(t => dayNum(t.date) > n0 - 14).map(t => t.date)).size;
  parts.log = clamp(days / 10 * 100);
  let total = 0, wsum = 0;
  for (const k in w) { total += parts[k] * w[k]; wsum += w[k]; }
  return { total: Math.round(total / wsum), parts: Object.keys(w).map(k => ({ k, name: PART_NAMES[k], val: Math.round(parts[k]), weight: w[k] })) };
}

// ---------- תובנות ליועץ ----------
export function insights(settings, txs, now = today()) {
  const out = [];
  const m = ym(now);
  const cats = activeCats(settings).filter(c => c.cap > 0 && c.k !== 'fund');
  const warn = cats.map(c => ({ c, p: pace(settings, txs, c, now) })).filter(x => x.p.status !== 'ok').sort((a, b) => (b.p.projected - b.p.cap) - (a.p.projected - a.p.cap));
  const wv = weekVisits(settings, txs, now);
  if (warn.length) {
    const { c, p } = warn[0];
    out.push(p.status === 'over'
      ? c.name + ' כבר עבר את התקרה: ' + ils(p.spent) + ' ₪ מתוך ' + ils(c.cap) + ' ₪.'
      : c.name + ' רץ מהר: בקצב הזה תסיים את החודש ב־' + ils(p.projected) + ' ₪, מול תקרה של ' + ils(c.cap) + ' ₪.');
  }
  if (wv && wv.visits <= 2) out.push('באוכל בחוץ נשארו השבוע ' + (wv.visits === 0 ? 'אפס ביקורים' : wv.visits === 1 ? 'ביקור אחד' : 'שני ביקורים') + ', לפי ממוצע של ' + wv.avg + ' ₪ לביקור.');
  const al = alerts(settings, txs, now).filter(a => a.lvl === 'warn' || a.lvl === 'bad').filter(a => !String(a.k).startsWith('over:'));
  if (al.length) out.push(al[0].title + ': ' + al[0].text);
  const prev = addMonths(m, -1);
  const a = routineTotal(txs, prev), b = routineTotal(txs, addMonths(m, -2));
  if (a && b && Math.abs(a - b) / b > 0.15) out.push('השגרה ב' + monthName(prev).split(' ')[0] + ' הייתה ' + (a > b ? 'גבוהה' : 'נמוכה') + ' ב־' + Math.round(Math.abs(a - b) / b * 100) + '% מהחודש שלפניו.');
  if (settings.savings == null) out.push('עוד לא הזנת את סכום החיסכון. בלעדיו אי אפשר לחשב כמה זמן המאגר מחזיק.');
  if (!out.length) out.push('שבוע שקט: כל התחומים בקצב של התקציב.');
  return out;
}

// ---------- התאמה חודשית ----------
// שורה מהדוח מחליפה רישום ידני או אוטומטי באותו סכום, עד 3 ימים הפרש. הסיווג הידני נשמר.
export function reconcile(txs, rows) {
  const used = new Set();
  const plan = [];
  for (const r of rows) {
    const cand = live(txs).find(t => !used.has(t.id) && t.source !== 'import' && t.wallet === 'isracard'
      && Math.abs(Number(t.amount) - r.amount) < 0.51 && Math.abs(dayNum(t.date) - dayNum(r.date)) <= 3);
    const dupe = live(txs).find(t => t.source === 'import' && t.date === r.date && Math.abs(Number(t.amount) - r.amount) < 0.01 && ruleKey(t.merchant) === ruleKey(r.merchant));
    if (dupe) { plan.push({ row: r, action: 'skip' }); continue; }
    if (cand) { used.add(cand.id); plan.push({ row: r, action: 'match', tx: cand }); }
    else plan.push({ row: r, action: 'new' });
  }
  return plan;
}
