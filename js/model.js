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

// משקלות הציון. ההכנסה היא הבסיס, ולכן הרכיב הכבד הוא כמה מההכנסה נשאר להשקעות.
const WEIGHTS = { save: 30, pace: 30, goals: 10, fixed: 10, log: 20 };
const PART_NAMES = { save: 'השקעות מתוך ההכנסה', pace: 'קצב מול התקציב', goals: 'התקדמות לקופות', fixed: 'סדר בקבועים', log: 'שלמות הרישום' };

// תחומים שלא זזים עם ההכנסה, לא למטה ולא למעלה: התחייבויות קבועות וכלל הלוטו
export const LOCKED_DEFAULT = new Set(['ins', 'fit', 'subs']);
// כללי החלוקה: כמה התחומים זזים מהעוגן, כמה עודף הולך קודם להשקעות, ותקציב לחודש בלי הכנסה
// method: 'anchors' = עוגנים שאתה קובע, 'pct' = כל תחום מקבל את האחוז שלו מההכנסה לפי ההוצאות בחודשים הקודמים. cap = כמה תחום יכול לעלות מעל הרגיל בשיטת האחוזים
export const PLAN_DEFAULT = { method: 'anchors', band: 0.4, cap: 0.4, investFloor: 2000, budget: null };

export function defaultSettings() {
  return {
    type: 'settings', mode: 'bridge',
    plan: Object.assign({}, PLAN_DEFAULT),
    cats: DEFAULT_CATS.map(c => Object.assign({ cap: 0, locked: LOCKED_DEFAULT.has(c.k) }, c)),
    rules: [], commitments: [], funds: [],
    savings: null, savingsAt: null, redLine: 3,
    income: { partial: 1500, target: 6000 },
    lottoLast: null,
    salary: { amount: null, day: 1 }, salaryPaid: {},
    plans: [], closes: {},
    portfolio: null, cushion: null, withdrawals: []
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

// מילון מובנה: מילות מפתח של בתי עסק ותחומים בישראל. עובד גם בלי חבילת פתיחה.
// הכללים שלך (מה שסיווגת בעצמך) תמיד גוברים עליו.
const BUILTIN = [
  ['eat', 'var', 'קפה,cafe,coffee,קופי,מסעד,פיצה,pizza,בורגר,burger,המבורגר,שווארמ,פלאפל,סושי,sushi,מאפי,מאפה,bakery,גלידה,wolt,וולט,תן ביס,10bis,סיבוס,cibus,מקדונל,mcdonald,ארומה,aroma,קופיקס,cofix,לנדוור,רולדין,roladin,בוטקה,ביסטרו,bistro,בראסרי,טאבון,חומוס,שניצל,קונדיטור,פאב,pub,דומינו,domino,kfc,בורגראנץ,אגדיר,ג\'ירף,giraffe,נונו,גולדה,shake,שייק,מזנון,דיינר,diner'],
  ['super', 'var', 'שופרסל,רמי לוי,ויקטורי,יוחננוף,טיב טעם,אושר עד,חצי חינם,am:pm,יינות ביתן,מגה,סופר,מכולת,כוורת,קרפור,carrefour,פרש מרקט,freshmarket,מינימרקט,שוק'],
  ['fuel', 'var', 'סונול,sonol,דור אלון,דלק,delek,yellow,ילו,טן,ten ,סדש,פז,paz,חניון,parking,פנגו,pango,cellopark,סלופארק,כביש 6,derech,רב קו,ravkav,רכבת'],
  ['ins', 'fixed', 'ביטוח,איילון,הראל,מגדל,הפניקס,כלל ביטוח,מנורה,ליברה,libra,מכבי,כללית,מאוחדת,לאומית,ביטוח לאומי'],
  ['fit', 'fixed', 'פיטנס,fitness,הולמס,holmes,gym,ג\'ים,יוגה,yoga,פילאטיס,pilates,crossfit,קרוספיט,סטודיו כושר'],
  ['groom', 'var', 'מספרה,barber,ברבר,ג\'וזפס,josef,טיפוח,סופר-פארם,סופר פארם,super-pharm,be ,קוסמטיק,cosmetic,ניו פארם,new pharm,בית מרקחת'],
  ['fun', 'var', 'סינמה,cinema,יס פלאנט,yes planet,הוט סינמה,כרטיס,ticket,eventim,לאן,leaan,זאפה,zappa,בארבי,מוזיאון,באולינג,bowling,escape,אסקייפ,פארק,הופעה,קומדי'],
  ['subs', 'fixed', 'נטפליקס,netflix,spotify,ספוטיפיי,apple.com,icloud,youtube,disney,chatgpt,openai,prime video,hbo,סלקום tv,yes,הוט,partner tv'],
  ['career', 'var', 'suno,סונו,claude,anthropic,צילום,סטודיו,studio,bandlab,canva,adobe,capcut,magnific,freepik,elevenlabs,distrokid,דיסטרוקיד,אודישן,סוכנות,ליהוק,casting,גיטר,guitar,כלי נגינה,music,מוזיק'],
  ['shop', 'var', 'aliexpress,עלי אקספרס,amazon,אמזון,shein,temu,ikea,איקאה,ace,אייס,מחסני חשמל,אלקטרה,ksp,באג,bug,איב,h&m,zara,castro,קסטרו,fox,פוקס,terminal x,טרמינל,next,נקסט,decathlon,דקטלון,max stock,מקס סטוק,הום סנטר,home center,ebay,etsy,apple store,istore,אייסטור'],
  ['lotto', 'var', 'מפעל הפיס,לוטו,lotto,טוטו,toto,winner,ווינר'],
  ['bit', 'var', 'ביט,bit,paybox,פייבוקס,pepper,פפר']
].map(([cat, kind, list]) => ({ cat, kind, keys: list.split(',').map(k => k.toLowerCase()).filter(Boolean) }));

export function categorize(settings, merchant, opts = {}) {
  const m = normMerchant(merchant);
  let best = null;
  for (const r of settings.rules || []) {
    if (r.match && m.includes(r.match) && (!best || r.match.length > best.match.length)) best = r;
  }
  if (best) return { cat: best.cat, kind: best.kind || 'var', src: 'rule' };
  // מילון: מחפשים את מילת המפתח הארוכה ביותר שמופיעה בשם
  const low = ' ' + m.toLowerCase() + ' ';
  const cats = new Set((settings.cats || []).filter(c => !c.hidden).map(c => c.k));
  let hit = null;
  for (const b of BUILTIN) {
    if (!cats.has(b.cat)) continue;
    for (const k of b.keys) {
      const ok = k.length <= 3 ? low.includes(' ' + k.trim() + ' ') : low.includes(k);
      if (ok && (!hit || k.length > hit.len)) hit = { cat: b.cat, kind: b.kind, len: k.length };
    }
  }
  if (hit) return { cat: hit.cat, kind: hit.kind, src: 'dict' };
  // ניחוש אחרון: קניות ומוצרים. מסומן כניחוש, ומופיע ברשימה לאישור
  if (opts.guess !== false && cats.has('shop')) return { cat: 'shop', kind: 'var', src: 'guess' };
  return null;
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
    for (const p of plansIn(settings, m, now)) bal += p.dir === 'in' ? Number(p.amount) || 0 : -(Number(p.amount) || 0);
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

// אירועים צפויים (הופעה, החזר, נסיעה) שעוד לא קרו, לפי החודש שלהם
export function plansIn(settings, m, now = today()) {
  return (settings.plans || []).filter(p => !p.done && p.date && ym(p.date) === m && p.date >= now);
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
    if (p && dayNum(t.date) - dayNum(p.date) <= 3 && (freq[ruleKey(t.merchant)] || 0) < 3 && Number(t.amount) >= 30 && !t.dupOk) out.push({ lvl: 'warn', k: 'dup:' + t.id, title: 'אולי חיוב כפול', text: t.merchant + ': ' + ils(t.amount, 2) + ' ₪ פעמיים תוך כמה ימים.', tx: t.id });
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
export function score(settings, txs, now = today(), incs = []) {
  const w = WEIGHTS;
  const pl = monthPlan(settings, txs, incs, now);
  const sA = withAlloc(settings, pl);
  const parts = {};
  parts.save = pl.source === 'budget' ? 50 : pl.invest > 0 ? clamp(pl.liveInvest / pl.invest * 100) : clamp((pl.gap > 0 ? 40 : 60) - (pl.fromInvest / Math.max(1, pl.allocFlex)) * 200);
  const cats = activeCats(sA).filter(c => c.cap > 0 && c.k !== 'fund');
  let pen = 0, tot = 0;
  for (const c of cats) { const p = pace(sA, txs, c, now); tot += c.cap; pen += Math.max(0, p.projected - c.cap); }
  parts.pace = tot ? clamp(100 - pen / tot * 250) : 70;
  const funds = (settings.funds || []).filter(f => !f.done && f.target > 0);
  parts.goals = funds.length ? clamp(funds.reduce((s, f) => s + Math.min(1, (f.saved || 0) / f.target), 0) / funds.length * 100 + 20) : 60;
  const al = alerts(sA, txs, now).filter(a => !String(a.k).startsWith('over:'));
  parts.fixed = clamp(100 - al.length * 18);
  const n0 = dayNum(now);
  const days = new Set(live(txs).filter(t => dayNum(t.date) > n0 - 14).map(t => t.date)).size;
  parts.log = clamp(days / 10 * 100);
  let total = 0, wsum = 0;
  for (const k in w) { total += parts[k] * w[k]; wsum += w[k]; }
  return { total: Math.round(total / wsum), parts: Object.keys(w).map(k => ({ k, name: PART_NAMES[k], val: Math.round(parts[k]), weight: w[k] })) };
}

// אותן הגדרות, כשהתקרה של כל תחום היא מה שהוקצה לו החודש ולא העוגן. כך הקצב, ההתרעות והביקורים מחושבים מול החודש האמיתי.
export function withAlloc(settings, pl) {
  const by = {}, us = {}; for (const r of pl.rows) { by[r.k] = r.over > 0 ? r.alloc : r.eff; us[r.k] = r.usual; }
  return Object.assign({}, settings, { cats: (settings.cats || []).map(c => by[c.k] != null ? Object.assign({}, c, { anchor: us[c.k] != null ? us[c.k] : c.cap, cap: by[c.k] }) : c) });
}

// ---------- תובנות ליועץ ----------
export function insights(settings, txs, now = today(), pl = null) {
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
  if (pl) {
    if (pl.source === 'budget') out.push('עוד לא נרשמה הכנסה החודש, אז החלוקה לפי התקציב שקבעת. הכנסה שתירשם תעדכן הכל מיד.');
    else if (pl.gap > 0) out.push('ההכנסה החודש לא מכסה גם אחרי צמצום של ' + Math.round(pl.band * 100) + '% בכל התחומים. חסרים ' + ils(pl.gap) + ' ₪, שיגיעו מהכרית.');
    else if (pl.fromInvest > 0) out.push('החריגות החודש גדולות מהמרווח וממה שהיה פנוי בתחומים אחרים, ולכן ' + ils(pl.fromInvest) + ' ₪ ירדו מההשקעות. כדאי להאט עד סוף החודש.');
    else if (pl.overSum > 0) out.push('חריגות של ' + ils(pl.overSum) + ' ₪ קוזזו' + (pl.fromBuffer ? ' מהמרווח' : '') + (pl.fromOthers ? (pl.fromBuffer ? ' ו' : ' ') + 'מתחומים עם מקום פנוי' : '') + '. ההשקעות לא נפגעו.');
    else if (pl.invest > 0) out.push('החודש מכוון להשקיע ' + ils(pl.invest) + ' ₪. חריגות נספגות קודם במרווח ובתחומים עם מקום פנוי, וכל מה שנחסך יתווסף להשקעות בסוף החודש.');
    const lot = pl.rows.find(r => r.k === 'lotto');
    if (lot && settings.lottoLast && lot.eff < Number(settings.lottoLast) && (pl.state === 'tight' || pl.state === 'short')) out.push('החודש הצפוף לא משאיר מקום לטופס לוטו בסכום של הקודם. אפשר לדלג החודש.');
  }
  if (!out.length) out.push('שבוע שקט: כל התחומים בקצב של התקציב.');
  return out;
}

// ---------- התאמה חודשית ----------
// שורה מהדוח מחליפה רישום ידני או אוטומטי באותו סכום, עד 3 ימים הפרש. הסיווג הידני נשמר.
export function reconcile(txs, rows) {
  const used = new Set();
  const plan = [];
  for (const r of rows) {
    const rk = ruleKey(r.merchant);
    // 1. בדיוק אותה שורה כבר יובאה: מדלגים. אם היא הייתה "בהמתנה" והיום היא סופית, מעדכנים אותה.
    const dupe = live(txs).find(t => !used.has(t.id) && t.source === 'import' && t.date === r.date && Math.abs(Number(t.amount) - r.amount) < 0.01 && ruleKey(t.merchant) === rk);
    if (dupe) { used.add(dupe.id); plan.push(dupe.pending && !r.pending ? { row: r, action: 'match', tx: dupe } : { row: r, action: 'skip' }); continue; }
    // 2. עסקה במטבע זר שהגיעה כ"בהמתנה" עם סכום משוער: מתחלפת בגרסה הסופית, גם אם הסכום השתנה
    const pend = live(txs).find(t => !used.has(t.id) && t.pending && t.fxEst && ruleKey(t.merchant) === rk && Math.abs(dayNum(t.date) - dayNum(r.date)) <= 3);
    if (pend) { used.add(pend.id); plan.push({ row: r, action: 'match', tx: pend }); continue; }
    // 3. רישום ידני או מאפל פיי באותו סכום, עד 3 ימים הפרש
    const cand = live(txs).find(t => !used.has(t.id) && t.source !== 'import' && t.wallet === 'isracard'
      && Math.abs(Number(t.amount) - r.amount) < 0.51 && Math.abs(dayNum(t.date) - dayNum(r.date)) <= 3);
    if (cand) { used.add(cand.id); plan.push({ row: r, action: 'match', tx: cand }); }
    else plan.push({ row: r, action: 'new' });
  }
  return plan;
}

// ---------- הכנסות ----------
export const INC_KINDS = [
  { k: 'career', name: 'משחק ומוזיקה' },
  { k: 'job', name: 'עבודה' },
  { k: 'other', name: 'אחר' }
];
export const incName = k => (INC_KINDS.find(x => x.k === k) || INC_KINDS[2]).name;
export const incIn = (incs, m) => incs.filter(i => ym(i.date) === m);
export const incTotal = (incs, m) => r2(incIn(incs, m).reduce((s, i) => s + Number(i.amount), 0));

// ---------- תוכנית החודש: ההכנסה היא הבסיס ----------
// 1. כמה כסף יש לחודש: מה שנכנס, ועוד הכנסה צפויה שסומנה כסגורה. בלי הכנסה: התקציב שקבעת.
// 2. תחומים נעולים (ביטוחים, כושר, מינויים) יורדים מלמעלה ולא זזים.
// 3. התחומים הגמישים זזים יחד מהעוגן שלהם (התקרה שבהגדרות), עד הטווח שקבעת לכל כיוון.
// 4. עודף הולך קודם להשקעות, עד רצפת ההשקעה. רק מעליה, חצי מהעודף מרחיב את התחומים.
// 5. חריגה בתחום, או הוצאה שלא סווגה, יורדות מיד מהשקעות החודש.
export const planOf = settings => Object.assign({}, PLAN_DEFAULT, settings.plan || {});
const r10 = x => Math.round(x / 10) * 10;

export const BUFFER_PCT = 0.05;
// החלק הקבוע של תחום: התחייבויות פעילות שלך שרשומות בו (מנוי לכלי בתחום הקריירה, למשל), עד גובה העוגן
export function fixedPart(settings, c) {
  if (c.locked) return Number(c.cap) || 0;
  const sum = (settings.commitments || []).filter(x => x.cat === c.k && x.payer === 'me' && x.status === 'active').reduce((s, x) => s + (Number(x.monthly) || 0), 0);
  return r2(Math.min(Number(c.cap) || 0, sum));
}

// הרגיל של כל תחום: ממוצע ההוצאה בשלושת החודשים הקודמים שיש בהם תנועות (בלי החודש הנוכחי)
export function usualByCat(txs, now = today(), n = 3) {
  const m0 = ym(now), months = [];
  const has = new Set(live(txs).map(t => ym(t.date)));
  for (let i = 1; i <= 12 && months.length < n; i++) { const m = addMonths(m0, -i); if (has.has(m)) months.push(m); }
  const out = {};
  for (const m of months) { const sp = spentByCat(txs, m); for (const k in sp) out[k] = (out[k] || 0) + sp[k]; }
  for (const k in out) out[k] = r2(Math.max(0, out[k]) / months.length);
  return { by: out, months };
}

export function monthPlan(settings, txs, incs, now = today()) {
  const m = ym(now), p = planOf(settings);
  const band = Math.min(0.5, Math.max(0, Number(p.band) || 0));
  const floor = Math.max(0, Number(p.investFloor) || 0);
  const cats = activeCats(settings);
  const method = p.method === 'pct' ? 'pct' : 'anchors', cap = Math.max(0, Number(p.cap) || 0);
  const hist = method === 'pct' ? usualByCat(txs, now) : null;
  const learned = !!(hist && hist.months.length);
  // בשיטת האחוזים "הרגיל" נלמד מההיסטוריה. תחום קבוע, או כשאין עדיין היסטוריה, נשען על העוגן.
  const base = cats.map(c => {
    const anchor = Number(c.cap) || 0, fx = fixedPart(settings, c);
    // פחות משלושה חודשי היסטוריה: החודשים החסרים מתמלאים מהעוגן, כדי שתחום לא יקבל אפס רק כי עוד לא היו בו הוצאות
    const nm = learned ? hist.months.length : 0;
    const usual = learned && !c.locked ? Math.max(fx, ((hist.by[c.k] || 0) * nm + anchor * Math.max(0, 3 - nm)) / Math.max(3, nm)) : anchor;
    return { c, anchor, usual, fx, va: r2(usual - fx) };
  });
  const F = r2(base.reduce((s, x) => s + x.fx, 0));
  const A = r2(base.reduce((s, x) => s + x.va, 0));
  const got = incTotal(incs || [], m);
  const expected = r2((settings.plans || []).filter(x => !x.done && x.dir === 'in' && x.sure !== false && x.date && ym(x.date) === m && x.date >= now).reduce((s, x) => s + (Number(x.amount) || 0), 0));
  let source = 'income', I = r2(got + expected);
  if (I <= 0) { source = 'budget'; I = p.budget != null && Number(p.budget) > 0 ? Number(p.budget) : r2(F + A); }
  const V = r2(I - F);
  let k = 1;
  if (method === 'pct') {
    // כל תחום מקבל את האחוז שלו ממה שנשאר אחרי הקבועים. ההשקעות לוקחות קודם עד הרצפה, ותחום לא עולה מעל הרגיל ועוד התקרה. אין רצפה: פחות הכנסה, פחות לכל תחום.
    const dist = Math.max(0, V >= A ? V - Math.min(V - A, floor) : V);
    k = A > 0 ? Math.min(1 + cap, dist / A) : 1;
  } else if (A > 0 && V >= A) k = 1 + Math.min(band, Math.max(0, V - A - floor) / 2 / A);
  else if (A > 0) k = Math.max(1 - band, V / A);
  // החלק המשתנה של כל תחום זז יחד, ו־5% ממנו יוצאים למרווח החודשי שסופג חריגות קטנות
  const sp = spentByCat(txs, m);
  let pot = 0;
  const rows = base.map(({ c, anchor, usual, fx, va }) => {
    const full = va > 0 ? r10(va * k) : 0;
    pot += full;
    const vAlloc = va > 0 ? r10(full * (1 - BUFFER_PCT)) : 0;
    const alloc = r2(fx + vAlloc);
    const spent = r2(sp[c.k] || 0);
    const minAlloc = method === 'pct' ? fx : r2(fx + (va > 0 ? Math.min(vAlloc, r10(va * (1 - band))) : 0));
    return { k: c.k, name: c.name, icon: c.icon, locked: !!c.locked, anchor, usual: r2(usual), share: A > 0 && va > 0 ? va / A : 0, fixedPart: fx, alloc, spent, minAlloc, over: r2(Math.max(0, spent - alloc)), trim: 0 };
  });
  pot = r2(pot);
  const buffer = r2(pot - rows.reduce((s, r) => s + (r.alloc - r.fixedPart), 0));
  // חסר אמיתי רק כשהתחומים כבר בצמצום המקסימלי. פערי עיגול קטנים לא נחשבים חסר.
  const atFloor = method === 'pct' ? V < 0 : A > 0 && V < A * (1 - band);
  const invest = r2(Math.max(0, V - pot)), gap = atFloor ? r2(Math.max(0, pot - V)) : 0;
  // מפל הקיזוז: חריגה נספגת קודם במרווח, אחר כך במה שלא הוצא בתחומים אחרים (עד הרצפה שלהם), ורק בסוף בהשקעות
  const unsorted = r2(sp.none || 0);
  const over = rows.filter(r => r.over > 0).sort((a, b) => b.over - a.over);
  const overSum = r2(over.reduce((s, r) => s + r.over, 0) + unsorted);
  const fromBuffer = r2(Math.min(buffer, overSum));
  let rest = r2(overSum - fromBuffer);
  const donors = rows.filter(r => !r.over && r.alloc - r.fixedPart > 0).map(r => ({ r, room: Math.max(0, Math.min(r.alloc - r.spent, r.alloc - r.minAlloc)) })).filter(d => d.room > 0);
  const roomSum = donors.reduce((s, d) => s + d.room, 0);
  const take = Math.min(rest, roomSum);
  if (take > 0) {
    let given = 0;
    donors.sort((a, b) => b.room - a.room).forEach((d, i) => {
      const t = i === donors.length - 1 ? Math.min(d.room, Math.round(take - given)) : Math.min(d.room, Math.round(take * d.room / roomSum));
      d.r.trim = t; given += t;
    });
    if (given < take && donors.length) { const d = donors[0]; const extra = Math.min(d.room - d.r.trim, Math.round(take - given)); d.r.trim += extra; given += extra; }
    rest = r2(rest - given);
  }
  for (const r of rows) { r.eff = r2(r.alloc - r.trim); r.left = r2(r.eff - r.spent); }
  const fromInvest = r2(Math.max(0, rest));
  const trims = rows.filter(r => r.trim > 0).sort((a, b) => b.trim - a.trim).map(r => ({ k: r.k, name: r.name, amt: r.trim }));
  const fromOthers = r2(trims.reduce((s, t) => s + t.amt, 0));
  const bufferLeft = r2(buffer - fromBuffer);
  const liveInvest = r2(invest - gap - fromInvest);
  const flexRows = rows.filter(r => r.alloc - r.fixedPart > 0 || !r.locked);
  const allocFlex = r2(flexRows.reduce((s, r) => s + r.alloc, 0) + buffer);
  const spentFlex = r2(flexRows.reduce((s, r) => s + r.spent, 0));
  const left = r2(flexRows.reduce((s, r) => s + Math.max(0, r.eff - r.spent), 0) + bufferLeft);
  const day = Number(now.slice(8, 10)), daysLeft = dim(m) - day + 1;
  const state = gap > 0 ? 'short' : k < 0.995 ? 'tight' : k > 1.005 ? 'roomy' : 'normal';
  return {
    m, method, cap, learned, histMonths: hist ? hist.months : [], source, income: I, got, expected, fixed: F, anchors: A, k: Math.round(k * 1000) / 1000, pct: Math.round((k - 1) * 100),
    band, floor, invest, gap, rows, over, unsorted, overSum, buffer, fromBuffer, bufferLeft, trims, fromOthers, fromInvest,
    liveInvest, allocFlex, spentFlex, left, perDay: left > 0 ? Math.floor(left / daysLeft) : 0, daysLeft, state,
    spentAll: monthTotal(txs, m)
  };
}
export const STATE_NAME = { short: 'חודש חסר', tight: 'חודש מצומצם', normal: 'חודש רגיל', roomy: 'חודש מרווח' };

// סוף חודש: כמה באמת נשאר, כלומר מה שנכנס פחות כל מה שיצא. זה הסכום שאפשר להעביר להשקעות.
export function monthLeftover(txs, incs, m) {
  const inc = incTotal(incs || [], m), out = monthTotal(txs, m);
  return { inc, out, left: r2(inc - out), transfer: inc > 0 ? Math.max(0, Math.floor((inc - out) / 50) * 50) : 0 };
}

// ---------- משכורת לעצמך ----------
// סכום קבוע שעובר פעם בחודש מהחיסכון לחשבון השוטף. ברירת מחדל: התקציב, מעוגל למעלה ל־50.
export function salaryPlan(settings, now = today()) {
  const auto = Math.ceil(totalBudget(settings) / 50) * 50;
  const amount = Number((settings.salary || {}).amount) || auto;
  const day = Number((settings.salary || {}).day) || 1;
  const m = ym(now);
  const paid = !!(settings.salaryPaid || {})[m];
  const due = !paid && Number(now.slice(8, 10)) >= day;
  let left = null, aboveRed = null;
  if (settings.savings != null && amount > 0) {
    const red = (Number(settings.redLine) || 3) * totalBudget(settings);
    left = Math.floor(Number(settings.savings) / amount);
    aboveRed = Math.max(0, Math.floor((Number(settings.savings) - red) / amount));
  }
  return { amount, auto, day, paid, due, left, aboveRed, m };
}

// ---------- סיכום שבועי ----------
const weekStart = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - x.getDay()); return iso(x); };
export const weekKey = (now = today()) => weekStart(now);
export function weekReview(settings, txs, incs, now = today()) {
  const thisStart = weekStart(now);
  const s0 = iso(new Date(Date.parse(thisStart + 'T12:00:00') - 7 * 864e5));
  const e0 = iso(new Date(Date.parse(thisStart + 'T12:00:00') - 864e5));
  const wk = live(txs).filter(t => t.date >= s0 && t.date <= e0 && Number(t.amount) > 0);
  const routine = wk.filter(t => t.kind === 'var');
  const varCats = activeCats(settings).filter(c => c.k !== 'fund' && !(settings.commitments || []).some(x => x.cat === c.k && x.payer === 'me' && x.status === 'active'));
  const wcap = r2(varCats.reduce((s, c) => s + (Number(c.cap) || 0), 0) * 7 / 30.4);
  const spent = r2(routine.reduce((s, t) => s + Number(t.amount), 0));
  const eat = routine.filter(t => t.cat === 'eat');
  const by = {};
  for (const t of routine) by[t.cat] = (by[t.cat] || 0) + Number(t.amount);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  const big = [...wk].sort((a, b) => b.amount - a.amount)[0];
  const inc = r2(incs.filter(i => i.date >= s0 && i.date <= e0).reduce((s, i) => s + Number(i.amount), 0));
  const lines = [];
  if (!wk.length) lines.push('בשבוע שעבר לא נרשמה אף תנועה. אם היו הוצאות, כדאי להוסיף אותן, או לחכות לדוח.');
  else {
    lines.push('בשבוע שעבר יצאו ' + ils(spent) + ' ₪ על השגרה המשתנה, מול ' + ils(wcap) + ' ₪ שמתאימים לתקציב השבועי. ' + (spent <= wcap ? 'שבוע בתוך המסגרת.' : 'חריגה של ' + ils(spent - wcap) + ' ₪.'));
    if (eat.length) lines.push('אוכל בחוץ: ' + eat.length + ' ביקורים, ' + ils(eat.reduce((s, t) => s + Number(t.amount), 0)) + ' ₪.');
    if (top && top[0] !== 'eat') lines.push('הכי הרבה הלך על ' + catOf(settings, top[0]).name + ': ' + ils(top[1]) + ' ₪.');
    if (big && big.amount >= 150) lines.push('ההוצאה הגדולה: ' + big.merchant + ', ' + ils(big.amount) + ' ₪.');
  }
  if (inc) lines.push('נכנסו ' + ils(inc) + ' ₪ הכנסות.');
  return { from: s0, to: e0, spent, wcap, inc, lines, ok: spent <= wcap };
}

// ---------- סגירת חודש ----------
export function monthClose(settings, txs, incs, m) {
  const list = inMonth(txs, m);
  const imported = list.filter(t => t.source === 'import').length;
  const uncat = list.filter(t => !t.cat).length;
  const routine = routineTotal(txs, m), total = monthTotal(txs, m), once = r2(total - routine);
  const budget = totalBudget(settings) - (Number((catOf(settings, 'fund')).cap) || 0);
  const sp = spentByCat(txs, m);
  const rows = activeCats(settings).filter(c => c.k !== 'fund' && (c.cap > 0 || sp[c.k])).map(c => ({ k: c.k, name: c.name, icon: c.icon, spent: sp[c.k] || 0, cap: Number(c.cap) || 0, diff: r2((Number(c.cap) || 0) - (sp[c.k] || 0)) })).sort((a, b) => a.diff - b.diff);
  const prev = addMonths(m, -1), prevRoutine = routineTotal(txs, prev);
  const inc = incTotal(incs, m);
  const lot = list.filter(t => t.cat === 'lotto' && Number(t.amount) > 0);
  return { m, imported, uncat, routine, total, once, budget: r2(budget), rows, prev, prevRoutine, inc, lotto: lot.length, lottoAmt: lot.length ? Number(lot[0].amount) : null, net: r2(inc - total) };
}

// ---------- ספר הקריירה ----------
// הכנסות ממשחק ומוזיקה מול כל מה שיצא על הקריירה (שוטף וחד־פעמי), לפי חודשים
export function careerBook(txs, incs, year) {
  const months = [];
  for (let i = 1; i <= 12; i++) {
    const m = year + '-' + pad(i);
    const out = r2(inMonth(txs, m).filter(t => t.cat === 'career').reduce((s, t) => s + Number(t.amount), 0));
    const inn = r2(incIn(incs, m).filter(x => x.kind === 'career').reduce((s, x) => s + Number(x.amount), 0));
    if (out || inn) months.push({ m, in: inn, out, net: r2(inn - out) });
  }
  const tin = r2(months.reduce((s, x) => s + x.in, 0)), tout = r2(months.reduce((s, x) => s + x.out, 0));
  const items = live(txs).filter(t => t.cat === 'career' && t.date.startsWith(year)).sort((a, b) => b.amount - a.amount).slice(0, 5);
  const gigs = incs.filter(x => x.kind === 'career' && x.date.startsWith(year)).sort((a, b) => b.date.localeCompare(a.date));
  return { year, months, in: tin, out: tout, net: r2(tin - tout), items, gigs };
}

// ---------- הצעת חלוקה ----------
// לכל תחום: ממוצע שני החודשים המלאים האחרונים, התאמה למצב החיים, ועיגול ל־10.
// בתחום שיש בו התחייבויות: סכום ההתחייבויות הפעילות, כי עליהן אין מה להתמקח.
export function suggestBudget(settings, txs, now = today()) {
  const m1 = addMonths(ym(now), -1), m2 = addMonths(ym(now), -2);
  const a = spentByCat(txs, m1), b = spentByCat(txs, m2);
  const has2 = inMonth(txs, m2).length > 0;
  const trim = {}; // העיקרון החדש: ההצעה היא ממוצע אמיתי, והקיצוץ קורה בחלוקה החודשית ולא בעוגן
  return activeCats(settings).map(c => {
    const cur = Number(c.cap) || 0;
    const fixed = (settings.commitments || []).filter(x => x.cat === c.k && x.payer === 'me' && x.status === 'active').reduce((s, x) => s + (Number(x.monthly) || 0), 0);
    let sug = cur, why = 'נשאר כמו שהוא';
    if (c.k === 'fund') { why = 'הקרן נקבעת לפי הקופות, לא לפי ההיסטוריה'; }
    else if (c.k === 'lotto') { sug = Number(settings.lottoLast) || cur; why = 'לפי כלל הלוטו: הטופס הקודם'; }
    else if (fixed > 0) { sug = Math.ceil(fixed / 10) * 10; why = 'סכום ההתחייבויות הפעילות: ' + ils(fixed, 2) + ' ₪'; }
    else if (c.locked) { const last = Math.ceil((a[c.k] || 0) / 10) * 10; sug = Math.max(cur, last); why = last > cur ? 'תחום קבוע: בחודש שעבר יצא יותר מהעוגן' : 'תחום קבוע: לא יורד לפי ממוצע'; }
    else {
      const has1 = inMonth(txs, m1).length > 0;
      const avg = has2 ? ((a[c.k] || 0) + (b[c.k] || 0)) / 2 : has1 ? (a[c.k] || 0) : pace(settings, txs, c, now).projected;
      if (avg > 0 || cur > 0) {
        const f = trim[c.k] || 1;
        sug = Math.max(Math.ceil(avg * f / 10) * 10, cur ? Math.ceil(cur * 0.5 / 10) * 10 : 0);
        why = (has2 ? 'ממוצע חודשיים' : inMonth(txs, m1).length ? 'החודש שעבר' : 'הקצב של החודש הזה') + ': ' + ils(avg) + ' ₪' + (f < 1 ? ', פחות ' + Math.round((1 - f) * 100) + '% במצב הנוכחי' : '') + (sug > Math.ceil(avg * f / 10) * 10 ? '. לא יורדים מתחת לחצי מהתקרה בבת אחת' : '');
      }
    }
    return { k: c.k, name: c.name, icon: c.icon, cur, sug, why };
  });
}

// ---------- ניקוי נתונים ----------
// כל מה שנקרא מהכספת או מקובץ מיובא עובר כאן, כדי שערך משובש או זדוני לא יגיע למסך או לחישוב.
const ICONS = new Set(['coffee', 'shield', 'dumbbell', 'scissors', 'fuel', 'ticket', 'star', 'coins', 'bag', 'cart', 'clover', 'play', 'box', 'laptop', 'plane', 'dot']);
const num = (v, d = 0, lo = -1e7, hi = 1e7) => { const x = Number(v); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const str = (v, max = 120) => String(v == null ? '' : v).slice(0, max);
const idOk = v => /^[\w-]{1,64}$/.test(String(v || ''));
const dateOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const ymOk = v => /^\d{4}-\d{2}$/.test(String(v || ''));
const kOk = v => /^[a-z][a-z0-9_]{0,23}$/.test(String(v || ''));
export function cleanSettings(raw) {
  const d = defaultSettings(), s = Object.assign({}, d, raw || {});
  s.mode = MODES.some(m => m.k === s.mode) ? s.mode : 'bridge';
  s.cats = (Array.isArray(s.cats) ? s.cats : d.cats).filter(c => c && kOk(c.k)).slice(0, 40).map(c => ({ k: c.k, name: str(c.name, 40) || c.k, icon: ICONS.has(c.icon) ? c.icon : 'dot', cap: num(c.cap, 0, 0, 1e6), period: c.period === 'week' ? 'week' : undefined, hidden: !!c.hidden, locked: typeof c.locked === 'boolean' && !(c.k === 'lotto' && !(raw && raw.lockV >= 2)) ? c.locked : LOCKED_DEFAULT.has(c.k) }));
  s.lockV = 2; // לוטו הוא בחירה ולא חובה: גרסה 2 מבטלת את הנעילה הישנה שלו פעם אחת
  if (!s.cats.length) s.cats = d.cats;
  const catK = new Set(s.cats.map(c => c.k));
  s.rules = (Array.isArray(s.rules) ? s.rules : []).filter(r => r && r.match && catK.has(r.cat)).slice(0, 2000).map(r => ({ match: str(normMerchant(r.match), 60), cat: r.cat, kind: KINDS[r.kind] ? r.kind : 'var' }));
  s.commitments = (Array.isArray(s.commitments) ? s.commitments : []).filter(c => c && idOk(c.id)).slice(0, 200).map(c => ({ id: c.id, name: str(c.name, 60), cat: catK.has(c.cat) ? c.cat : 'subs', monthly: num(c.monthly, 0, 0, 1e5), payer: ['me', 'family', 'unknown'].includes(c.payer) ? c.payer : 'unknown', status: c.status === 'cancelled' ? 'cancelled' : 'active', match: str(normMerchant(c.match), 60), note: str(c.note, 120), method: str(c.method, 40) }));
  s.funds = (Array.isArray(s.funds) ? s.funds : []).filter(f => f && idOk(f.id)).slice(0, 50).map(f => ({ id: f.id, name: str(f.name, 40), icon: ICONS.has(f.icon) ? f.icon : 'box', target: num(f.target, 0, 0, 1e7), saved: num(f.saved, 0, 0, 1e7), due: ymOk(f.due) ? f.due : '', done: !!f.done }));
  s.plans = (Array.isArray(s.plans) ? s.plans : []).filter(p => p && idOk(p.id) && dateOk(p.date)).slice(0, 200).map(p => ({ id: p.id, name: str(p.name, 60), date: p.date, amount: num(p.amount, 0, 0, 1e7), dir: p.dir === 'in' ? 'in' : 'out', sure: p.sure !== false, done: !!p.done }));
  const closes = {};
  for (const [k, v] of Object.entries(s.closes && typeof s.closes === 'object' ? s.closes : {})) if (ymOk(k) && v) closes[k] = { at: dateOk(v.at) ? v.at : '', focus: str(v.focus, 90), invested: v.invested == null || v.invested === '' ? null : num(v.invested, null, 0, 1e7) };
  s.closes = closes;
  const paid = {};
  for (const [k, v] of Object.entries(s.salaryPaid && typeof s.salaryPaid === 'object' ? s.salaryPaid : {})) if (ymOk(k) && v) paid[k] = dateOk(v) ? v : true;
  s.salaryPaid = paid;
  const sal = s.salary && typeof s.salary === 'object' ? s.salary : {};
  s.salary = { on: !!sal.on, amount: sal.amount ? num(sal.amount, 0, 0, 1e6) : null, day: num(sal.day, 1, 1, 28) };
  s.savings = s.savings == null || s.savings === '' ? null : num(s.savings, null, 0, 1e9);
  s.savingsAt = dateOk(s.savingsAt) ? s.savingsAt : null;
  s.redLine = num(s.redLine, 3, 1, 24);
  const inc = s.income && typeof s.income === 'object' ? s.income : {};
  s.income = { partial: num(inc.partial, 1500, 0, 1e6), target: num(inc.target, 6000, 0, 1e6) };
  const pl = s.plan && typeof s.plan === 'object' ? s.plan : {};
  s.plan = { method: pl.method === 'pct' ? 'pct' : 'anchors', cap: num(pl.cap, PLAN_DEFAULT.cap, 0, 1), band: num(pl.band, PLAN_DEFAULT.band, 0, 0.5), investFloor: num(pl.investFloor, PLAN_DEFAULT.investFloor, 0, 1e6), budget: pl.budget == null || pl.budget === '' ? null : num(pl.budget, null, 0, 1e6) };
  s.lottoLast = s.lottoLast == null ? null : num(s.lottoLast, null, 0, 1e5);
  s.nick = str(s.nick, 30);
  const pf = s.portfolio && typeof s.portfolio === 'object' ? s.portfolio : null;
  s.portfolio = pf ? { value: num(pf.value, 0, 0, 1e9), cost: num(pf.cost, 0, 0, 1e9), at: dateOk(pf.at) ? pf.at : null } : null;
  const cu = s.cushion && typeof s.cushion === 'object' ? s.cushion : null;
  s.cushion = cu ? { amount: num(cu.amount, 0, 0, 1e8), floor: num(cu.floor, 0, 0, 1e8), at: dateOk(cu.at) ? cu.at : null } : null;
  s.withdrawals = (Array.isArray(s.withdrawals) ? s.withdrawals : []).filter(w => w && idOk(w.id) && dateOk(w.date)).slice(-500).map(w => ({ id: w.id, date: w.date, amount: num(w.amount, 0, 0, 1e7), gross: num(w.gross, 0, 0, 1e7), tax: num(w.tax, 0, 0, 1e7) }));
  if (s.portfolio || s.cushion) { const t = availableFromFunding(s); if (t != null) s.savings = t; }
  return s;
}
export function cleanTx(t) {
  if (!t || !dateOk(t.date)) return null;
  const amount = num(t.amount, NaN, -1e6, 1e6);
  if (!isFinite(amount)) return null;
  return Object.assign({}, t, { date: t.date, amount: r2(amount), merchant: str(normMerchant(t.merchant), 80), note: str(t.note, 200), cat: t.cat && kOk(t.cat) ? t.cat : null, kind: KINDS[t.kind] ? t.kind : 'var', wallet: WALLETS.some(w => w.k === t.wallet) ? t.wallet : 'isracard', source: ['manual', 'applepay', 'bit', 'import', 'inbox'].includes(t.source) ? t.source : 'manual' });
}
export function cleanInc(i) {
  if (!i || !dateOk(i.date)) return null;
  const amount = num(i.amount, NaN, 0, 1e7);
  if (!isFinite(amount) || amount <= 0) return null;
  return Object.assign({}, i, { amount: r2(amount), from: str(normMerchant(i.from), 60), kind: INC_KINDS.some(k => k.k === i.kind) ? i.kind : 'other' });
}

// ---------- מאיפה אני חי: תיק השקעות, כרית בעו״ש ומשיכות ----------
// אומדן בלבד: מס רווחי הון של 25% על הרווח הנומינלי. החישוב המדויק תלוי בתיק.
export const TAX = 0.25;
export function funding(settings) {
  const p = settings.portfolio || {}, c = settings.cushion || {};
  const value = Number(p.value) || 0, cost = Math.min(Number(p.cost) || value, value);
  const gain = Math.max(0, value - cost);
  const tax = r2(gain * TAX);
  const cushion = Number(c.amount) || 0, floor = Number(c.floor) || 0;
  const has = value > 0 || cushion > 0;
  return { has, value, cost, gain, tax, net: r2(value - tax), cushion, floor, total: r2(value - tax + cushion), gainShare: value ? gain / value : 0 };
}
// הסכום שהמאגר מודד: התיק נטו אחרי מס, ועוד הכרית
export const availableFromFunding = settings => { const f = funding(settings); return f.has ? f.total : null; };
// תרחיש ירידה בשוק: התיק יורד, המס יורד איתו, הכרית לא זזה
export function dropRunway(settings, drop = 0.2, sc = 'none', now = today()) {
  const f = funding(settings); if (!f.has || !f.value) return null;
  const v = f.value * (1 - drop), g = Math.max(0, v - f.cost);
  return runway(Object.assign({}, settings, { savings: r2(v - g * TAX + f.cushion) }), sc, null, now);
}
// כמה למשוך: מה שהחודש צפוי לעלות, פחות מה שיש בכרית מעל הרצפה
export function withdrawPlan(settings, txs, now = today()) {
  const f = funding(settings), m = ym(now);
  let projected = 0;
  for (const c of activeCats(settings)) projected += c.k === 'fund' ? (spentByCat(txs, m).fund || 0) : pace(settings, txs, c, now).projected;
  // כשהחודש עוד כמעט ריק, הקצב לא אומר כלום, אז מתכננים לפי התקציב
  const sparse = inMonth(txs, m).length < 3;
  if (sparse) projected = Math.max(projected, totalBudget(settings));
  projected = Math.round(projected);
  const spare = Math.max(0, f.cushion - f.floor);
  const need = Math.max(0, Math.ceil((projected - spare) / 50) * 50);
  const gross = f.gainShare ? Math.ceil(need / (1 - f.gainShare * TAX)) : need;
  const doneThisMonth = (settings.withdrawals || []).filter(w => ym(w.date) === m).reduce((s, w) => s + (Number(w.amount) || 0), 0);
  return { sparse, projected, spare, need, gross, taxEst: r2(gross - need), doneThisMonth, nextCharge: addMonths(m, 1) };
}
export function withdrawStats(settings, now = today()) {
  const y = now.slice(0, 4), list = (settings.withdrawals || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const yr = list.filter(w => w.date.startsWith(y));
  const sum = r2(yr.reduce((s, w) => s + (Number(w.amount) || 0), 0));
  const tax = r2(yr.reduce((s, w) => s + (Number(w.tax) || 0), 0));
  const months = new Set(yr.map(w => ym(w.date))).size;
  const budget = totalBudget(settings);
  const byMonth = {};
  for (const w of list) byMonth[ym(w.date)] = r2((byMonth[ym(w.date)] || 0) + Number(w.amount));
  const burn = budget || 1;
  const dayPer100 = Math.round(1200 / burn * 30.4); // 100 ₪ פחות בחודש, במשך שנה
  return { list, sum, tax, months, avg: months ? Math.round(sum / months) : 0, budget, byMonth, dayPer100 };
}
