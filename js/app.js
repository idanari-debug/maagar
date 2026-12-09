// המאגר: מסכים ופעולות.
import * as api from './api.js';
import * as store from './store.js';
import * as M from './model.js';
import * as IMP from './importer.js';
import * as PK from './passkey.js';
import { kv } from './db.js';

// לא נפתחים בתוך מסגרת של אתר אחר (הגנה מהטמעה, כי בגיטהאב אי אפשר לשלוח כותרת שחוסמת את זה)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('framed'); }
const root = document.getElementById('root');
const $ = s => root.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = { screen: 'boot', tab: 'home', txView: 'list', sheet: null, err: '', busy: false, keysRow: null, pkEnrolled: false, sc: 'partial', allCats: false, txMonth: M.ym(M.today()), autolock: 5, dismissed: new Set(), weekSeen: null, quick: null };

// ---------- אייקונים ----------
const P = {
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  dumbbell: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  scissors: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 18M8 15.5L20 6"/>',
  fuel: '<path d="M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M14 9h2l2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h5"/>',
  ticket: '<path d="M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 8v10"/>',
  star: '<path d="M12 3l2.5 5.5 6 .5-4.5 4 1.5 6-5.5-3.2L6.5 19 8 13 3.5 9l6-.5z"/>',
  coins: '<ellipse cx="9" cy="7" rx="5" ry="2.5"/><path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7M10 15.5c.6 1 2.4 1.5 4 1.5 2.8 0 5-1.1 5-2.5v-4c0-1.2-1.6-2.2-4-2.4"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>',
  cart: '<path d="M4 5h2l2 11h10l2-8H7M9 20h.01M17 20h.01"/>',
  clover: '<circle cx="12" cy="8" r="3"/><circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><path d="M12 13v8"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  box: '<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  plane: '<path d="M3 14l18-6-4 10-5-3-3 4v-5z"/>',
  dot: '<circle cx="12" cy="12" r="4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  wave: '<path d="M3 14c3-2 6 2 9 0s6 2 9 0M3 19c3-2 6 2 9 0s6 2 9 0M12 3v7"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/>',
  pool: '<path d="M4 7h16v10H4zM8 7V5h8v2"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  chev: '<path d="M15 6l-6 6 6 6"/>',
  chevR: '<path d="M9 6l6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  alert: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  inc: '<path d="M12 20V6M6 12l6-6 6 6M4 4h16"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  face: '<path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.6 1.3 4.4 1.3 6 0"/>'
};
const ic = (k, s = 18, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || P.dot}</svg>`;
const DROP = (w = 20, h = 26) => `<svg width="${w}" height="${h}" viewBox="0 0 22 28" aria-hidden="true"><path d="M11 2C11 2 2 13 2 18a9 9 0 0 0 18 0C20 13 11 2 11 2Z" fill="currentColor"/></svg>`;
const LOGO = s => `<img src="icons/icon-192.png" width="${s}" height="${s}" alt="הלוגו של המאגר" style="border-radius:${Math.round(s * 0.23)}px;display:block" draggable="false">`;

// ---------- עזרים ----------
const fmt = (n, d = 0) => M.ils(Number(n) || 0, d);
const S = () => store.settings() || M.defaultSettings();
let toastT;
function toast(msg, undo) {
  const el = document.getElementById('toast');
  el.innerHTML = esc(msg) + (undo ? '<button id="tu">ביטול</button>' : '');
  el.classList.add('on');
  if (undo) document.getElementById('tu').onclick = () => { undo(); el.classList.remove('on'); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), undo ? 5000 : 2600);
}
function fail(e) { console.error(e); ui.busy = false; toast(e && e.message ? e.message : 'משהו השתבש'); render(); }
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב'; };
const dayLabel = d => { const t = M.today(); if (d === t) return 'היום'; const y = new Date(); y.setDate(y.getDate() - 1); if (d === M.iso(y)) return 'אתמול'; const [yy, mm, dd] = d.split('-'); return Number(dd) + '.' + Number(mm) + (yy !== t.slice(0, 4) ? '.' + yy.slice(2) : ''); };
const walletName = k => (M.WALLETS.find(w => w.k === k) || { name: '' }).name;
const SRC = { manual: '', applepay: 'אפל פיי', bit: 'ביט', import: 'מהדוח', inbox: 'אפל פיי' };

// ---------- רינדור ----------
function render() {
  const sc = $('.main'); const keep = sc ? { k: ui.tab + ui.txView, y: sc.scrollTop } : null;
  let h;
  if (ui.screen === 'boot') h = `<div class="gate"><div class="logo">${LOGO(56)}<span class="h1">המאגר</span></div><p class="hint">פותח את הכספת…</p></div>`;
  else if (ui.screen === 'main') h = vMain();
  else h = ({ auth: vAuth, mfa: vMfa, setup: vSetup, showRecovery: vShowRecovery, unlock: vUnlock, recover: vRecover })[ui.screen]();
  root.innerHTML = h + (ui.sheet ? vSheet() : '');
  const n = $('.main'); if (n && keep && keep.k === ui.tab + ui.txView) n.scrollTop = keep.y;
}

function gate(inner) {
  return `<div class="gate"><div class="logo">${LOGO(56)}<div><div class="h1">המאגר</div><div class="sub" style="margin-top:4px">הכסף שלך, נעול ומוצפן</div></div></div>${ui.err ? '<div class="err" role="alert">' + esc(ui.err) + '</div>' : ''}${inner}</div>`;
}
function vAuth() {
  return gate(`<form class="card" data-form="auth">
    <div class="field"><label for="em">מייל</label><input class="inp ltr" id="em" name="email" type="email" autocomplete="username" required></div>
    <div class="field"><label for="pw">סיסמת חשבון</label><input class="inp ltr" id="pw" name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn pri full" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'נכנס…' : 'כניסה'}</button>
  </form>
  <p class="hint">זה אותו חשבון כמו במגירה. את הכסף נועלת סיסמה נפרדת, סיסמת הכספת של המאגר, שלא יוצאת אף פעם מהמכשיר.</p>`);
}
function vMfa() {
  return gate(`<form class="card" data-form="mfa">
    <b class="h3">קוד אימות</b>
    <p class="hint">הקוד בן 6 הספרות מאפליקציית האימות. הוא מתחלף כל 30 שניות.</p>
    <div class="field"><label for="otp">קוד</label><input class="inp ltr" id="otp" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required style="font-size:22px;letter-spacing:6px;text-align:center"></div>
    <button class="btn pri full" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'בודק…' : 'אישור'}</button>
  </form><button class="btn full" data-a="signOut">התנתקות</button>`);
}
function vSetup() {
  return gate(`<form class="card" data-form="setup">
    <b class="h3">יצירת הכספת של המאגר</b>
    <p class="hint">סיסמת הכספת היא המפתח לכל המידע הכספי. ממנה נגזר המפתח שמצפין כל תנועה כאן במכשיר, לפני שהיא עולה לענן. השרת לא רואה אותה ולא יכול לשחזר אותה. כדאי שתהיה שונה מסיסמת הכספת של המגירה.</p>
    <div class="field"><label for="p1">סיסמת כספת (לפחות 10 תווים)</label><input class="inp ltr" id="p1" name="p1" type="password" autocomplete="new-password" minlength="10" required></div>
    <div class="field"><label for="p2">שוב, לאימות</label><input class="inp ltr" id="p2" name="p2" type="password" autocomplete="new-password" minlength="10" required></div>
    <button class="btn pri full" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'יוצר מפתחות…' : 'יצירת הכספת'}</button>
  </form>`);
}
function vShowRecovery() {
  return gate(`<div class="card">
    <b class="h3">מפתח השחזור שלך</b>
    <p class="hint">אם תשכח את סיסמת הכספת, זו הדרך היחידה לפתוח את המאגר. הוא מוצג עכשיו פעם אחת בלבד. כתוב אותו על דף ושמור אותו מחוץ לטלפון.</p>
    <div class="rk">${esc(ui.recoveryKey)}</div>
    <button class="btn full" data-a="copyRk">העתקה</button>
    <label class="check"><input type="checkbox" id="rkok"> שמרתי את מפתח השחזור במקום בטוח</label>
    <button class="btn pri full" data-a="rkDone">המשך</button>
  </div>`);
}
function vUnlock() {
  return gate(`${ui.pkEnrolled ? `<button class="btn pri full" style="min-height:56px;font-size:16px" data-a="pkUnlock" ${ui.busy ? 'disabled' : ''}>${ic('face', 22)} פתיחה בזיהוי פנים</button><p class="hint" style="text-align:center">או עם סיסמת הכספת:</p>` : ''}
  <form class="card" data-form="unlock">
    <div class="field"><label for="vp">סיסמת כספת</label><input class="inp ltr" id="vp" name="vp" type="password" autocomplete="current-password" required></div>
    ${ui.pkEnrolled ? '' : '<label class="check"><input type="checkbox" name="remember"> להשאיר פתוח במכשיר הזה עד שאנעל</label>'}
    <button class="btn ${ui.pkEnrolled ? '' : 'pri'} full" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'פותח…' : 'פתיחה'}</button>
  </form>
  <div class="grid2"><button class="btn" data-a="toRecover">שכחתי את הסיסמה</button><button class="btn" data-a="signOut">התנתקות</button></div>`);
}
function vRecover() {
  return gate(`<form class="card" data-form="recover">
    <b class="h3">שחזור עם מפתח השחזור</b>
    <div class="field"><label for="rkin">מפתח השחזור</label><input class="inp ltr" id="rkin" name="rk" autocomplete="off" required></div>
    <div class="field"><label for="n1">סיסמת כספת חדשה</label><input class="inp ltr" id="n1" name="n1" type="password" minlength="10" autocomplete="new-password" required></div>
    <div class="field"><label for="n2">שוב, לאימות</label><input class="inp ltr" id="n2" name="n2" type="password" minlength="10" autocomplete="new-password" required></div>
    <button class="btn pri full" type="submit" ${ui.busy ? 'disabled' : ''}>שחזור</button>
  </form><button class="btn full" data-a="toUnlock">חזרה</button>`);
}

// ---------- מבנה ראשי ----------
function vMain() {
  const body = ui.tab === 'tx' ? vTx() : ui.tab === 'funds' ? vFunds() : ui.tab === 'runway' ? vRunway() : vHome();
  const tab = (k, label, icon) => `<button class="nv ${ui.tab === k ? 'on' : ''}" data-a="tab" data-k="${esc(k)}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(icon, 22)}${label}</button>`;
  return `<div class="app"><main class="main" id="main">${store.S.warning ? '<div class="alert bad">' + esc(store.S.warning) + '</div>' : ''}${ui.inboxWarn ? '<div class="alert bad">' + esc(ui.inboxWarn) + '</div>' : ''}${body}</main>
  <nav class="nav" aria-label="ניווט">${tab('home', 'החודש', 'wave')}${tab('tx', 'תנועות', 'list')}<button class="drop" data-a="add" aria-label="הוצאה חדשה">${DROP()}</button>${tab('funds', 'קופות', 'pool')}${tab('runway', 'החיסכון', 'trend')}</nav></div>`;
}

function topBar(title, sub) {
  return `<div class="top"><div><p class="greet">${esc(sub)}</p><h1 class="h1">${esc(title)}</h1></div>
  <div class="row2"><button class="ib" data-a="settings" aria-label="הגדרות">${ic('gear', 18)}</button><button class="ib" data-a="lock" aria-label="נעילה">${ic('lock', 18)}</button></div></div>`;
}

function tankSvg(level) {
  // level 0..1: גובה פני המים. הקו האדום נמצא תמיד על 3 חודשים מתוך 12
  const top = 158 - 50 * Math.max(0, Math.min(1, level));
  const wave = (y, a) => `M0,${y} C50,${y - a} 100,${y + a} 150,${y} S250,${y - a} 300,${y} S400,${y + a} 450,${y} S550,${y - a} 600,${y} S700,${y + a} 750,${y} S850,${y - a} 900,${y} V204 H0 Z`;
  return `<svg class="waves" viewBox="0 0 450 204" preserveAspectRatio="none" aria-hidden="true">
  <g class="w1"><path d="${wave(top, 10)}" fill="#3E8E95"/></g>
  <g class="w2"><path d="${wave(top + 10, 8)}" fill="#1F5F66"/></g>
  <line x1="0" y1="142" x2="450" y2="142" stroke="#F49A8F" stroke-width="1.4" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/></svg>`;
}

function vHome() {
  const s = S(), txs = store.txs(), incs = store.incs(), now = M.today(), m = M.ym(now);
  const pl = M.monthPlan(s, txs, incs, now), sA = M.withAlloc(s, pl);
  const total = M.totalBudget(s);
  const sc = M.score(s, txs, now, incs);
  const monthHe = M.monthName(m).split(' ')[0];
  let projected = 0;
  for (const r of pl.rows) if (!r.locked) projected += r.k === 'fund' ? r.spent : M.pace(sA, txs, M.catOf(sA, r.k)).projected;
  projected = Math.round(projected);
  const hasBudget = total > 0;
  const stateCls = pl.state === 'short' ? 'bad' : pl.state === 'tight' ? 'warn' : '';

  const head = `<div class="top"><div><p class="greet">${esc(greet() + (s.nick ? ', ' + s.nick : ''))}</p><h1 class="h1">${esc(monthHe)}</h1></div>
  <div class="row2">${hasBudget ? `<button class="state ${stateCls}" data-a="explainHero">${esc(M.STATE_NAME[pl.state])}</button>` : ''}<button class="ib" data-a="settings" aria-label="הגדרות">${ic('gear', 18)}</button><button class="ib" data-a="lock" aria-label="נעילה">${ic('lock', 18)}</button></div></div>`;

  if (!hasBudget) return head + `<div class="card" style="display:flex;flex-direction:column;gap:10px"><p class="h3">עוד אין תקציב</p>
       <p class="hint">בלי עוגן לכל תחום אין ממה לחלק את ההכנסה. שתי דרכים מהירות: לייבא את חבילת הפתיחה, שיש בה את התקציב ואת בתי העסק שלך, או לבנות תקציב לפי מה שהוצאת בפועל.</p>
       <label class="btn pri full">${ic('upload', 18)} ייבוא חבילת הפתיחה<input type="file" id="importFile" style="display:none"></label>
       <button class="btn full" data-a="seed">טעינת חבילת הפתיחה בקוד</button>
       <button class="btn full" data-a="budgetFromHistory">תקציב לפי ההוצאות שלי</button></div>`;

  // 1. כמה נשאר להוציא בתחומים
  const left = pl.left, pct = pl.allocFlex ? Math.min(100, Math.max(0, pl.spentFlex / pl.allocFlex * 100)) : 0;
  const hero = `<div class="hero">
     <p class="k">${left >= 0 ? 'נשאר לך להוציא ב' + esc(monthHe) : 'חרגת מהתחומים של ' + esc(monthHe)}</p>
     <p class="v num ${left < 0 ? 'neg' : ''}">${fmt(Math.abs(left))} ₪</p>
     <div class="bar ${left < 0 ? 'over' : ''}" style="background:#24474C"><i style="width:${pct.toFixed(1)}%"></i></div>
     <p class="n">הוצאת ${fmt(pl.spentFlex)} מתוך ${fmt(pl.allocFlex)} לתחומים${pl.perDay ? ' · ' + fmt(pl.perDay) + ' ₪ ליום' : ''} · עוד ${pl.daysLeft} ימים</p>
     <p class="n" style="color:${projected > pl.allocFlex ? '#F4C58F' : '#9FD9B4'}">בקצב של היום תסיים ב־${fmt(projected)} ₪${projected > pl.allocFlex ? ', כלומר ' + fmt(projected - pl.allocFlex) + ' מעל. המרווח והתחומים יספגו קודם, ' + (pl.invest > 0 ? 'ורק אחריהם ההשקעות' : 'ואחריהם יחסר') : ', בתוך התחומים'}</p>
     <button class="lnk" data-a="explainHero">איך זה מחושב?</button></div>`;

  // 2. המפל: מה נכנס, ולאן זה זורם. משתנה עם כל הוצאה.
  const incList = M.incIn(incs, m).sort((a, b) => b.amount - a.amount);
  const incSub = pl.source === 'budget'
    ? 'עוד לא נרשמה הכנסה החודש, אז החלוקה לפי ' + (s.plan && s.plan.budget ? 'התקציב לחודש בלי הכנסה' : 'סכום העוגנים')
    : [incList.slice(0, 3).map(i => i.from + ' ' + fmt(i.amount)).join(' · '), pl.expected ? 'צפוי עוד ' + fmt(pl.expected) : ''].filter(Boolean).join(' · ');
  const lockedNames = pl.rows.filter(r => r.fixedPart > 0).map(r => r.locked ? r.name : r.name + ' (המנויים)').slice(0, 3).join(', ');
  const refWord = pl.method === 'pct' ? 'רגיל' : 'עוגנים';
  const flexSub = (pl.method === 'pct' ? 'לפי אחוזים · ' : '') + M.STATE_NAME[pl.state] + (pl.pct ? ' · ' + Math.abs(pl.pct) + '% ' + (pl.pct > 0 ? 'מעל ה' : 'מתחת ל') + refWord : ' · בדיוק לפי ה' + refWord);
  const inv = pl.liveInvest;
  let invSub, invCls = '';
  if (pl.source === 'budget') invSub = 'יעד ייקבע כשתירשם הכנסה';
  else if (inv < 0) { invCls = 'warn'; invSub = (pl.gap ? 'ההכנסה לא מכסה גם אחרי צמצום' : 'החריגות גדולות מכל המקום הפנוי') + ' · זה יגיע מהכרית'; }
  else if (pl.fromInvest > 0) { invCls = 'warn'; invSub = 'היעד היה ' + fmt(pl.invest) + ' · ירדו ' + fmt(pl.fromInvest) + ' אחרי שהמרווח והתחומים נגמרו'; }
  else invSub = pl.invest ? 'היעד של החודש · מוגן' : 'החודש הכל הולך לתחומים';
  const step = (cls, title, sub, val) => `<div class="wf-step ${cls}"><div><p class="t">${esc(title)}</p><p class="s">${esc(sub)}</p></div><b class="num">${val}</b></div>`;
  const domSub = flexSub + (pl.trims.length ? ' · קוזז מ: ' + pl.trims.slice(0, 3).map(t => t.name + ' ' + fmt(t.amt)).join(', ') : '');
  const bufSub = !pl.fromBuffer ? 'סופג חריגות קטנות · מה שלא ינוצל עובר להשקעות' : pl.bufferLeft ? 'ספג ' + fmt(pl.fromBuffer) + ' בחריגות · נשארו ' + fmt(pl.bufferLeft) + ', ויעברו להשקעות בסוף החודש' : 'ספג ' + fmt(pl.fromBuffer) + ' בחריגות · נוצל עד הסוף, חריגות נוספות יקוזזו מהתחומים';
  const water = `<div class="card wf"><div class="wf-in"><div><p class="stat-k">${pl.source === 'budget' ? 'התקציב של ' + esc(monthHe) : 'נכנס ב' + esc(monthHe)}</p><p class="wf-v num">${fmt(pl.income)} ₪</p></div><button class="chipbtn" data-a="newInc">+ הכנסה</button></div>
    <p class="sub" style="margin:2px 0 10px">${esc(incSub)}</p>
    <div class="wf-steps">
    ${step('', 'קבועים', (lockedNames || 'אין תחומים קבועים') + ' · לא זזים', fmt(pl.fixed))}
    ${step('mid', 'התחומים', domSub, fmt(pl.allocFlex - pl.buffer))}
    ${pl.buffer ? step('buf' + (pl.bufferLeft ? '' : ' empty'), 'מרווח לחריגות', bufSub, fmt(pl.bufferLeft) + '<span class="of"> / ' + fmt(pl.buffer) + '</span>') : ''}
    ${step('inv ' + invCls, inv < 0 ? 'מהכרית' : 'להשקעות', invSub, fmt(Math.abs(inv)))}
    </div></div>`;

  // 3. התרעות
  const al = M.alerts(sA, txs).filter(a => !ui.dismissed.has(m + a.k) && !String(a.k).startsWith('over:'));
  const alertsH = al.slice(0, 3).map(a => `<div class="alert ${a.lvl === 'bad' ? 'bad' : ''}" role="status">${ic('alert', 18)}<div><b>${esc(a.title)}</b>${esc(a.text)}</div>${a.cid ? `<button class="x" data-a="priceUpd" data-id="${esc(a.cid)}" data-v="${esc(a.amount)}">עדכון</button>` : ''}<button class="x" data-a="dismiss" data-k="${esc(a.k)}" aria-label="הבנתי">הבנתי</button></div>`).join('');

  // 4. התחומים, מול מה שהוקצה להם החודש
  const cats = M.activeCats(sA).filter(c => c.cap > 0 || (M.spentByCat(txs, m)[c.k] || 0) > 0).map(c => ({ c, p: M.pace(sA, txs, c) }));
  const rank = x => (x.p.status === 'over' ? 3 : x.p.status === 'warn' ? 2 : 0) + x.p.ratio - (x.c.locked ? 0.5 : 0);
  cats.sort((a, b) => rank(b) - rank(a));
  const wv = M.weekVisits(sA, txs);
  const shown = ui.allCats ? cats : cats.slice(0, 5);
  const rows = shown.map(({ c, p }) => catRow(c, p, c.k === 'eat' ? wv : null, pl.rows.find(r => r.k === c.k), pl)).join('');
  const review = M.inMonth(txs, m).filter(t => !t.cat || t.guess).length;
  const reviewH = review ? `<button class="alert" data-a="goReview" style="all:unset;cursor:pointer;display:flex;gap:10px;background:var(--warn-bg);color:var(--warn-ink);border-radius:14px;padding:10px 12px;font-size:13px">${ic('alert', 18)}<span><b style="display:block;font-size:14px">${review} תנועות לבדיקת תחום</b>האפליקציה ניחשה. אישור בלחיצה, והיא זוכרת לפעם הבאה</span></button>` : '';

  const tip = M.insights(sA, txs, now, pl)[0];
  return head + hero + water + homeCards(s, txs, now, pl) + alertsH + reviewH
    + `<div class="sec"><h2 class="h2">התחומים החודש</h2>${cats.length > 5 ? `<button class="lnk" data-a="allCats">${ui.allCats ? 'פחות' : 'כל ה־' + cats.length + ' ›'}</button>` : ''}</div>`
    + (rows ? `<div class="list">${rows}</div>` : `<div class="card empty-st">עוד אין הוצאות החודש. הוצאה שתוסיף, תשלום באפל פיי או דוח שתייבא יופיעו כאן.</div>`)
    + `<div class="stats"><button class="card" data-a="advisor" style="all:unset;cursor:pointer;flex:1;background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:12px 14px"><p class="stat-k">ציון כלכלי</p><p class="stat-v num">${sc.total}</p><p class="stat-n" style="color:${sc.total >= 70 ? 'var(--ok)' : sc.total >= 50 ? 'var(--warn-ink)' : 'var(--bad)'}">${sc.total >= 80 ? 'מצוין' : sc.total >= 70 ? 'טוב' : sc.total >= 50 ? 'צריך תשומת לב' : 'דורש טיפול'} · ממה הוא בנוי ›</p></button></div>`
    + `<button class="advisor" data-a="advisor"><span class="tl">${DROP(16, 20)}</span><span style="flex:1;min-width:0"><p class="k">היועץ</p><p class="v">${esc(tip)}</p></span><span style="color:#9FC3C6">${ic('chev', 18)}</span></button>`;
}

// כרטיסים שמופיעים רק כשיש להם זמן: משכורת, סיכום שבוע, סגירת חודש, והפוקוס של החודש
function homeCards(s, txs, now, pl) {
  if (!store.settings()) return '';
  const out = [];
  const m = M.ym(now), prev = M.addMonths(m, -1), day = Number(now.slice(8, 10));
  const card = (a, icon, cls, title, text) => `<button class="alert ${cls}" data-a="${a}" style="all:unset;cursor:pointer;display:flex;gap:10px;align-items:flex-start;border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.45;${cls === 'deep' ? 'background:var(--deep);color:#EEF3F2' : 'background:var(--warn-bg);color:var(--warn-ink)'}">${ic(icon, 18)}<span style="flex:1"><b style="display:block;font-size:14px">${esc(title)}</b>${esc(text)}</span>${ic('chev', 16)}</button>`;
  const hasPrev = M.inMonth(txs, prev).length > 0;
  if (day <= 10 && hasPrev && !(s.closes || {})[prev]) out.push(card('closeMonth', 'check', 'deep', 'סגירת ' + M.monthName(prev).split(' ')[0], 'חמש דקות: לייבא את הדוח, לסווג, לראות את המספרים, לעדכן חיסכון ולבחור מטרה אחת לחודש.'));
  // משיכה מהכרית רק כשבאמת חסר: ההכנסה לא מכסה גם אחרי הצמצום, או שהחריגות עברו את מה שהיה להשקעות
  if (pl && pl.source === 'income' && pl.liveInvest < 0) out.push(card('withdraw', 'inc', '', 'החודש חסרים ' + fmt(-pl.liveInvest) + ' ₪', pl.gap ? 'ההכנסה לא מכסה גם אחרי צמצום מקסימלי בתחומים. זה הסכום מהכרית, ולא יותר.' : 'החריגות החודש עברו את מה שהיה מיועד להשקעות. זה הסכום שיחסר בסוף החודש.'));
  // סוף החודש: כמה באמת נשאר, ואפשר להעביר להשקעות
  if (pl && pl.source === 'income' && day >= M.dim(m) - 2) { const lo = M.monthLeftover(txs, store.incs(), m); if (lo.transfer > 0) out.push(card('closeMonthAny', 'trend', 'deep', 'אפשר להעביר להשקעות ' + fmt(lo.transfer) + ' ₪', 'נכנסו ' + fmt(lo.inc) + ' ₪ ויצאו ' + fmt(lo.out) + ' ₪. מה שנשאר מעבר לזה הוא כרית קטנה לחיובים מאוחרים.')); }
  const sp = M.salaryPlan(s, now);
  if (s.salary && s.salary.on && sp.due) out.push(card('salary', 'wave', '', 'יום המשכורת', 'הזמן להעביר לעצמך ' + fmt(sp.amount) + ' ₪ מהחיסכון לחשבון השוטף, ולסמן שהועבר.'));
  const wk = M.weekKey(now);
  if (ui.weekSeen !== wk && new Date(now + 'T12:00:00').getDay() <= 2 && txs.length) { const r = M.weekReview(s, txs, store.incs(), now); out.push(card('week', 'cal', 'deep', 'הסיכום של השבוע שעבר', r.lines[0])); }
  const focus = (s.closes || {})[prev] && s.closes[prev].focus;
  if (focus) out.push(`<div class="card" style="padding:10px 14px"><p class="stat-k">המטרה של ${esc(M.monthName(m).split(' ')[0])}</p><p style="margin:2px 0 0;font-weight:600">${esc(focus)}</p></div>`);
  return out.join('');
}

function catRow(c, p, wv, row, pl) {
  // חריגה שהמפל ספג (מרווח או תחומים אחרים) מסומנת בכתום, לא באדום: ההשקעות לא נפגעו
  const absorbed = row && row.over > 0 && pl && pl.fromInvest === 0;
  const cls = p.status === 'over' ? (absorbed ? 'warn' : 'over') : p.status === 'warn' ? 'warn' : '';
  const tlc = p.status === 'over' ? (absorbed ? 'warn' : 'bad') : p.status === 'warn' ? 'warn' : '';
  const rest = M.r2(p.cap - p.spent);
  let note = p.cap ? 'הוצאת ' + fmt(p.spent) + ' מתוך ' + fmt(p.cap) : 'הוצאת ' + fmt(p.spent) + ', אין תקרה לתחום';
  if (c.locked) note = 'קבוע · ' + note;
  else if (c.anchor != null && Math.abs(c.anchor - p.cap) >= 10) note += (pl && pl.method === 'pct' ? ' · הרגיל ' : ' · העוגן ') + fmt(c.anchor);
  if (absorbed) note += ' · החריגה קוזזה, ההשקעות לא נפגעו';
  if (row && row.trim > 0) note += ' · ' + fmt(row.trim) + ' הועברו לכיסוי חריגה';
  if (wv) note += ' · ' + (wv.visits === 0 ? 'אין עוד ביקורים בתקרה של השבוע' : (wv.visits === 1 ? 'ביקור אחד' : wv.visits + ' ביקורים') + ' נשארו השבוע');
  else if (p.status === 'warn') note += ' · בקצב הזה תגיע ל־' + fmt(p.projected);
  const mcls = p.status === 'over' ? (absorbed ? 'warn' : 'bad') : (p.status === 'warn' || (wv && wv.visits <= 1)) ? 'warn' : '';
  const right = !p.cap ? fmt(p.spent) + ' ₪' : rest >= 0 ? 'נשארו ' + fmt(rest) : 'חריגה ' + fmt(-rest);
  return `<button class="li" data-a="catTx" data-k="${esc(c.k)}"><span class="tl ${tlc}">${ic(c.icon)}</span><span class="grow"><span class="t"><span>${esc(c.name)}</span><span class="num" style="color:${rest < 0 && p.cap ? (absorbed ? 'var(--warn-ink)' : 'var(--bad)') : 'inherit'}">${right}</span></span>
    <span class="bar ${cls}" style="display:block"><i style="width:${Math.min(100, p.cap ? p.spent / p.cap * 100 : 0).toFixed(1)}%"></i></span><p class="m ${mcls}">${esc(note)}</p></span></button>`;
}

// ---------- תנועות ----------
function vTx() {
  const s = S(), all = store.txs();
  const seg = `<div class="seg" role="tablist"><button class="${ui.txView === 'list' ? 'on' : ''}" data-a="txView" data-k="list">תנועות</button><button class="${ui.txView === 'fixed' ? 'on' : ''}" data-a="txView" data-k="fixed">קבועים</button></div>`;
  if (ui.txView === 'fixed') return topBar('תנועות', 'כל מה שיוצא ממך') + seg + vFixed(s, all);
  const m = ui.txMonth;
  let list = M.inMonth(all, m);
  if (ui.catFilter) list = list.filter(t => M.effCat(t) === ui.catFilter);
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.editedAt || '').localeCompare(a.editedAt || ''));
  const review = M.inMonth(all, m).filter(t => !t.cat || t.guess);
  const lastImport = all.filter(t => t.source === 'import').map(t => t.date).sort().pop();
  const missing = lastImport ? all.filter(t => t.source !== 'import' && t.wallet === 'isracard' && t.date < M.iso(new Date(new Date(lastImport + 'T12:00:00').getTime() - 3 * 864e5)) && !t.missOk) : [];
  const groups = {};
  for (const t of list) (groups[t.date] = groups[t.date] || []).push(t);
  const fc = ui.catFilter ? M.catOf(s, ui.catFilter) : null;
  const head = `<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px">
    <button class="ib" data-a="month" data-k="-1" aria-label="החודש הקודם">${ic('chevR', 18)}</button>
    <div style="text-align:center"><p class="h3">${esc(M.monthName(m))}</p><p class="sub num">${fmt(M.monthTotal(all, m))} ₪ · ${M.inMonth(all, m).length} תנועות</p></div>
    <button class="ib" data-a="month" data-k="1" aria-label="החודש הבא" ${m >= M.ym(M.today()) ? 'disabled style="opacity:.35"' : ''}>${ic('chev', 18)}</button></div>`;
  const tools = `<div class="row2"><label class="btn" style="flex:1">${ic('upload', 18)} ייבוא דוח<input type="file" id="importFile" style="display:none"></label></div>`;
  const filt = fc ? `<div class="chips"><button class="chip on" data-a="catFilter" data-k="">${ic(fc.icon, 14)} ${esc(fc.name)} ✕</button></div>` : '';
  const rev = review.length ? `<button class="alert" data-a="review" style="all:unset;cursor:pointer;display:flex;gap:10px;background:var(--warn-bg);color:var(--warn-ink);border-radius:14px;padding:10px 12px;font-size:13px">${ic('alert', 18)}<span><b style="display:block;font-size:14px">${review.length} תנועות לבדיקת תחום</b>האפליקציה ניחשה את התחום שלהן. מאשרים בלחיצה אחת, או מתקנים, והיא זוכרת לפעם הבאה</span></button>` : '';
  const miss = missing.length ? `<div class="alert">${ic('alert', 18)}<div><b>${missing.length} רישומים לא נמצאו בדוח</b>רשמת אותם על ישראכרט, אבל הם לא הופיעו בדוח האחרון. אולי נרשמו פעמיים, או בכרטיס אחר.</div></div>` : '';
  const body = Object.keys(groups).length ? Object.keys(groups).sort().reverse().map(d => `<p class="day">${esc(dayLabel(d))}</p><div class="list">${groups[d].map(txRow).join('')}</div>`).join('')
    : `<div class="card empty-st">אין תנועות ב${esc(M.monthName(m).split(' ')[0])}. אפשר להוסיף הוצאה, או לייבא את הדוח של ישראכרט.</div>`;
  return topBar('תנועות', 'כל מה שיוצא ממך') + seg + head + tools + rev + miss + filt + body;
}
function txRow(t) {
  const s = S(), c = t.cat ? M.catOf(s, M.effCat(t)) : null;
  const bits = [c ? c.name + (t.guess ? ' (ניחוש)' : '') : 'לא מסווג', walletName(t.wallet), SRC[t.source] || '', t.kind === 'once' ? 'חד־פעמי' : t.kind === 'fixed' ? 'קבוע' : ''].filter(Boolean);
  return `<button class="li" data-a="editTx" data-id="${esc(t.id)}"><span class="tl ${c ? '' : 'warn'}">${ic(c ? c.icon : 'alert')}</span><span class="grow"><span class="t"><span>${esc(t.merchant)}</span><span class="amt ${t.amount < 0 ? 'neg' : ''}">${fmt(t.amount, t.amount % 1 ? 2 : 0)} ₪</span></span><p class="m">${esc(bits.join(' · '))}${t.note ? ' · ' + esc(t.note) : ''}</p></span></button>`;
}

function vFixed(s, all) {
  const cs = s.commitments || [];
  const mine = cs.filter(c => c.payer === 'me' && c.status === 'active');
  const sum = mine.reduce((a, c) => a + (Number(c.monthly) || 0), 0);
  const al = M.alerts(s, all).filter(a => /^(price|back|fam|new|max)/.test(a.k));
  const grp = (title, list) => list.length ? `<p class="day">${title}</p><div class="list">${list.map(c => `<button class="li" data-a="editCommit" data-id="${esc(c.id)}"><span class="tl ${c.status === 'cancelled' ? '' : ''}">${ic(M.catOf(s, c.cat).icon)}</span><span class="grow"><span class="t"><span>${esc(c.name)}</span><span class="amt">${c.monthly ? fmt(c.monthly) + ' ₪' : '—'}</span></span><p class="m">${esc([M.catOf(s, c.cat).name, c.payer === 'family' ? 'משולם ע״י בן משפחה' : c.payer === 'unknown' ? 'משלם לא ידוע' : '', c.note].filter(Boolean).join(' · '))}</p></span></button>`).join('')}</div>` : '';
  return `<div class="card"><p class="stat-k">יוצא ממך כל חודש בהתחייבויות</p><p class="stat-v num">${fmt(sum)} ₪</p><p class="stat-n sub">${mine.length} התחייבויות פעילות</p></div>`
    + al.map(a => `<div class="alert ${a.lvl === 'bad' ? 'bad' : ''}">${ic('alert', 18)}<div><b>${esc(a.title)}</b>${esc(a.text)}</div>${a.cid ? `<button class="x" data-a="priceUpd" data-id="${esc(a.cid)}" data-v="${esc(a.amount)}">עדכון</button>` : ''}${a.merchant ? `<button class="x" data-a="newCommitFrom" data-m="${esc(a.merchant)}" data-v="${esc(a.amount)}" data-c="${esc(a.cat || '')}">הוספה</button>` : ''}</div>`).join('')
    + grp('פעילים', mine) + grp('משולמים ע״י אחרים או לא ידוע', cs.filter(c => c.payer !== 'me' && c.status === 'active')) + grp('בוטלו', cs.filter(c => c.status === 'cancelled'))
    + `<button class="btn full" data-a="newCommit">+ התחייבות חדשה</button>`;
}

// ---------- קופות ----------
function vFunds() {
  const s = S(), funds = (s.funds || []).filter(f => !f.done);
  const card = f => {
    const pct = f.target ? Math.min(100, (f.saved || 0) / f.target * 100) : 0;
    const monthsTo = f.due ? Math.max(1, monthsBetween(M.ym(M.today()), f.due)) : null;
    const per = f.target && monthsTo ? Math.max(0, (f.target - (f.saved || 0)) / monthsTo) : null;
    return `<button class="fund" data-a="editFund" data-id="${esc(f.id)}"><span class="tl">${ic(f.icon || 'box')}</span><span class="h3">${esc(f.name)}</span><span class="bar" style="display:block"><i style="width:${pct.toFixed(1)}%"></i></span><span class="sub">${f.target ? Math.round(pct) + '% · יעד ' + fmt(f.target) + ' ₪' : 'עוד לא הוגדר יעד'}</span><span class="sub">${f.due ? M.monthName(f.due) : ''}${per ? ' · ' + fmt(per) + ' ₪ בחודש' : ''}</span></button>`;
  };
  return topBar('קופות', 'כסף שמחכה למטרה')
    + `<div class="funds">${funds.map(card).join('')}<button class="fund add" data-a="newFund">+ קופה חדשה</button></div>`
    + `<button class="li card" data-a="before" style="border-radius:18px"><span class="tl warn">${ic('bag')}</span><span class="grow"><span class="t"><span>לפני שקונים</span></span><p class="m">מה קנייה גדולה תעשה למפלס, ומתי הכי נכון לקנות</p></span>${ic('chev', 18)}</button>`
    + `<button class="li card" data-a="career" style="border-radius:18px"><span class="tl">${ic('star')}</span><span class="grow"><span class="t"><span>ספר הקריירה</span></span><p class="m">כמה נכנס ממשחק ומוזיקה, מול כמה הושקע בקריירה</p></span>${ic('chev', 18)}</button>`
    + ((s.funds || []).some(f => f.done) ? `<p class="day">הושלמו</p><div class="list">${s.funds.filter(f => f.done).map(f => `<button class="li" data-a="editFund" data-id="${esc(f.id)}"><span class="tl">${ic('box')}</span><span class="grow"><span class="t"><span>${esc(f.name)}</span><span class="amt">${fmt(f.target)} ₪</span></span></span></button>`).join('')}</div>` : '');
}
const monthsBetween = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };

// ---------- מסלול ----------
function runwayChart(s, active) {
  const W = 320, H = 160, pad = 6;
  const scen = ['none', 'partial', 'target'].map(k => ({ k, rw: M.runway(s, k) }));
  const pts = scen.find(x => x.k === active).rw.pts.slice(0, 13);
  const all = scen.flatMap(x => x.rw.pts.slice(0, 13).map(p => p.bal));
  const max = Math.max(...all, 1), red = scen[0].rw.red;
  const min = Math.min(0, Math.min(...all));
  const x = i => W - (i / 12) * W; // ימין לשמאל: עכשיו בצד ימין
  const y = v => pad + (H - 2 * pad) * (1 - (v - min) / (max - min || 1));
  const line = ps => ps.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.bal).toFixed(1)).join(' ');
  const others = scen.filter(sc => sc.k !== active).map(sc => `<path d="${line(sc.rw.pts.slice(0, 13))}" fill="none" stroke="#8FA5A7" stroke-width="1.2" stroke-dasharray="3 4"/>`).join('');
  const area = line(pts) + ` L${x(pts.length - 1).toFixed(1)},${H} L${W},${H} Z`;
  const fundMarks = (s.funds || []).filter(f => !f.done && f.target && f.due).map(f => { const i = monthsBetween(pts[0].m, f.due) + 1; return i >= 0 && i <= 12 ? `<circle cx="${x(i)}" cy="${y(pts[Math.min(i, pts.length - 1)].bal)}" r="5" fill="#0F2A2E"/>` : ''; }).join('');
  const labels = [0, 3, 6, 9, 12].map(i => `<text x="${x(i)}" y="${H + 14}" font-size="11" fill="#4A6266" text-anchor="${i === 0 ? 'end' : i === 12 ? 'start' : 'middle'}">${esc(M.monthShort(M.addMonths(pts[0].m, i)))}</text>`).join('');
  return `<svg class="chart" direction="ltr" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="המפלס לאורך 12 החודשים הבאים">
    <path d="${area}" fill="#BFDCDD"/><path d="${line(pts)}" fill="none" stroke="#1F5F66" stroke-width="2.5" stroke-linejoin="round"/>${others}
    <line x1="0" y1="${y(red)}" x2="${W}" y2="${y(red)}" stroke="#E0574F" stroke-width="1.2" stroke-dasharray="5 4"/>
    ${min < 0 ? `<line x1="0" y1="${y(0)}" x2="${W}" y2="${y(0)}" stroke="#0F2A2E" stroke-width="1" opacity=".4"/>` : ''}${fundMarks}${labels}</svg>`;
}

function vRunway() {
  const s = S(), txs = store.txs();
  const head = topBar('החיסכון', 'מעקב בצד · לא הבסיס של התקציב');
  const seg = `<div class="seg"><button class="${ui.sc === 'none' ? 'on' : ''}" data-a="sc" data-k="none">בלי הכנסה</button><button class="${ui.sc === 'partial' ? 'on' : ''}" data-a="sc" data-k="partial">חלקית · ${fmt(s.income.partial)}</button><button class="${ui.sc === 'target' ? 'on' : ''}" data-a="sc" data-k="target">יעד · ${fmt(s.income.target)}</button></div>`;
  if (s.savings == null) return head + seg + `<div class="card empty-st">כדי לחשב את המסלול צריך את שווי התיק ואת הכרית בעו״ש. הם נשמרים רק בכספת המוצפנת, ולא עוברים בשום שיחה.<div style="margin-top:12px"><button class="btn pri" data-a="savings">הזנה</button></div></div>`;
  const rw = M.runway(s, ui.sc);
  const lbl = M.runwayLabel(rw);
  const sc = M.score(s, txs, M.today(), store.incs());
  const mode = M.MODES.find(x => x.k === s.mode) || M.MODES[0];
  const lvl = rw ? (rw.months === Infinity ? 1 : rw.months == null ? 1 : rw.months / 12) : 0.5;
  const tank = `<div class="tank">${tankSvg(lvl)}<div class="lvl"><p class="k">החיסכון מספיק ל־</p><p class="v">${lbl === 'יציב' ? 'לא נגמר' : esc(lbl) + '<span class="u"> חודשים</span>'}</p></div>
    <span class="red" style="top:124px">קו אדום · ${s.redLine} חודשים</span>
    <div class="foot"><span>${rw.landing ? 'אם היה צריך לחיות ממנו, נגמר בערך ב' + M.monthName(rw.landing) : 'בתרחיש הזה הוא לא נגמר'}</span><span class="chip">${ui.sc === 'none' ? 'בלי הכנסה' : ui.sc === 'target' ? 'עם הכנסת יעד' : 'עם הכנסה חלקית'}</span></div></div>`;
  return head + `<p class="hint" style="margin:0">החודש שלך נבנה מההכנסה. כאן רק עוקבים אחרי החיסכון וההשקעות, ורואים כמה זמן הם היו מחזיקים אם היה צריך.</p>` + seg + tank
    + `<div class="card" style="border-radius:22px;padding:14px 16px">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:8px"><div><p class="stat-k">${rw.redAt ? 'המפלס יגיע לקו האדום' : 'המפלס לא יורד לקו האדום'}</p><p class="stat-v">${rw.redAt ? esc(M.monthName(rw.redAt)) : 'בשנים הקרובות'}</p></div><span class="badge">${lbl === 'יציב' ? 'יציב' : lbl + ' חודשים'}</span></div>
      <div style="margin-top:10px">${runwayChart(s, ui.sc)}</div>
      ${(() => { const d = M.dropRunway(s, 0.2, ui.sc); return d ? `<p class="sub" style="margin:6px 0 0">אם השוק יורד ב־20%: ${esc(M.runwayLabel(d) === 'יציב' ? 'יציב' : M.runwayLabel(d) + ' חודשים')}.</p>` : ''; })()}
      <div class="legend" style="margin-top:6px"><span style="color:#1F5F66">━ התרחיש שבחרת</span><span>┅ התרחישים האחרים</span><span style="color:#E0574F">┅ קו אדום · ${s.redLine} חודשים</span>${(s.funds || []).some(f => f.target && f.due && !f.done) ? '<span>● קופה</span>' : ''}</div>
    </div>`
    + `<div class="list">
      <button class="li" data-a="savings"><span class="tl">${ic('wave')}</span><span class="grow"><span class="t"><span>התיק והכרית</span><span class="amt">${fmt(s.savings)} ₪</span></span><p class="m">${M.funding(s).has ? 'תיק נטו אחרי מס, ועוד הכרית' : 'עודכן ' + (s.savingsAt ? esc(dayLabel(s.savingsAt)) : '')}. למעקב, לא משפיע על התקציב</p></span></button>
      <button class="li" data-a="withdraw"><span class="tl">${ic('inc')}</span><span class="grow"><span class="t"><span>משיכות מהתיק</span><span class="amt">${fmt(M.withdrawStats(s).sum)} ₪</span></span><p class="m">כמה למשוך החודש, וכמה משכת השנה</p></span></button>
      <button class="li" data-a="budgetSheet"><span class="tl">${ic('list')}</span><span class="grow"><span class="t"><span>עוגנים ותחומים</span><span class="amt">${fmt(M.totalBudget(s))} ₪</span></span><p class="m">החודש הרגיל. בגרף הזה הוא קצב היציאה בכל תרחיש</p></span></button>
      <button class="li" data-a="plans"><span class="tl">${ic('cal')}</span><span class="grow"><span class="t"><span>אירועים צפויים</span><span class="amt">${(s.plans || []).filter(p => !p.done && p.date >= M.today()).length || ''}</span></span><p class="m">הופעות, החזרים ונסיעות שעוד לא קרו, והם נכנסים לגרף</p></span></button>
      <button class="li" data-a="incomes"><span class="tl">${ic('inc')}</span><span class="grow"><span class="t"><span>הכנסות</span><span class="amt">${fmt(M.incTotal(store.incs(), M.ym(M.today())))} ₪</span></span><p class="m">מה נכנס החודש</p></span></button>
    </div>`
    + `<button class="card" data-a="advisor" style="all:unset;cursor:pointer;background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:12px 14px"><div style="display:flex;justify-content:space-between;align-items:baseline"><p class="h3">ציון כלכלי</p><p class="stat-v num" style="margin:0">${sc.total}</p></div>${sc.parts.map(p => `<div class="score-part"><span>${esc(p.name)} <span class="sub">· משקל ${p.weight}</span></span><span class="num">${p.val}</span></div>`).join('')}</button>`;
}

// ---------- גיליונות ----------
function sheet(title, inner, close = true) {
  return `<div class="overlay" data-a="closeOv"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div><div class="hd"><h2 class="h2" style="font-size:20px">${esc(title)}</h2>${close ? `<button class="ib" data-a="closeSheet" aria-label="סגירה">${ic('x', 18)}</button>` : ''}</div>${inner}</div></div>`;
}

function vSheet() {
  const sh = ui.sheet, s = S();
  if (sh.type === 'add') return vAdd(sh, s);
  if (sh.type === 'advisor') {
    const pl = M.monthPlan(s, store.txs(), store.incs()), sA = M.withAlloc(s, pl); const sc = M.score(s, store.txs(), M.today(), store.incs()), ins = M.insights(sA, store.txs(), M.today(), pl);
    return sheet('היועץ', `<div class="card" style="background:var(--deep);color:#EEF3F2;border:0">${ins.map(t => `<p style="margin:6px 0;line-height:1.5">${esc(t)}</p>`).join('')}</div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><p class="h3">ציון כלכלי</p><p class="stat-v num" style="margin:0">${sc.total}</p></div>${sc.parts.map(p => `<div class="score-part"><span>${esc(p.name)} <span class="sub">· משקל ${p.weight}</span></span><span class="num">${p.val}</span></div>`).join('')}<p class="hint" style="margin-top:8px">הרכיב הכבד הוא כמה מההכנסה נשאר להשקעות. הציון לא מעניש על הוצאה מתוכננת מתוך קופה.</p></div>`);
  }
  if (sh.type === 'savings') {
    const f = M.funding(s), p = s.portfolio || {}, c = s.cushion || {};
    return sheet('התיק והכרית', `<form data-form="savings" style="display:flex;flex-direction:column;gap:12px">
    <p class="hint">למעקב בלבד: התקציב של כל חודש נבנה מההכנסה, לא מכאן. הסכומים נשמרים רק בכספת המוצפנת.</p>
    <div class="card" style="display:flex;flex-direction:column;gap:10px"><b>תיק ההשקעות</b>
    <div class="grid2"><div class="field"><label for="pv">שווי היום (₪)</label><input class="inp num" id="pv" name="pv" inputmode="decimal" value="${esc(p.value || '')}"></div><div class="field"><label for="pc">כמה הפקדת בו בסך הכל</label><input class="inp num" id="pc" name="pc" inputmode="decimal" value="${esc(p.cost || '')}"></div></div>
    <p class="sub">מההפרש מחושב הרווח, וממנו המס שירד במשיכה. אם לא ידוע, השאר ריק, והתיק ייחשב בלי רווח.</p></div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px"><b>הכרית בעו״ש</b>
    <div class="grid2"><div class="field"><label for="cu">כמה יש היום (₪)</label><input class="inp num" id="cu" name="cu" inputmode="decimal" value="${esc(c.amount || '')}"></div><div class="field"><label for="cf">רצפה שלא יורדים ממנה</label><input class="inp num" id="cf" name="cf" inputmode="decimal" value="${esc(c.floor || '')}"></div></div></div>
    ${f.has ? `<div class="card"><div class="score-part"><span>התיק</span><span class="num">${fmt(f.value)} ₪</span></div><div class="score-part"><span>מס משוער על הרווח</span><span class="num">${f.tax ? 'מינוס ' + fmt(f.tax) : '0'} ₪</span></div><div class="score-part"><span>הכרית</span><span class="num">${fmt(f.cushion)} ₪</span></div><div class="score-part" style="font-weight:700"><span>מה שבאמת זמין</span><span class="num">${fmt(f.total)} ₪</span></div><p class="sub">המס הוא אומדן לפי 25% מהרווח. החישוב המדויק תלוי בתיק.</p></div>` : ''}
    <div class="grid2"><div class="field"><label for="ip">הכנסה חלקית בחודש</label><input class="inp num" id="ip" name="ip" inputmode="numeric" value="${esc(s.income.partial)}"></div><div class="field"><label for="it">הכנסת יעד בחודש</label><input class="inp num" id="it" name="it" inputmode="numeric" value="${esc(s.income.target)}"></div></div>
    <div class="field"><label for="rl">הקו האדום: כמה חודשים של ביטחון</label><input class="inp num" id="rl" name="rl" inputmode="numeric" value="${esc(s.redLine)}"></div>
    <button class="btn pri full" type="submit">שמירה</button></form>`);
  }
  if (sh.type === 'withdraw') {
    const w = M.withdrawPlan(s, store.txs()), st = M.withdrawStats(s), f = M.funding(s);
    const nm = M.monthName(w.nextCharge).split(' ')[0];
    return sheet('משיכה מהתיק', `<div class="card" style="background:var(--deep);color:#EEF3F2;border:0;line-height:1.6">
      ${w.need ? `<p class="stat-k" style="color:#9FC3C6">כדי לכסות את החיוב ב־2 ב${esc(nm)}</p><p class="stat-v num" style="color:#EEF3F2">${fmt(w.need)} ₪</p>` : `<p class="stat-v" style="color:#EEF3F2">לא צריך למשוך החודש</p>`}
      <p style="margin:4px 0">החודש צפוי לעלות ${fmt(w.projected)} ₪${w.sparse ? ', לפי התקציב, כי עוד כמעט אין תנועות החודש' : ''}. בכרית יש ${fmt(w.spare)} ₪ מעל הרצפה.</p>
      ${w.need && w.taxEst ? `<p style="margin:4px 0">כדי שיגיעו ${fmt(w.need)} ₪ נטו, תמכור בערך ${fmt(w.gross)} ₪, כי מס משוער של ${fmt(w.taxEst)} ₪ יורד בדרך.</p>` : ''}
      ${w.doneThisMonth ? `<p style="margin:4px 0">כבר משכת החודש ${fmt(w.doneThisMonth)} ₪.</p>` : ''}</div>
      <form data-form="withdraw" style="display:flex;flex-direction:column;gap:12px">
      <div class="grid2"><div class="field"><label for="wa">כמה נכנס לעו״ש (₪)</label><input class="inp num" id="wa" name="amount" inputmode="decimal" value="${esc(w.need || '')}" required></div><div class="field"><label for="wd">תאריך</label><input class="inp" id="wd" name="date" type="date" value="${esc(M.today())}" required></div></div>
      <button class="btn pri full" type="submit">משכתי</button>
      <p class="sub">השמירה מעדכנת לבד: התיק יורד בסכום שנמכר, והכרית עולה במה שנכנס.</p></form>
      ${st.list.length ? `<p class="day">השנה</p><div class="card"><div class="score-part"><span>משכת</span><span class="num">${fmt(st.sum)} ₪</span></div><div class="score-part"><span>ממוצע לחודש</span><span class="num">${fmt(st.avg)} ₪ מול תקציב ${fmt(st.budget)}</span></div><div class="score-part"><span>מס משוער ששולם</span><span class="num">${fmt(st.tax)} ₪</span></div>
      ${Object.entries(st.byMonth).slice(0, 6).map(([m, a]) => `<div class="score-part"><span>${esc(M.monthName(m).split(' ')[0])}</span><span class="num" style="color:${a <= st.budget ? 'var(--ok)' : 'var(--warn-ink)'}">${fmt(a)} ₪${a < st.budget ? ' · נשארו בתיק ' + fmt(st.budget - a) : ''}</span></div>`).join('')}</div>` : ''}
      <p class="hint">כל 100 ₪ פחות בחודש, במשך שנה, מוסיפים בערך ${st.dayPer100} ימים למאגר.</p>`);
  }
  if (sh.type === 'mode') return sheet('מצב חיים', `<p class="hint">המצב משנה את הדגשים של היועץ ואת המשקלות של הציון.</p><div class="list">${M.MODES.map(m => `<button class="li" data-a="setMode" data-k="${esc(m.k)}"><span class="tl ${s.mode === m.k ? '' : ''}">${s.mode === m.k ? '✓' : ''}</span><span class="grow"><span class="t"><span>${esc(m.name)}</span></span><p class="m" style="white-space:normal">${esc(m.desc)}</p></span></button>`).join('')}</div>`);
  if (sh.type === 'budget') {
    const pl = M.planOf(s), b = Math.round(pl.band * 100);
    return sheet('עוגנים ותחומים', `<form data-form="budget" style="display:flex;flex-direction:column;gap:8px">
    <p class="hint">העוגן הוא החודש הרגיל של כל תחום. האפליקציה מזיזה ממנו את כל התחומים יחד לפי ההכנסה. תחום שמסומן קבוע לא זז בכלל. בתחום גמיש, המנויים הפעילים שרשומים בו נשארים קבועים לבד.</p>
    <button class="btn full" type="button" data-a="suggest">${DROP(12, 16)} הצעה לפי ממוצע חודשיים</button>
    ${ui.sheet.sug ? `<div class="card" style="display:flex;flex-direction:column;gap:6px"><p class="h3">ההצעה, לפי ממוצע של החודשיים האחרונים</p>${ui.sheet.sug.filter(x => x.sug !== x.cur).map(x => `<div class="score-part" style="align-items:flex-start"><span>${esc(x.name)}<br><span class="sub">${esc(x.why)}</span></span><span class="num" style="white-space:nowrap">${fmt(x.cur)} ← ${fmt(x.sug)}</span></div>`).join('') || '<p class="hint">העוגנים כבר תואמים להוצאות.</p>'}<p class="sub">סה״כ אחרי ההצעה: ${fmt(ui.sheet.sug.reduce((a, x) => a + x.sug, 0))} ₪ (היום ${fmt(M.totalBudget(s))} ₪)</p>${ui.sheet.sug.some(x => x.sug !== x.cur) ? '<button class="btn pri full" type="button" data-a="suggestApply">להכניס את ההצעה לטופס</button><p class="sub">שום דבר לא נשמר עד שלוחצים על שמירה למטה.</p>' : ''}</div>` : ''}
    ${s.cats.map((c, i) => `<div class="card" style="display:flex;gap:8px;align-items:center;padding:8px 10px"><span class="tl sm">${ic(c.icon, 16)}</span><input class="inp" style="height:40px;flex:1;min-width:0" name="n${i}" value="${esc(c.name)}" aria-label="שם התחום"><input class="inp num" style="height:40px;width:84px" name="c${i}" inputmode="numeric" value="${esc(c.cap || 0)}" aria-label="עוגן"><label class="lock"><input type="checkbox" name="l${i}" ${c.locked ? 'checked' : ''}> קבוע</label></div>`).join('')}
    <p class="sub">סה״כ עוגנים: ${fmt(M.totalBudget(s))} ₪</p>
    <p class="day">כללי החלוקה</p>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
    <fieldset class="seg2"><legend>שיטת החלוקה</legend>
      <label><input type="radio" name="method" value="anchors" ${pl.method !== 'pct' ? 'checked' : ''}><span><b>עוגנים</b>אתה קובע סכום לכל תחום, והכל זז יחד לפי ההכנסה</span></label>
      <label><input type="radio" name="method" value="pct" ${pl.method === 'pct' ? 'checked' : ''}><span><b>אחוזים</b>כל תחום מקבל את האחוז שלו מההכנסה, לפי ההוצאות בחודשים הקודמים</span></label></fieldset>
    ${(() => { const pp = M.monthPlan(Object.assign({}, s, { plan: Object.assign({}, pl, { method: 'pct' }) }), store.txs(), store.incs()); const r = pp.rows.filter(x => x.share > 0).sort((a, b) => b.share - a.share); return pp.learned ? `<div class="pcts"><p class="sub" style="margin:0">מה כל תחום תופס, לפי ${pp.histMonths.length === 1 ? 'החודש האחרון' : pp.histMonths.length + ' החודשים האחרונים'}:</p>${r.map(x => `<div class="score-part"><span>${esc(x.name)}</span><span class="num">${Math.round(x.share * 100)}% · ${fmt(x.usual)} ₪</span></div>`).join('')}${pp.histMonths.length < 3 ? '<p class="sub" style="margin:4px 0 0">עד שיצטברו שלושה חודשים, החודשים החסרים מתמלאים מהעוגנים.</p>' : ''}</div>` : '<p class="sub" style="margin:0">לשיטת האחוזים צריך לפחות חודש אחד של הוצאות. עד אז היא נשענת על העוגנים.</p>'; })()}
    <div class="field"><label for="pb">שיטת העוגנים: כמה התחומים זזים, לכל כיוון</label><select class="inp" id="pb" name="band">${[20, 30, 40, 50].map(v => `<option value="${v}" ${b === v ? 'selected' : ''}>עד ${v}%</option>`).join('')}</select></div>
    <div class="field"><label for="pc">שיטת האחוזים: כמה תחום יכול לעלות מעל הרגיל</label><select class="inp" id="pc" name="cap">${[10, 20, 30, 40, 50].map(v => `<option value="${v}" ${Math.round(pl.cap * 100) === v ? 'selected' : ''}>עד ${v}%</option>`).join('')}</select></div>
    <div class="field"><label for="pf">עודף עד הסכום הזה הולך כולו להשקעות (₪)</label><input class="inp num" id="pf" name="floor" inputmode="numeric" value="${esc(pl.investFloor)}"></div>
    <div class="field"><label for="pm">תקציב לחודש בלי הכנסה (₪)</label><input class="inp num" id="pm" name="mbudget" inputmode="numeric" value="${esc(pl.budget == null ? '' : pl.budget)}" placeholder="ריק = סכום העוגנים"></div>
    <p class="sub">בשתי השיטות, עודף עד הסכום הזה הולך קודם להשקעות. בעוגנים, מעליו חצי מהעודף מרחיב את התחומים. באחוזים, השאר מתחלק לפי האחוזים עד התקרה.</p></div>
    <button class="btn pri full" type="submit">שמירה</button></form>`);
  }
  if (sh.type === 'fund') {
    const f = sh.id ? (s.funds || []).find(x => x.id === sh.id) || {} : {};
    return sheet(sh.id ? 'קופה' : 'קופה חדשה', `<form data-form="fund" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="fn">שם</label><input class="inp" id="fn" name="name" value="${esc(f.name || '')}" required></div>
      <div class="grid2"><div class="field"><label for="ft">יעד (₪)</label><input class="inp num" id="ft" name="target" inputmode="numeric" value="${esc(f.target || '')}"></div><div class="field"><label for="fs">כבר בצד (₪)</label><input class="inp num" id="fs" name="saved" inputmode="numeric" value="${esc(f.saved || '')}"></div></div>
      ${f.icon === 'plane' ? '<p class="hint">בחו״ל: בכרטיס בהצדעה עמלת המט״ח היא 3%, כלומר 30 ₪ על כל 1,000 ₪. כדאי לבדוק לפני הנסיעה מה העמלה בישראכרט, ולשלם בכרטיס הזול יותר. בבהצדעה יש גם 5 ימי ביטוח נסיעות בלי תשלום, שכדאי לבדוק מול הביטוח שתקנה.</p>' : ''}
      <div class="field"><label for="fd">מתי צריך את הכסף</label><input class="inp" id="fd" name="due" type="month" value="${esc(f.due || '')}"></div>
      <button class="btn pri full" type="submit">שמירה</button>
      ${sh.id ? `<div class="grid2"><button class="btn" type="button" data-a="fundDone">${f.done ? 'החזרה לפעילות' : 'הקופה הושלמה'}</button><button class="btn danger" type="button" data-a="fundDel">מחיקה</button></div>` : ''}</form>`);
  }
  if (sh.type === 'commit') {
    const c = sh.id ? (s.commitments || []).find(x => x.id === sh.id) || {} : (sh.pre || {});
    const opt = (n, v, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${n}</option>`;
    return sheet(sh.id ? 'התחייבות' : 'התחייבות חדשה', `<form data-form="commit" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="cn">שם</label><input class="inp" id="cn" name="name" value="${esc(c.name || '')}" required></div>
      <div class="grid2"><div class="field"><label for="cm">בחודש (₪)</label><input class="inp num" id="cm" name="monthly" inputmode="decimal" value="${esc(c.monthly || '')}"></div>
      <div class="field"><label for="cc">תחום</label><select class="inp" id="cc" name="cat">${s.cats.map(x => opt(esc(x.name), x.k, c.cat)).join('')}</select></div></div>
      <div class="grid2"><div class="field"><label for="cp">מי משלם</label><select class="inp" id="cp" name="payer">${opt('אני', 'me', c.payer || 'me')}${opt('בן משפחה', 'family', c.payer)}${opt('לא ידוע', 'unknown', c.payer)}</select></div>
      <div class="field"><label for="cs">מצב</label><select class="inp" id="cs" name="status">${opt('פעיל', 'active', c.status || 'active')}${opt('בוטל', 'cancelled', c.status)}</select></div></div>
      <div class="field"><label for="cx">איך הוא מופיע בדוח (מילה מתוך שם בית העסק)</label><input class="inp" id="cx" name="match" value="${esc(c.match || '')}"></div>
      <div class="field"><label for="cnote">הערה</label><input class="inp" id="cnote" name="note" value="${esc(c.note || '')}"></div>
      <button class="btn pri full" type="submit">שמירה</button>${sh.id ? '<button class="btn danger full" type="button" data-a="commitDel">מחיקה</button>' : ''}</form>`);
  }
  if (sh.type === 'before') {
    const r = sh.result;
    return sheet('לפני שקונים', `<form data-form="before" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="bn">מה רוצים לקנות</label><input class="inp" id="bn" name="name" value="${esc(sh.name || '')}" required></div>
      <div class="grid2"><div class="field"><label for="bp">מחיר (₪)</label><input class="inp num" id="bp" name="price" inputmode="numeric" value="${esc(sh.price || '')}" required></div><div class="field"><label for="bm">מתי</label><input class="inp" id="bm" name="m" type="month" value="${esc(sh.m || M.ym(M.today()))}"></div></div>
      <button class="btn pri full" type="submit">מה זה עושה למפלס?</button></form>
      ${r ? `<div class="card" style="background:var(--deep);color:#EEF3F2;border:0;line-height:1.6">${r.map(t => `<p style="margin:4px 0">${esc(t)}</p>`).join('')}</div><button class="btn full" data-a="beforeToFund">לשמור כקופה</button>` : ''}`);
  }
  if (sh.type === 'import') {
    const p = sh.preview;
    return sheet('ייבוא', `<div class="card" style="display:flex;flex-direction:column;gap:6px">${p.lines.map(l => `<p style="margin:0">${l}</p>`).join('')}</div>
      ${p.warn ? `<div class="alert">${ic('alert', 18)}<div>${esc(p.warn)}</div></div>` : ''}
      <button class="btn pri full" data-a="importGo" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'מייבא…' : 'ייבוא'}</button>`);
  }
  if (sh.type === 'review') {
    const t = store.tx(sh.id);
    if (!t) return '';
    const left = M.inMonth(store.txs(), ui.txMonth).filter(x => !x.cat || x.guess).length;
    const cur = t.cat ? M.catOf(s, t.cat).name : '';
    return sheet('לבדיקה · ' + left, `<div class="card"><p class="h3">${esc(t.merchant)}</p><p class="sub">${esc(dayLabel(t.date))} · ${fmt(t.amount, 2)} ₪${cur ? ' · הניחוש: ' + esc(cur) : ''}</p></div>
      <p class="hint">בוחרים תחום פעם אחת, והאפליקציה זוכרת את בית העסק לתמיד, גם בתנועות הקודמות שלו.</p>
      <div class="chips">${s.cats.map(c => `<button class="chip" data-a="reviewPick" data-k="${esc(c.k)}">${ic(c.icon, 14)} ${esc(c.name)}</button>`).join('')}</div>
      <div class="grid2"><button class="btn" data-a="reviewOnce">חד־פעמי</button><button class="btn" data-a="reviewSkip">אחר כך</button></div>
      ${left > 1 ? `<button class="btn full" data-a="acceptGuesses">הניחושים נכונים: לאשר את כל ה־${left}</button>` : ''}`);
  }

  if (sh.type === 'week') {
    const r = M.weekReview(s, store.txs(), store.incs());
    return sheet('השבוע שעבר', `<p class="sub">${esc(dayLabel(r.from))} עד ${esc(dayLabel(r.to))}</p><div class="card" style="background:var(--deep);color:#EEF3F2;border:0">${r.lines.map(t => `<p style="margin:6px 0;line-height:1.5">${esc(t)}</p>`).join('')}</div>
      <div class="card"><p class="h3">השבוע הזה</p>${M.insights(s, store.txs()).slice(0, 2).map(t => `<p class="hint" style="margin:6px 0">${esc(t)}</p>`).join('')}</div>
      <button class="btn pri full" data-a="weekDone">הבנתי</button>`);
  }
  if (sh.type === 'close') {
    const m = sh.m, next = M.addMonths(m, 1), mHe = M.monthName(m).split(' ')[0], nHe = M.monthName(next).split(' ')[0];
    const last = m + '-' + String(M.dim(m)).padStart(2, '0');
    const txs = store.txs(), incs = store.incs();
    const c = M.monthClose(s, txs, incs, m);
    const pl = M.monthPlan(s, txs, incs, last), lo = M.monthLeftover(txs, incs, m);
    const d = ui.closeDraft && ui.closeDraft.m === m ? ui.closeDraft : (ui.closeDraft = { m });
    const dv = (k, def) => d[k] != null ? d[k] : def;
    const step = (n, done, title, body) => `<div class="card q"><div class="hd2"><span class="tl sm ${done ? '' : 'warn'}">${done ? ic('check', 16) : n}</span><b>${title}</b></div>${body}</div>`;
    const offCard = M.inMonth(txs, m).filter(t => t.wallet !== 'isracard').length;
    const comAl = M.alerts(M.withAlloc(s, pl), txs, last).filter(a => /^(price|back|fam|new|max)/.test(a.k));
    const sug = M.suggestBudget(s, txs).filter(x => x.sug !== x.cur);
    const nextPlans = (s.plans || []).filter(x => !x.done && x.dir === 'in' && x.date && M.ym(x.date) === next);
    const savAge = s.savingsAt ? Math.round((Date.parse(M.today()) - Date.parse(s.savingsAt)) / 864e5) : null;
    const askSav = savAge == null || savAge > 60 || ui.closeShowSav;
    const rows = pl.rows.filter(r => r.alloc > 0 || r.spent).sort((a, b) => b.over - a.over || b.spent - a.spent).slice(0, 6).map(r => `<div class="score-part"><span>${esc(r.name)}</span><span class="num" style="color:${r.over ? 'var(--bad)' : 'inherit'}">${fmt(r.spent)} / ${fmt(r.alloc)}${r.over ? ' · חריגה ' + fmt(r.over) : ''}</span></div>`).join('');
    return sheet('סגירת ' + M.monthName(m), `<p class="hint" style="margin:0">חמש דקות. כל שאלה אפשר לדלג, ומה שדילגת עליו מחכה בפעם הבאה.</p>
      <p class="part">לסגור את ${esc(mHe)}</p>
      ${step(1, c.imported > 0, 'הדוח של ישראכרט', c.imported ? `<p class="hint">${c.imported} תנועות מהדוח כבר בפנים.</p>` : `<p class="hint">עוד לא יובא דוח לחודש הזה. הוא יורד באתר של ישראכרט כקובץ אקסל, אחרי החיוב ב־2 לחודש.</p><label class="btn full">${ic('upload', 18)} ייבוא דוח<input type="file" id="importFile" style="display:none"></label>`)}
      ${step(2, c.uncat === 0, 'סיווג', c.uncat ? `<button class="btn full" data-a="closeReview">${c.uncat} תנועות מחכות לסיווג</button>` : '<p class="hint">הכל מסווג.</p>')}
      ${step(3, !!d.offOk, 'הוצאות מחוץ לכרטיס', `<p class="hint">היו הוצאות בביט, במזומן או בהעברה שלא נרשמו? ${offCard ? 'כבר רשומות ' + offCard + '.' : 'עוד לא נרשמה אף אחת.'}</p><div class="grid2"><button class="btn" data-a="closeGo" data-k="add">+ הוצאה</button><button class="btn" data-a="closeOff">${d.offOk ? '✓ אין עוד' : 'אין עוד'}</button></div>`)}
      ${step(4, lo.inc > 0, 'הכנסות', `<p class="hint">${lo.inc ? 'נרשמו ' + fmt(lo.inc) + ' ₪ ב' + esc(mHe) + '. נכנסה הכנסה שלא רשמת?' : 'לא נרשמה הכנסה ב' + esc(mHe) + '. אם הייתה, כדאי לרשום אותה עם התאריך שלה.'}</p><button class="btn full" data-a="closeGo" data-k="inc">+ הכנסה</button>`)}
      ${step(5, true, 'המספרים', `<div class="score-part"><span>נכנס</span><span class="num">${fmt(lo.inc)} ₪</span></div><div class="score-part"><span>יצא</span><span class="num">${fmt(lo.out)} ₪</span></div><div class="score-part" style="font-weight:700"><span>${lo.left >= 0 ? 'נשאר' : 'חסר'}</span><span class="num">${fmt(Math.abs(lo.left))} ₪</span></div>${pl.source === 'income' ? `<p class="hint">היעד להשקעות היה ${fmt(pl.invest)} ₪.${pl.fromInvest ? ' חריגות שלא נספגו הורידו ממנו ' + fmt(pl.fromInvest) + ' ₪.' : pl.overSum ? ' החריגות קוזזו בתוך החודש, והיעד לא נפגע.' : ''}</p>` : ''}${rows}${c.lotto ? `<p class="hint">לוטו: ${c.lotto} ${c.lotto > 1 ? 'טפסים. הכלל: טופס אחד בחודש.' : 'טופס, ' + fmt(c.lottoAmt) + ' ₪.'}</p>` : ''}`)}
      ${comAl.length ? step(6, false, 'הקבועים', `<p class="hint">${comAl.length} ${comAl.length === 1 ? 'התרעה' : 'התרעות'} על חיובים קבועים: ${esc(comAl.slice(0, 2).map(a => a.title).join(', '))}.</p><button class="btn full" data-a="closeGo" data-k="fixed">לבדוק</button>`) : ''}
      <form data-form="close" style="display:flex;flex-direction:column;gap:12px">
      ${step(comAl.length ? 7 : 6, false, 'כמה העברת להשקעות?', `<p class="hint">${lo.transfer ? 'לפי מה שנשאר, אפשר היה להעביר עד ' + fmt(lo.transfer) + ' ₪.' : 'החודש לא נשאר עודף להעביר.'} הסכום נכנס לציון ולמעקב.</p><input class="inp num" name="invested" inputmode="numeric" placeholder="${esc(lo.transfer || 0)}" value="${esc(dv('invested', ((s.closes || {})[m] || {}).invested ?? ''))}" aria-label="כמה הועבר להשקעות">`)}
      <p class="part">להכין את ${esc(nHe)}</p>
      ${step('א', nextPlans.length > 0, 'הכנסה צפויה', `${nextPlans.length ? `<p class="hint">כבר רשום: ${esc(nextPlans.map(x => x.name + ' ' + fmt(x.amount)).join(' · '))}</p>` : '<p class="hint">משכורת, הופעה, כל מה שכבר ידוע. הכנסה שסומנה כסגורה נכנסת לחלוקה מראש.</p>'}<div class="grid2"><input class="inp" name="ename" placeholder="ממה" value="${esc(dv('ename', ''))}" aria-label="ממה ההכנסה"><input class="inp num" name="eamount" inputmode="numeric" placeholder="סכום" value="${esc(dv('eamount', ''))}" aria-label="סכום צפוי"></div><div class="grid2"><input class="inp" name="edate" type="date" value="${esc(dv('edate', next + '-10'))}" aria-label="תאריך צפוי"><label class="check"><input type="checkbox" name="esure" ${dv('esure', true) ? 'checked' : ''}> סגור</label></div>`)}
      ${step('ב', false, 'משהו גדול בדרך?', `<p class="hint">נסיעה, קנייה, החזר. אירוע שתרשום מופיע בחלוקה ובגרף של החיסכון.</p><button class="btn full" type="button" data-a="closeGo" data-k="plans">אירועים צפויים</button>`)}
      ${step('ג', !sug.length, 'העוגנים', sug.length ? `<p class="hint">לפי ממוצע של החודשיים האחרונים, ${sug.length} תחומים זזו: ${esc(sug.slice(0, 3).map(x => x.name + ' ' + fmt(x.cur) + ' ← ' + fmt(x.sug)).join(' · '))}.</p><button class="btn full" type="button" data-a="closeGo" data-k="budget">לבדוק ולאשר</button>` : '<p class="hint">העוגנים תואמים לממוצע. אין מה לשנות.</p>')}
      ${step('ד', false, 'מטרה אחת ל' + esc(nHe), `<p class="hint">משפט אחד שיופיע במסך הראשי כל החודש.</p><input class="inp" name="focus" maxlength="90" value="${esc(dv('focus', ((s.closes || {})[m] || {}).focus || ''))}" aria-label="המטרה לחודש הבא">`)}
      <p class="part">תמונת מצב · למעקב, לא משפיע על התקציב</p>
      ${askSav ? step('ה', false, 'התיק והכרית', `<p class="hint">שווי התיק באפליקציה של בית ההשקעות, והיתרה בוואן זירו. אפשר לדלג.</p><div class="grid2"><input class="inp num" name="pv" inputmode="decimal" placeholder="שווי התיק" value="${esc(dv('pv', ''))}" aria-label="שווי התיק"><input class="inp num" name="cu" inputmode="decimal" placeholder="הכרית בעו״ש" value="${esc(dv('cu', ''))}" aria-label="הכרית בעו״ש"></div>`) : `<div class="card q"><p class="hint" style="margin:0">התיק והכרית עודכנו לפני ${savAge} ימים. אין צורך לעדכן עכשיו.</p><button class="btn full" type="button" data-a="closeSav">לעדכן בכל זאת</button></div>`}
      <button class="btn pri full" type="submit">לסגור את ${esc(mHe)}</button></form>`);
  }
  if (sh.type === 'salary') {
    const sp = M.salaryPlan(s), on = !!(s.salary && s.salary.on);
    return sheet('משכורת לעצמך', `<p class="hint">במקום לשלוף מהחיסכון כל פעם שצריך, מעבירים פעם בחודש סכום קבוע לחשבון השוטף, ומה שיש בשוטף זה מה שיש לחודש. ככה החיסכון יורד בקצב ידוע, ורואים מראש כמה משכורות נשארו בו.</p>
      ${s.savings != null ? `<div class="card"><div class="score-part"><span>משכורות שהחיסכון מכסה</span><span class="num">${sp.left}</span></div><div class="score-part"><span>משכורות עד הקו האדום</span><span class="num">${sp.aboveRed}</span></div></div>` : ''}
      <form data-form="salary" style="display:flex;flex-direction:column;gap:12px">
      <label class="check"><input type="checkbox" name="on" ${on ? 'checked' : ''}> להפעיל תזכורת ביום המשכורת</label>
      <div class="grid2"><div class="field"><label for="sa">סכום (₪)</label><input class="inp num" id="sa" name="amount" inputmode="numeric" value="${esc((s.salary || {}).amount || '')}" placeholder="${esc(sp.auto)}"></div><div class="field"><label for="sd">יום בחודש</label><input class="inp num" id="sd" name="day" inputmode="numeric" value="${esc(sp.day)}"></div></div>
      <p class="sub">ריק = לפי התקציב: ${fmt(sp.auto)} ₪.</p>
      <button class="btn pri full" type="submit">שמירה</button></form>
      ${on ? `<button class="btn full" data-a="salaryPaid">${sp.paid ? 'לבטל את הסימון של ' + esc(M.monthName(sp.m).split(' ')[0]) : 'העברתי את המשכורת של ' + esc(M.monthName(sp.m).split(' ')[0])}</button>` : ''}`);
  }
  if (sh.type === 'plans') {
    const list = (s.plans || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const fut = list.filter(p => !p.done && p.date >= M.today()), past = list.filter(p => p.done || p.date < M.today());
    const row = p => `<button class="li" data-a="editPlan" data-id="${esc(p.id)}"><span class="tl ${p.dir === 'in' ? '' : 'warn'}">${ic(p.dir === 'in' ? 'inc' : 'bag')}</span><span class="grow"><span class="t"><span>${esc(p.name)}</span><span class="amt">${p.dir === 'in' ? '+' : '−'}${fmt(p.amount)} ₪</span></span><p class="m">${esc(dayLabel(p.date))}${p.sure ? '' : ' · לא סגור'}${p.done ? ' · עבר' : ''}</p></span></button>`;
    return sheet('אירועים צפויים', `<p class="hint">כל מה שאתה כבר יודע שיגיע: הופעה שנסגרה, החזר, נסיעה. אירועים עתידיים נכנסים לגרף של המסלול בכל התרחישים, אז הכנסה שעוד לא סגורה כדאי לסמן ככזו.</p>
      ${fut.length ? `<div class="list">${fut.map(row).join('')}</div>` : '<div class="card empty-st">אין אירועים צפויים.</div>'}
      <button class="btn pri full" data-a="newPlan">+ אירוע</button>
      ${past.length ? `<p class="day">עברו</p><div class="list">${past.slice(-6).reverse().map(row).join('')}</div>` : ''}`);
  }
  if (sh.type === 'plan') {
    const p = sh.id ? (s.plans || []).find(x => x.id === sh.id) || {} : { dir: 'in', sure: true };
    return sheet(sh.id ? 'אירוע' : 'אירוע חדש', `<form data-form="plan" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="pn">מה</label><input class="inp" id="pn" name="name" value="${esc(p.name || '')}" placeholder="למשל: הופעה בחיפה" required></div>
      <div class="grid2"><div class="field"><label for="pa">סכום (₪)</label><input class="inp num" id="pa" name="amount" inputmode="numeric" value="${esc(p.amount || '')}" required></div><div class="field"><label for="pd">תאריך</label><input class="inp" id="pd" name="date" type="date" value="${esc(p.date || '')}" required></div></div>
      <div class="field"><label for="pdir">כיוון</label><select class="inp" id="pdir" name="dir"><option value="in" ${p.dir === 'in' ? 'selected' : ''}>הכנסה</option><option value="out" ${p.dir === 'out' ? 'selected' : ''}>הוצאה</option></select></div>
      <label class="check"><input type="checkbox" name="sure" ${p.sure !== false ? 'checked' : ''}> סגור וסגור, לא רק אפשרות</label>
      <button class="btn pri full" type="submit">שמירה</button>
      ${sh.id ? '<button class="btn danger full" type="button" data-a="planDel">מחיקה</button>' : ''}</form>`);
  }
  if (sh.type === 'incomes') {
    const all = store.incs().sort((a, b) => b.date.localeCompare(a.date));
    const m = M.ym(M.today());
    return sheet('הכנסות', `<div class="card"><p class="stat-k">נכנס החודש</p><p class="stat-v num">${fmt(M.incTotal(all, m))} ₪</p><p class="stat-n sub">בחודש שעבר: ${fmt(M.incTotal(all, M.addMonths(m, -1)))} ₪</p></div>
      <button class="btn pri full" data-a="newInc">+ הכנסה</button>
      ${all.length ? `<div class="list">${all.slice(0, 30).map(i => `<button class="li" data-a="editInc" data-id="${esc(i.id)}"><span class="tl">${ic('inc')}</span><span class="grow"><span class="t"><span>${esc(i.from)}</span><span class="amt">+${fmt(i.amount)} ₪</span></span><p class="m">${esc(dayLabel(i.date))} · ${esc(M.incName(i.kind))}</p></span></button>`).join('')}</div>` : '<div class="card empty-st">עוד לא נרשמה הכנסה.</div>'}`);
  }
  if (sh.type === 'inc') {
    const i = sh.id ? store.incs().find(x => x.id === sh.id) || {} : { kind: sh.kind || 'career', date: sh.date || M.today() };
    return sheet(sh.id ? 'הכנסה' : 'הכנסה חדשה', `<form data-form="inc" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="if">ממי או על מה</label><input class="inp" id="if" name="from" value="${esc(i.from || '')}" placeholder="למשל: הופעה בבר, משמרת" required></div>
      <div class="grid2"><div class="field"><label for="ia">סכום נטו (₪)</label><input class="inp num" id="ia" name="amount" inputmode="decimal" value="${esc(i.amount || '')}" required></div><div class="field"><label for="idt">תאריך</label><input class="inp" id="idt" name="date" type="date" value="${esc(i.date || M.today())}" required></div></div>
      <div class="chips">${M.INC_KINDS.map(k => `<label class="chip"><input type="radio" name="kind" value="${esc(k.k)}" ${i.kind === k.k ? 'checked' : ''} style="accent-color:var(--water)"> ${esc(k.name)}</label>`).join('')}</div>
      ${sh.id ? '' : `<label class="check"><input type="checkbox" name="toSav" ${s.savings != null ? 'checked' : ''}> להוסיף לכרית בעו״ש</label>`}
      <button class="btn pri full" type="submit">שמירה</button>
      ${sh.id ? '<button class="btn danger full" type="button" data-a="incDel">מחיקה</button>' : ''}</form>`);
  }
  if (sh.type === 'career') {
    const y = sh.year || M.today().slice(0, 4);
    const b = M.careerBook(store.txs(), store.incs(), y);
    return sheet('ספר הקריירה · ' + y, `<div class="card" style="display:flex;flex-direction:column;gap:2px">
      <div class="score-part"><span>נכנס ממשחק ומוזיקה</span><span class="num">${fmt(b.in)} ₪</span></div>
      <div class="score-part"><span>הושקע בקריירה</span><span class="num">${fmt(b.out)} ₪</span></div>
      <div class="score-part" style="font-weight:700"><span>${b.net >= 0 ? 'רווח' : 'השקעה נטו'}</span><span class="num" style="color:${b.net >= 0 ? 'var(--ok)' : 'var(--warn-ink)'}">${fmt(Math.abs(b.net))} ₪</span></div></div>
      <p class="hint">השקעה בקריירה היא לא חור בתקציב. הספר הזה עונה על שאלה אחת: האם ההשקעה מתחילה להחזיר את עצמה.</p>
      ${b.months.length ? `<p class="day">לפי חודשים</p><div class="card">${b.months.map(x => `<div class="score-part"><span>${esc(M.monthName(x.m).split(' ')[0])}</span><span>נכנס ${fmt(x.in)} · יצא ${fmt(x.out)}</span></div>`).join('')}</div>` : ''}
      ${b.items.length ? `<p class="day">ההשקעות הגדולות</p><div class="list">${b.items.map(txRow).join('')}</div>` : ''}
      <button class="btn pri full" data-a="newInc" data-k="career">+ הכנסה מהופעה או מעבודת משחק</button>
      <div class="grid2"><button class="btn" data-a="careerYear" data-k="-1">${Number(y) - 1}</button><button class="btn" data-a="careerYear" data-k="1" ${Number(y) >= Number(M.today().slice(0, 4)) ? 'disabled' : ''}>${Number(y) + 1}</button></div>`);
  }
  if (sh.type === 'shortcuts') {
    const base = location.origin + location.pathname;
    const bit = base + '#add?src=bit&w=bit';
    const line = t => `<code class="ltr" style="display:block;background:var(--bg);padding:6px 8px;border-radius:8px;font-size:12px;word-break:break-all">${esc(t)}</code>`;
    return sheet('רישום אוטומטי מהאייפון', `<p class="hint">שני קיצורי דרך באפליקציית הקיצורים של האייפון. אפל פיי נרשם לבד ברקע, דרך תיבה מוצפנת. ביט נפתח בלחיצה אחת.</p>
      <div class="alert">${ic('alert', 18)}<div><b>לגבי הקיצור של ביט</b>באייפון, קיצור שפותח קישור פותח אותו בספארי, ולא באפליקציה שעל מסך הבית. לכן בשביל ביט נכנסים למאגר פעם אחת גם בספארי ומפעילים שם זיהוי פנים. לאפל פיי זה לא נדרש: הוא עובד ברקע.</div></div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px"><b>1. כל תשלום באפל פיי נרשם לבד, ברקע</b>
      ${store.inboxOn() ? `<p class="hint">התיבה פעילה. כל תשלום שהקיצור שולח מוצפן מיד בשרת במפתח שרק הכספת שלך יכולה לפתוח, ונכנס לכאן בפתיחה הבאה.</p>` : `<p class="hint">הקיצור שולח ברקע סכום ושם בית עסק בלבד. הם מוצפנים מיד בשרת במפתח ציבורי, ונפתחים רק כאן, עם המפתח הפרטי שבכספת. מספר כרטיס לא קיים בקיצורי דרך בכלל.</p>`}
      ${ui.inboxToken ? `<div class="alert">${ic('alert', 18)}<div><b>הקוד הסודי של הקיצור</b>הוא מוצג עכשיו פעם אחת. מעתיקים אותו לקיצור, ולא שומרים אותו בשום מקום אחר.</div></div>${line(ui.inboxToken)}<button class="btn pri full" data-a="copyLink" data-v="${esc(ui.inboxToken)}">${ic('link', 16)} העתקת הקוד</button>
      <p class="hint">באפליקציה
      ${line('Shortcuts')}
      נכנסים ללשונית
      ${line('Automation')}
      לוחצים על הפלוס, ובוחרים
      ${line('Transaction')}
      בגרסאות חדשות של האייפון השם הוא
      ${line('Wallet')}
      בוחרים את הכרטיסים, מסמנים
      ${line('Run Immediately')}
      ומכבים את
      ${line('Notify When Run')}
      ואז
      ${line('New Blank Automation')}
      מוסיפים את הפעולה
      ${line('Get Contents of URL')}
      עם הכתובת:</p>${line(api.inboxUrl())}<button class="btn full" data-a="copyLink" data-v="${esc(api.inboxUrl())}">${ic('link', 16)} העתקת הכתובת</button>
      <p class="hint">בפעולה פותחים את האפשרויות ובוחרים:
      ${line('Method: POST')}
      ${line('Request Body: JSON')}
      ומוסיפים שלושה שדות טקסט:
      ${line('t = הקוד הסודי')}
      ${line('a = Shortcut Input › Amount')}
      ${line('m = Shortcut Input › Merchant')}</p>
      <button class="btn full" data-a="inboxDone">סיימתי להגדיר</button>` : ''}
      ${store.inboxOn() && !ui.inboxToken ? `<div class="grid2"><button class="btn" data-a="inboxOn">קוד חדש</button><button class="btn danger" data-a="inboxOff">כיבוי התיבה</button></div><p class="sub">קוד חדש מבטל את הקודם. צריך להדביק אותו בקיצור מחדש.</p>` : ''}
      ${!store.inboxOn() && !ui.inboxToken ? `<button class="btn pri full" data-a="inboxOn" ${ui.busy ? 'disabled' : ''}>הפעלת התיבה</button>` : ''}</div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px"><b>2. ביט בלחיצה אחת</b>
      <p class="hint">לביט אין טריגר באייפון, אז הדרך הכי קצרה היא קיצור על מסך הבית או בנגיעה כפולה בגב הטלפון. קיצור חדש עם הפעולה
      ${line('Open URLs')}
      והכתובת:</p>${line(bit)}
      <button class="btn full" data-a="copyLink" data-v="${esc(bit)}">${ic('link', 16)} העתקת הכתובת</button>
      <p class="hint">נפתח מסך הוצאה חדשה כשהארנק כבר על ביט. לנגיעה בגב: בהגדרות, נגישות, מגע, ואז
      ${line('Back Tap')}</p></div>`);
  }
  if (sh.type === 'importErr') return sheet('הייבוא לא הצליח', `<div class="card" style="display:flex;flex-direction:column;gap:8px"><p class="h3" style="margin:0">${esc(sh.title)}</p><p class="hint" style="margin:0">${esc(sh.text)}</p><p class="sub ltr" style="margin:0;text-align:right">${esc(sh.file)}</p></div>
    <p class="day">מה אפשר לייבא</p><div class="card" style="display:flex;flex-direction:column;gap:6px;line-height:1.6"><p style="margin:0"><b>דוח ישראכרט:</b> מתוך פירוט העסקאות באתר או באפליקציה של ישראכרט, אקסל או פי די אף.</p><p style="margin:0"><b>חבילת פתיחה:</b> הקובץ עם התקציב ובתי העסק שלך, מהשיחה עם קלוד.</p><p style="margin:0"><b>גיבוי או אירועים:</b> קבצים שהמאגר עצמו יצר.</p></div>
    <label class="btn pri full">${ic('upload', 18)} לבחור קובץ אחר<input type="file" id="importFile" style="display:none"></label>`);
  if (sh.type === 'seed') return sheet('טעינת חבילת פתיחה בקוד', `<form data-form="seed" style="display:flex;flex-direction:column;gap:12px">
    <p class="hint">החבילה שמורה בשרת מוצפנת, ורק הקוד שקיבלת בשיחה פותח אותה. הפענוח קורה כאן בטלפון, והחבילה נמחקת מהשרת אחרי הטעינה.</p>
    <div class="field"><label for="sc">הקוד</label><input class="inp ltr" id="sc" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" required style="font-size:18px;letter-spacing:2px;text-align:center"></div>
    <button class="btn pri full" type="submit" ${ui.busy ? 'disabled' : ''}>${ui.busy ? 'פותח…' : 'טעינה'}</button></form>`);
  if (sh.type === 'explain') {
    const pl = M.monthPlan(s, store.txs(), store.incs()), b = Math.round(pl.band * 100);
    const line = (k, v) => `<div class="score-part"><span>${esc(k)}</span><span class="num">${v}</span></div>`;
    return sheet(pl.method === 'pct' ? 'איך החודש מחושב · שיטת האחוזים' : 'איך החודש מחושב · שיטת העוגנים', `<div class="card" style="display:flex;flex-direction:column;gap:2px">
      ${line(pl.source === 'budget' ? 'התקציב לחודש (אין הכנסה רשומה)' : 'נכנס' + (pl.expected ? ', כולל צפוי' : ''), fmt(pl.income) + ' ₪')}
      ${line('יורד קודם: קבועים, לא זזים', fmt(pl.fixed) + ' ₪')}
      ${line(pl.method === 'pct' ? (pl.learned ? 'הרגיל של התחומים, ' + (pl.histMonths.length >= 3 ? 'ממוצע 3 חודשים' : (pl.histMonths.length === 1 ? 'חודש אחד' : 'חודשיים') + ' ועוד העוגנים') : 'הרגיל של התחומים (עוד אין היסטוריה, לפי העוגנים)') : 'העוגנים של התחומים', fmt(pl.anchors) + ' ₪')}
      ${line('המצב', esc(M.STATE_NAME[pl.state]) + (pl.pct ? ' · ' + Math.abs(pl.pct) + '% ' + (pl.pct > 0 ? 'מעל' : 'מתחת') : ''))}
      ${line('הוקצה לתחומים', fmt(pl.allocFlex) + ' ₪')}
      ${line('מתוכם מרווח לחריגות', fmt(pl.buffer) + ' ₪')}
      ${pl.gap ? line('חסר אחרי הצמצום', fmt(pl.gap) + ' ₪') : line('יעד להשקעות', fmt(pl.invest) + ' ₪')}
      ${pl.overSum ? line('חריגות עד עכשיו', fmt(pl.overSum) + ' ₪') : ''}
      ${pl.fromBuffer ? line('נספג במרווח', fmt(pl.fromBuffer) + ' ₪') : ''}
      ${pl.fromOthers ? line('קוזז מתחומים עם מקום', fmt(pl.fromOthers) + ' ₪') : ''}
      ${pl.fromInvest ? line('ירד מההשקעות', fmt(pl.fromInvest) + ' ₪') : ''}
      ${line(pl.liveInvest < 0 ? 'מהכרית' : 'להשקעות, נכון לעכשיו', fmt(Math.abs(pl.liveInvest)) + ' ₪')}</div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px;line-height:1.6">
    <p style="margin:0"><b>הבסיס</b> הוא מה שנכנס החודש, ועוד הכנסה צפויה שסימנת כסגורה. חודש בלי הכנסה רשומה מתחלק לפי ${s.plan && s.plan.budget ? 'התקציב שקבעת לחודש כזה' : 'סכום העוגנים'}.</p>
    <p style="margin:0"><b>הקבועים</b> יורדים קודם ולא זזים לשום כיוון. אפשר לסמן תחום כקבוע בעוגנים ותחומים.</p>
    ${pl.method === 'pct' ? `<p style="margin:0"><b>שיטת האחוזים:</b> כל תחום מקבל את האחוז שהוא תפס בהוצאות שלך${pl.learned ? ' ב־' + pl.histMonths.length + ' החודשים האחרונים' : ''}, מתוך מה שנשאר אחרי הקבועים. פחות הכנסה, פחות לכל תחום.</p>
    <p style="margin:0"><b>התקרה:</b> תחום לא עולה מעל הרגיל שלו ועוד ${Math.round(pl.cap * 100)}%, גם בחודש רווחי מאוד.</p>
    <p style="margin:0"><b>ההשקעות</b> לוקחות קודם, עד ${fmt(pl.floor)} ₪, ורק אחר כך מתחלק השאר לתחומים. מה שנשאר מעל התקרות הולך להשקעות.</p>` : `<p style="margin:0"><b>שאר התחומים</b> זזים יחד מהעוגן שלהם: בחודש חלש עד ${b}% למטה, בחודש מרווח עד ${b}% למעלה.</p>
    <p style="margin:0"><b>העודף</b> הולך קודם להשקעות, עד ${fmt(pl.floor)} ₪. רק מעליהם, חצי מהעודף מרחיב את התחומים.</p>`}
    <p style="margin:0"><b>המרווח</b> הוא 5% מהתחומים, בשורה נפרדת. מה שלא ינוצל עד סוף החודש עובר להשקעות.</p>
    <p style="margin:0"><b>חריגה</b> בתחום נספגת קודם במרווח. אם הוא נגמר, היא מקוזזת ממה שעוד לא הוצא בתחומים אחרים, באופן יחסי ולא מתחת לרצפה שלהם. רק אם גם זה נגמר, היא יורדת מההשקעות.</p>
    <p style="margin:0"><b>תחום קבוע</b> לא זז. בתחום גמיש עם מנויים, כמו השקעה בקריירה, רק המנויים קבועים והשאר זז.</p></div>
    <button class="btn full" data-a="budgetSheet">לשנות עוגנים וכללים</button>`);
  }
  if (sh.type === 'settings') return vSettings(s);
  if (sh.type === 'confirm') return sheet(sh.title, `<p class="hint">${esc(sh.text)}</p><button class="btn ${sh.danger ? 'danger' : 'pri'} full" data-a="confirmYes">${esc(sh.yes)}</button>`);
  if (sh.type === 'pass') return sheet('החלפת סיסמת כספת', `<form data-form="pass" style="display:flex;flex-direction:column;gap:12px">
      <div class="field"><label for="op">הסיסמה הנוכחית</label><input class="inp ltr" id="op" name="op" type="password" required></div>
      <div class="field"><label for="np1">סיסמה חדשה</label><input class="inp ltr" id="np1" name="n1" type="password" minlength="10" required></div>
      <div class="field"><label for="np2">שוב</label><input class="inp ltr" id="np2" name="n2" type="password" minlength="10" required></div>
      <button class="btn pri full" type="submit">החלפה</button></form>`);
  if (sh.type === 'pk') return sheet('פתיחה בזיהוי פנים', `<form data-form="pk" style="display:flex;flex-direction:column;gap:12px"><p class="hint">כדי להפעיל, הקלד פעם אחת את סיסמת הכספת. אחר כך המאגר ייפתח בזיהוי פנים, וננעל לבד אחרי כמה דקות ברקע.</p><div class="field"><label for="pkp">סיסמת כספת</label><input class="inp ltr" id="pkp" name="p" type="password" required></div><button class="btn pri full" type="submit">הפעלה</button></form>`);
  return '';
}

function vSettings(s) {
  const row = (a, icon, t, m) => `<button class="li" data-a="${a}"><span class="tl">${ic(icon)}</span><span class="grow"><span class="t"><span>${t}</span></span>${m ? `<p class="m">${m}</p>` : ''}</span></button>`;
  return sheet('הגדרות', `<p class="day">כסף</p><div class="list">${row('savings', 'wave', 'החיסכון: תיק, כרית וקו אדום', s.savings != null ? fmt(s.savings) + ' ₪ · למעקב' : 'עוד לא הוזן')}${row('budgetSheet', 'list', 'עוגנים, תחומים וכללי החלוקה', fmt(M.totalBudget(s)) + ' ₪ בחודש רגיל')}${row('closeMonthAny', 'check', 'סגירת חודש', 'השאלון של ה־3 לחודש')}</div>
  <p class="day">נתונים</p><div class="list"><label class="li" style="cursor:pointer"><span class="tl">${ic('upload')}</span><span class="grow"><span class="t"><span>ייבוא דוח או חבילת פתיחה</span></span><p class="m">קובץ אקסל של ישראכרט, קובץ טבלה מהסקיל, או חבילת הפתיחה</p></span><input type="file" id="importFile" style="display:none"></label>${row('backup', 'box', 'גיבוי מוצפן', 'קובץ אחד שנפתח רק עם מפתח הכספת')}${row('seed', 'lock', 'טעינת חבילת פתיחה בקוד', 'בלי קובץ: מקלידים קוד, והחבילה נטענת')}${row('shortcuts', 'link', 'רישום אוטומטי מהאייפון', 'אפל פיי וביט, בלי להקליד')}</div>
  <p class="day">אבטחה</p><div class="list">${ui.pkEnrolled ? row('pkOff', 'face', 'פתיחה בזיהוי פנים: פעילה', 'לחיצה לכיבוי') : row('pkSetup', 'face', 'פתיחה בזיהוי פנים', 'מומלץ: פותח מהר וננעל לבד')}
  <div class="li" style="cursor:default"><span class="tl">${ic('lock')}</span><span class="grow"><span class="t"><span>נעילה אוטומטית</span></span><p class="m">אחרי כמה דקות ברקע (רק עם זיהוי פנים)</p></span><select class="inp" style="width:90px;height:40px" id="autolock">${[1, 5, 15, 60].map(v => `<option value="${esc(v)}" ${ui.autolock === v ? 'selected' : ''}>${v} דק׳</option>`).join('')}</select></div>
  ${row('passSheet', 'lock', 'החלפת סיסמת כספת', '')}</div>
  <div class="grid2"><button class="btn" data-a="lock">נעילה</button><button class="btn danger" data-a="signOut">התנתקות</button></div>
  <p class="sub" style="text-align:center">${store.S.pending ? store.S.pending + ' שינויים מחכים לחיבור' : store.S.lastSync ? 'מסונכרן' : ''}</p>`);
}

// ---------- טיפה חדשה ----------
function frequent(txs) {
  const n0 = Date.now() - 60 * 864e5, map = {};
  for (const t of txs) {
    if (t.kind !== 'var' || Date.parse(t.date) < n0 || t.amount <= 0) continue;
    const k = M.ruleKey(t.merchant);
    (map[k] = map[k] || { k, name: t.merchant, n: 0, amts: [], cat: t.cat, wallet: t.wallet }).n++;
    map[k].amts.push(Number(t.amount));
  }
  return Object.values(map).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3).map(x => { const a = x.amts.sort((p, q) => p - q); return Object.assign(x, { typical: Math.round(a[Math.floor(a.length / 2)]) }); });
}
function vAdd(sh, s) {
  const d = sh.draft, txs = store.txs();
  const fr = frequent(txs);
  const cat = d.cat ? M.catOf(s, d.kind === 'once' ? 'fund' : d.cat) : null;
  const wv = d.cat === 'eat' ? M.weekVisits(s, txs) : null;
  const amt = d.amount || '0';
  const tiles = fr.map(f => `<button class="tile ${M.ruleKey(d.merchant) === f.k ? 'on' : ''}" data-a="pickFreq" data-k="${esc(f.k)}"><span class="tl sm">${ic(M.catOf(s, f.cat).icon, 16)}</span><span class="nm">${esc(f.name)}</span><span class="av">~${f.typical} ₪</span></button>`).join('')
    + `<button class="tile" data-a="focusMer"><span class="tl sm">${ic('dot', 16)}</span><span class="nm">אחר</span><span class="av">הקלדה</span></button>`;
  const after = wv && !sh.id ? Math.max(0, wv.visits - 1) : null;
  return sheet(sh.id ? 'עריכת תנועה' : 'הוצאה חדשה', `
    ${sh.id ? '' : `<div class="tiles">${tiles}</div>`}
    <div class="big"><p class="v num">${esc(amt)} ₪</p><p class="m">${esc(cat ? cat.name : 'בחר תחום')} · ${esc(dayLabel(d.date))}</p></div>
    <input class="mer" id="mer" placeholder="בית עסק" value="${esc(d.merchant)}" list="merList" autocomplete="off" aria-label="בית עסק">
    <datalist id="merList">${[...new Set(txs.map(t => t.merchant))].slice(0, 80).map(m => `<option value="${esc(m)}">`).join('')}</datalist>
    <div class="chips" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px">${s.cats.filter(c => c.k !== 'fund').map(c => `<button class="chip ${d.cat === c.k ? 'on' : ''}" data-a="dCat" data-k="${esc(c.k)}">${ic(c.icon, 14)} ${esc(c.name)}</button>`).join('')}</div>
    <div class="chips">${M.WALLETS.map(w => `<button class="chip ${d.wallet === w.k ? 'on' : ''}" data-a="dWallet" data-k="${esc(w.k)}">${esc(w.name)}</button>`).join('')}<button class="chip ${d.kind === 'once' ? 'on' : ''}" data-a="dOnce">חד־פעמי</button></div>
    <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(k => `<button class="key" data-a="key" data-k="${esc(k)}" ${k === '⌫' ? 'aria-label="מחיקה"' : ''}>${k}</button>`).join('')}</div>
    <div class="grid2"><input class="inp" type="date" id="dDate" value="${esc(d.date)}" aria-label="תאריך"><input class="inp" id="dNote" placeholder="הערה" value="${esc(d.note || '')}" aria-label="הערה"></div>
    <button class="btn pri full" data-a="saveTx" style="min-height:54px;font-size:17px">${DROP(14, 18)} ${sh.id ? 'שמירה' : 'הוספה'}</button>
    ${after != null ? `<p class="sub" style="text-align:center">אחרי ההוספה: ${after === 0 ? 'אין עוד ביקורים בתקרה של השבוע' : 'נשארים ' + after + ' ביקורים בחוץ השבוע'}</p>` : ''}
    ${sh.id ? `<button class="btn danger full" data-a="delTx">מחיקה</button>` : ''}`);
}

// ---------- פעולות ----------
function openAdd(t) {
  const draft = t ? { amount: String(t.amount), merchant: t.merchant, cat: t.cat, kind: t.kind || 'var', wallet: t.wallet || 'isracard', date: t.date, note: t.note || '', source: t.source || 'manual' }
    : { amount: '', merchant: '', cat: null, kind: 'var', wallet: 'isracard', date: M.today(), note: '', source: 'manual' };
  ui.sheet = { type: 'add', id: t ? t.id : null, draft, catManual: !!t };
  render();
}
function syncDraftFields() {
  const sh = ui.sheet; if (!sh || sh.type !== 'add') return;
  const m = document.getElementById('mer'), dt = document.getElementById('dDate'), nt = document.getElementById('dNote');
  if (m) sh.draft.merchant = m.value; if (dt && dt.value) sh.draft.date = dt.value; if (nt) sh.draft.note = nt.value;
}

// חזרה לשאלון סגירת החודש, אם יצאנו ממנו לפעולה אחת
function back() { const m = ui.returnTo; ui.returnTo = null; ui.sheet = m && (!ui.sheet || ui.sheet.type !== 'close') ? { type: 'close', m } : null; render(); }
const A = {
  tab(el) { ui.tab = el.dataset.k; ui.catFilter = null; render(); $('.main').scrollTop = 0; },
  txView(el) { ui.txView = el.dataset.k; render(); },
  add() { openAdd(null); },
  closeSheet() { ui.inboxToken = null; back(); },
  closeOv(el, ev) { if (ev.target === el) A.closeSheet(); },
  allCats() { ui.allCats = !ui.allCats; render(); },
  catTx(el) { ui.tab = 'tx'; ui.txView = 'list'; ui.txMonth = M.ym(M.today()); ui.catFilter = el.dataset.k; render(); },
  catFilter() { ui.catFilter = null; render(); },
  month(el) { const n = M.addMonths(ui.txMonth, Number(el.dataset.k)); if (n <= M.ym(M.today())) { ui.txMonth = n; render(); } },
  sc(el) { ui.sc = el.dataset.k; kv.set('sc', ui.sc); render(); },
  advisor() { ui.sheet = { type: 'advisor' }; render(); },
  goReview() { ui.txMonth = M.ym(M.today()); A.review(); },
  budgetFromHistory() { ui.sheet = { type: 'budget' }; ui.sheet.sug = M.suggestBudget(S(), store.txs()); render(); },
  explainHero() { ui.sheet = { type: 'explain' }; render(); },
  seed() { ui.sheet = { type: 'seed' }; render(); },
  savings() { ui.sheet = { type: 'savings' }; render(); },
  withdraw() { ui.sheet = { type: 'withdraw' }; render(); },
  mode() { ui.sheet = { type: 'mode' }; render(); },
  budgetSheet() { ui.sheet = { type: 'budget' }; render(); },
  settings() { ui.sheet = { type: 'settings' }; render(); },
  passSheet() { ui.sheet = { type: 'pass' }; render(); },
  async setMode(el) { await store.saveSettings({ mode: el.dataset.k }); ui.sheet = null; render(); toast('המצב עודכן'); },
  dismiss(el) { ui.dismissed.add(M.ym(M.today()) + el.dataset.k); kv.set('dismissed', [...ui.dismissed]); render(); },
  editTx(el) { const t = store.tx(el.dataset.id); if (t) openAdd(t); },
  pickFreq(el) {
    const f = frequent(store.txs()).find(x => x.k === el.dataset.k); if (!f) return;
    Object.assign(ui.sheet.draft, { merchant: f.name, cat: f.cat, wallet: f.wallet || 'isracard', amount: ui.sheet.draft.amount || String(f.typical) });
    render();
  },
  focusMer() { syncDraftFields(); ui.sheet.draft.merchant = ''; render(); const m = document.getElementById('mer'); if (m) m.focus(); },
  dCat(el) { syncDraftFields(); ui.sheet.draft.cat = el.dataset.k; ui.sheet.catManual = true; render(); },
  dWallet(el) { syncDraftFields(); ui.sheet.draft.wallet = el.dataset.k; render(); },
  dOnce() { syncDraftFields(); const d = ui.sheet.draft; d.kind = d.kind === 'once' ? 'var' : 'once'; render(); },
  key(el) {
    syncDraftFields();
    const d = ui.sheet.draft, k = el.dataset.k;
    if (k === '⌫') d.amount = d.amount.slice(0, -1);
    else if (k === '.') { if (!d.amount.includes('.')) d.amount = (d.amount || '0') + '.'; }
    else if (/\.\d\d$/.test(d.amount)) return;
    else if (d.amount.replace('.', '').length < 7) d.amount = (d.amount === '0' ? '' : d.amount) + k;
    const v = root.querySelector('.big .v'); if (v) v.textContent = (d.amount || '0') + ' ₪';
  },
  async saveTx() {
    syncDraftFields();
    const sh = ui.sheet, d = sh.draft, s = S();
    const amount = Number(d.amount);
    if (!amount) return toast('חסר סכום');
    if (!d.merchant.trim()) return toast('חסר בית עסק');
    if (!d.cat) { const g = M.categorize(s, d.merchant); if (g) { d.cat = g.cat; d.guess = g.src === 'guess'; if (d.kind !== 'once') d.kind = g.kind; } }
    else if (sh.catManual) d.guess = false;
    if (!d.cat) return toast('בחר תחום');
    const prev = sh.id ? store.tx(sh.id) : null;
    const t = Object.assign({}, prev || {}, d, { id: sh.id || undefined, amount });
    try {
      const id = await store.saveTx(t);
      if (sh.catManual && d.kind !== 'once') { const g = M.categorize(s, d.merchant, { guess: false }); if (!g || g.src !== 'rule' || g.cat !== d.cat) { await store.saveSettings(M.learnRule(s, d.merchant, d.cat, d.kind)); await recat(M.ruleKey(d.merchant)); } }
      back();
      toast(sh.id ? 'נשמר' : 'נוסף: ' + fmt(amount, amount % 1 ? 2 : 0) + ' ₪', sh.id ? null : () => store.deleteTx(id).then(render));
    } catch (e) { fail(e); }
  },
  delTx() { const id = ui.sheet.id; ui.sheet = null; store.deleteTx(id).then(() => { render(); toast('נמחק', () => store.restoreTx(id).then(render)); }); },
  review() { const t = M.inMonth(store.txs(), ui.txMonth).find(x => !x.cat || x.guess); if (t) { ui.sheet = { type: 'review', id: t.id }; render(); } },
  async acceptGuesses() { const list = M.inMonth(store.txs(), ui.txMonth).filter(x => x.guess && x.cat); await store.applyImport({ replace: list.map(t => ({ id: t.id, t: Object.assign({}, t, { guess: false }) })) }); ui.sheet = null; render(); toast('אושרו ' + list.length); },
  async reviewPick(el) {
    const t = store.tx(ui.sheet.id), s = S();
    await store.saveTx(Object.assign({}, t, { cat: el.dataset.k, guess: false }));
    await store.saveSettings(M.learnRule(s, t.merchant, el.dataset.k, 'var'));
    const n0 = await recat(M.ruleKey(t.merchant));
    if (n0) toast('עודכנו עוד ' + n0 + ' תנועות של ' + t.merchant);
    const n = M.inMonth(store.txs(), ui.txMonth).find(x => !x.cat || x.guess);
    if (n) { ui.sheet = { type: 'review', id: n.id }; render(); } else back();
  },
  async reviewOnce() {
    const t = store.tx(ui.sheet.id);
    await store.saveTx(Object.assign({}, t, { cat: 'shop', kind: 'once', guess: false }));
    const n = M.inMonth(store.txs(), ui.txMonth).find(x => !x.cat || x.guess);
    if (n) { ui.sheet = { type: 'review', id: n.id }; render(); } else back();
  },
  reviewSkip() { back(); },
  newFund() { ui.sheet = { type: 'fund' }; render(); },
  editFund(el) { ui.sheet = { type: 'fund', id: el.dataset.id }; render(); },
  async fundDone() { const s = S(); await store.saveSettings({ funds: s.funds.map(f => f.id === ui.sheet.id ? Object.assign({}, f, { done: !f.done }) : f) }); ui.sheet = null; render(); },
  fundDel() { const id = ui.sheet.id; confirm('למחוק את הקופה?', 'הקופה תימחק. התנועות עצמן לא משתנות.', 'מחיקה', async () => { const s = S(); await store.saveSettings({ funds: s.funds.filter(f => f.id !== id) }); }); },
  newCommit() { ui.sheet = { type: 'commit' }; render(); },
  newCommitFrom(el) { ui.sheet = { type: 'commit', pre: { name: el.dataset.m, match: M.ruleKey(el.dataset.m), monthly: Number(el.dataset.v), cat: el.dataset.c || 'subs' } }; render(); },
  editCommit(el) { ui.sheet = { type: 'commit', id: el.dataset.id }; render(); },
  commitDel() { const id = ui.sheet.id; confirm('למחוק את ההתחייבות?', 'היא תוסר מהרשימה ומבדיקות החיובים.', 'מחיקה', async () => { const s = S(); await store.saveSettings({ commitments: s.commitments.filter(c => c.id !== id) }); }); },

  week() { ui.sheet = { type: 'week' }; render(); },
  weekDone() { ui.weekSeen = M.weekKey(); kv.set('weekSeen', ui.weekSeen); ui.sheet = null; render(); },
  closeMonth() { ui.sheet = { type: 'close', m: M.addMonths(M.ym(M.today()), -1) }; render(); },
  closeMonthAny() { const t = M.ym(M.today()), prev = M.addMonths(t, -1); ui.sheet = { type: 'close', m: (S().closes || {})[prev] ? t : prev }; render(); },
  closeReview() { ui.returnTo = ui.sheet.m; ui.txMonth = ui.sheet.m; A.review(); },
  closeOff() { ui.closeDraft.offOk = !ui.closeDraft.offOk; render(); },
  closeSav() { ui.closeShowSav = true; render(); },
  closeGo(el) {
    const m = ui.sheet.m, k = el.dataset.k; ui.returnTo = m;
    if (k === 'add') { openAdd(null); ui.sheet.draft.wallet = 'bit'; ui.sheet.draft.date = M.dim(m) && m < M.ym(M.today()) ? m + '-' + String(M.dim(m)).padStart(2, '0') : M.today(); return render(); }
    if (k === 'inc') { ui.sheet = { type: 'inc', kind: 'job', date: m < M.ym(M.today()) ? m + '-' + String(M.dim(m)).padStart(2, '0') : M.today() }; return render(); }
    if (k === 'fixed') { ui.returnTo = null; ui.sheet = null; ui.tab = 'tx'; ui.txView = 'fixed'; return render(); }
    if (k === 'plans') { ui.sheet = { type: 'plans' }; return render(); }
    if (k === 'budget') { ui.sheet = { type: 'budget', sug: M.suggestBudget(S(), store.txs()) }; return render(); }
  },
  salary() { ui.sheet = { type: 'salary' }; render(); },
  async salaryPaid() { const s = S(), m = M.ym(M.today()); const sp = Object.assign({}, s.salaryPaid || {}); if (sp[m]) delete sp[m]; else sp[m] = M.today(); await store.saveSettings({ salaryPaid: sp }); render(); toast(sp[m] ? 'סומן: המשכורת הועברה' : 'הסימון בוטל'); },
  plans() { ui.sheet = { type: 'plans' }; render(); },
  newPlan() { ui.sheet = { type: 'plan' }; render(); },
  editPlan(el) { ui.sheet = { type: 'plan', id: el.dataset.id }; render(); },
  planDel() { const id = ui.sheet.id; confirm('למחוק את האירוע?', 'הוא יוסר מהגרף של המסלול.', 'מחיקה', async () => { const s = S(); await store.saveSettings({ plans: (s.plans || []).filter(p => p.id !== id) }); ui.sheet = { type: 'plans' }; }); },
  incomes() { ui.sheet = { type: 'incomes' }; render(); },
  newInc(el) { ui.sheet = { type: 'inc', kind: el && el.dataset.k }; render(); },
  editInc(el) { ui.sheet = { type: 'inc', id: el.dataset.id }; render(); },
  incDel() { const id = ui.sheet.id; confirm('למחוק את ההכנסה?', 'סכום החיסכון לא משתנה. אם הוספת אותו, אפשר לתקן במסך החיסכון.', 'מחיקה', async () => { await store.deleteTx(id); ui.sheet = { type: 'incomes' }; }); },
  career() { ui.sheet = { type: 'career' }; render(); },
  careerYear(el) { const y = Number(ui.sheet.year || M.today().slice(0, 4)) + Number(el.dataset.k); ui.sheet = { type: 'career', year: String(y) }; render(); },
  suggest() { ui.sheet.sug = M.suggestBudget(S(), store.txs()); render(); },
  suggestApply() { const sug = ui.sheet.sug; S().cats.forEach((c, i) => { const x = sug.find(y => y.k === c.k); const el = root.querySelector(`[name="c${i}"]`); if (x && el) el.value = x.sug; }); toast('ההצעה בטופס. בדוק ולחץ שמירה'); },
  shortcuts() { ui.sheet = { type: 'shortcuts' }; render(); },
  async inboxOn() { ui.busy = true; render(); try { ui.inboxToken = await store.inboxEnable(); ui.inboxWarn = null; ui.busy = false; render(); } catch (e) { fail(e); } },
  inboxDone() { ui.inboxToken = null; render(); toast('מעכשיו תשלומים באפל פיי ייכנסו לבד'); },
  inboxOff() { confirm('לכבות את תיבת אפל פיי?', 'הקוד בקיצור יפסיק לעבוד מיד, והמפתח הפרטי יימחק מהכספת.', 'כיבוי', async () => { await store.inboxDisable(); ui.inboxToken = null; }); },
  copyLink(el) { navigator.clipboard && navigator.clipboard.writeText(el.dataset.v).then(() => toast('הועתק')); },
  before() { ui.sheet = { type: 'before' }; render(); },
  async priceUpd(el) { const s = S(); await store.saveSettings({ commitments: s.commitments.map(c => c.id === el.dataset.id ? Object.assign({}, c, { monthly: Number(el.dataset.v) }) : c) }); render(); toast('המחיר עודכן'); },
  async beforeToFund() { const sh = ui.sheet, s = S(); await store.saveSettings({ funds: (s.funds || []).concat({ id: store.uid(), name: sh.name, target: sh.price, saved: 0, due: sh.m, icon: 'bag' }) }); ui.sheet = null; ui.tab = 'funds'; render(); toast('נשמר כקופה'); },
  async confirmYes() { const fn = ui.sheet.fn; ui.sheet = null; try { await fn(); render(); } catch (e) { fail(e); } },
  backup: async () => { const b = await store.exportBackup(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'application/json' })); a.download = 'maagar-backup-' + M.today() + '.json'; a.click(); toast('הגיבוי המוצפן ירד למכשיר'); },
  pkSetup() { if (!PK.supported()) return toast('המכשיר הזה לא תומך בפתיחה בזיהוי פנים'); ui.sheet = { type: 'pk' }; render(); },
  pkOff() { confirm('לכבות פתיחה בזיהוי פנים?', 'בפתיחה הבאה תצטרך להקליד את סיסמת הכספת.', 'כיבוי', async () => { await PK.remove(); ui.pkEnrolled = false; toast('כובה'); }); },
  async pkUnlock() {
    ui.busy = true; ui.err = ''; render();
    try { const k = await PK.unlock(); await store.unlockWithKey(k, ui.keysRow); ui.busy = false; await enterMain(); }
    catch (e) { ui.busy = false; ui.err = e.message || 'הפתיחה נכשלה'; render(); }
  },
  async lock() { ui.sheet = null; await store.lock(); ui.screen = 'unlock'; render(); },
  signOut() { confirm('להתנתק?', 'המידע המקומי יימחק מהמכשיר הזה. בשרת הוא נשאר מוצפן, ותוכל להיכנס שוב.', 'התנתקות', async () => { await store.signOutAll(); ui.screen = 'auth'; ui.err = ''; }); },
  toRecover() { ui.screen = 'recover'; ui.err = ''; render(); },
  toUnlock() { ui.screen = 'unlock'; ui.err = ''; render(); },
  copyRk() { navigator.clipboard && navigator.clipboard.writeText(ui.recoveryKey).then(() => toast('הועתק')); },
  rkDone() { if (!document.getElementById('rkok').checked) return toast('סמן שמירה לפני שממשיכים'); ui.recoveryKey = null; enterMain(); },
  async importGo() {
    const p = ui.sheet.preview; ui.busy = true; render();
    try { const n = await store.applyImport(p.apply); if (p.apply.settingsPatch) await recat(); if (p.apply.seedId) api.deleteSeed(p.apply.seedId).catch(() => { ui.seedWarn = true; toast('החבילה נטענה, אבל לא נמחקה מהשרת. היא נשארת מוצפנת ונעולה בקוד, וכדאי לבקש למחוק אותה'); }); ui.busy = false; ui.sheet = null; ui.tab = p.apply.create && p.apply.create.length || p.apply.replace ? 'tx' : 'runway'; ui.txView = 'list'; ui.txMonth = p.month || ui.txMonth; render(); toast('יובאו ' + n + ' רשומות'); }
    catch (e) { fail(e); }
  }
};
// סיווג לאחור: אחרי שלמדנו בית עסק (או ייבאנו כללים), מעדכנים את התנועות הקודמות שלו
async function recat(key) {
  const s = S(), list = [];
  for (const t of store.txs()) {
    if (t.kind === 'once') continue;
    if (key ? M.ruleKey(t.merchant) !== key : (t.cat && !t.guess)) continue;
    const g = M.categorize(s, t.merchant, { guess: false });
    if (g && (g.cat !== t.cat || t.guess)) list.push({ id: t.id, t: Object.assign({}, t, { cat: g.cat, kind: t.kind === 'fixed' ? 'fixed' : g.kind, guess: false }) });
  }
  if (list.length) await store.applyImport({ replace: list });
  return list.length;
}
function confirm(title, text, yes, fn, danger = true) { ui.sheet = { type: 'confirm', title, text, yes, fn, danger }; render(); }

// ---------- ייבוא ----------
function starterPreview(st, seedId) {
  const s = S(), txs = store.txs();
      const have = new Set(txs.map(t => t.date + '|' + t.amount + '|' + M.ruleKey(t.merchant)));
      if (!st || !st.settings || !Array.isArray(st.settings.cats)) throw new Error('חבילת הפתיחה פגומה');
      const create = (st.tx || []).slice(0, 20000).map(M.cleanTx).filter(Boolean).filter(t => !have.has(t.date + '|' + t.amount + '|' + M.ruleKey(t.merchant)));
      st.settings = M.cleanSettings(st.settings);
      const patch = Object.assign({}, st.settings, { savings: s.savings != null ? s.savings : st.settings.savings, savingsAt: s.savingsAt || st.settings.savingsAt, portfolio: s.portfolio || st.settings.portfolio || null, cushion: s.cushion || st.settings.cushion || null, withdrawals: (s.withdrawals || []).length ? s.withdrawals : (st.settings.withdrawals || []) });
      ui.sheet = { type: 'import', preview: { month: create.length ? M.ym(create.map(t => t.date).sort().pop()) : null, lines: ['<b>חבילת פתיחה</b>', create.length + ' תנועות היסטוריות' + (create.length < (st.tx || []).length ? ' (השאר כבר קיימות)' : ''), 'תקציב של ' + fmt(st.settings.cats.reduce((a, c) => a + (c.cap || 0), 0)) + ' ₪ ב־' + st.settings.cats.length + ' תחומים', (st.settings.rules || []).length + ' בתי עסק מוכרים', (st.settings.commitments || []).length + ' התחייבויות, ' + (st.settings.funds || []).length + ' קופות'], warn: 'ההגדרות מהחבילה יחליפו את ההגדרות הנוכחיות. סכום החיסכון, אם כבר הזנת, נשמר.', apply: { create, settingsPatch: patch, seedId } } };
}

async function onImport(file) {
  try {
    const r = await IMP.readFile(file);
    const s = S(), txs = store.txs();
    if (r.kind === 'plans') {
      const have = new Set((s.plans || []).map(p => p.date + '|' + p.name));
      const add = (r.data.plans || []).filter(p => p && p.name && p.date && Number(p.amount) > 0 && !have.has(p.date + '|' + p.name)).map(p => ({ id: store.uid(), name: M.normMerchant(p.name).slice(0, 60), date: String(p.date).slice(0, 10), amount: Math.abs(Number(p.amount)), dir: p.dir === 'in' ? 'in' : 'out', sure: p.sure !== false }));
      ui.sheet = { type: 'import', preview: { month: null, lines: ['<b>אירועים מהיומן</b>', esc(add.length + ' אירועים חדשים'), ...add.map(p => esc(p.name + ' · ' + dayLabel(p.date) + ' · ' + (p.dir === 'in' ? 'הכנסה ' : 'הוצאה ') + fmt(p.amount) + ' ₪'))], warn: '', apply: { create: [], settingsPatch: { plans: (s.plans || []).concat(add) } } } };
      return render();
    }
    if (r.kind === 'starter') { starterPreview(r.data); return render(); }
    let rows = r.rows;
    if (r.kind === 'statement') rows = rows.map(x => { const g = M.categorize(s, x.merchant); return Object.assign({}, x, { guess: !!g && g.src === 'guess' && !x.recurring, cat: g ? g.cat : null, kind: g ? g.kind : (x.recurring ? 'fixed' : 'var') }); });
    const plan = M.reconcile(txs, rows);
    const create = [], replace = [];
    for (const p of plan) {
      const base = { date: p.row.date, merchant: p.row.merchant, amount: p.row.amount, wallet: 'isracard', source: 'import', note: p.row.note || '', pending: !!p.row.pending, fxEst: !!p.row.fxEst };
      if (p.action === 'new') base.guess = !!p.row.guess;
      if (p.action === 'new') create.push(Object.assign(base, { cat: p.row.cat, kind: p.row.kind || 'var' }));
      else if (p.action === 'match') replace.push({ id: p.tx.id, t: Object.assign({}, p.tx, base, { cat: p.tx.cat || p.row.cat, kind: p.tx.kind || p.row.kind, note: p.tx.pending ? base.note : (p.tx.note || base.note), matched: true }) });
    }
    const skip = plan.filter(p => p.action === 'skip').length;
    const unc = create.filter(t => !t.cat || t.guess).length;
    const pendN = plan.filter(p => p.row.pending).length;
    const lines = [`<b>${r.kind === 'statement' ? 'דוח ישראכרט' : 'קובץ טבלה'}</b>`, plan.length + ' שורות בקובץ', create.length + ' תנועות חדשות', replace.length ? replace.length + ' הותאמו לרישום שכבר הוספת' : '', skip ? skip + ' כבר היו בכספת ודולגו' : '', pendN ? pendN + ' בהמתנה, עוד לא סופיות. בייבוא הבא הן יתעדכנו לבד' : '', r.charge ? 'החיוב הבא לפי הדוח: ' + fmt(r.charge, 2) + ' ₪' : '', unc ? (create.length - unc) + ' סווגו לבד, ' + unc + ' קיבלו ניחוש שכדאי לבדוק' : 'כל התנועות סווגו לבד'].filter(Boolean);
    let warn = '';
    if (r.kind === 'statement') {
      const tot = M.r2(r.totals.reduce((a, b) => a + b, 0));
      const ok = r.totals.length && (Math.abs(tot - r.sum) < 0.02 || r.totals.some(t => Math.abs(t - r.sum) < 0.02));
      lines.push('סכום השורות: ' + fmt(r.sum, 2) + ' ₪' + (r.totals.length ? ' · סה״כ בדוח: ' + r.totals.map(t => fmt(t, 2)).join(' + ') : ''));
      if (!ok) warn = r.totals.length ? 'סכום השורות לא תואם לסה״כ שבדוח. כדאי לבדוק לפני הייבוא שלא חסרה שורה.' : 'לא מצאתי בקובץ שורת סה״כ להשוואה. בדוק שהסכום תואם לדוח.';
      else lines.push('✓ תואם בדיוק לסה״כ שבדוח');
    }
    const months = rows.map(x => x.date).sort();
    ui.sheet = { type: 'import', preview: { month: months.length ? M.ym(months[months.length - 1]) : null, lines: lines.map(l => l.startsWith('<b>') ? l : esc(l)), warn, apply: { create, replace } } };
    render();
  } catch (e) {
    if (!e.importTitle) return fail(e);
    const kb = Math.max(1, Math.round((file.size || 0) / 1024));
    ui.sheet = { type: 'importErr', title: e.importTitle, text: e.importText, file: (file.name || 'קובץ') + ' · ' + kb + ' קילובייט' };
    render();
  }
}

// ---------- טפסים ----------
const F = {
  async auth(fd) {
    ui.busy = true; ui.err = ''; render();
    try { await api.signIn(String(fd.get('email')).trim(), String(fd.get('password'))); ui.busy = false; await afterLogin(); }
    catch (e) { ui.busy = false; ui.err = e.message; render(); }
  },
  async mfa(fd) {
    ui.busy = true; ui.err = ''; render();
    try { await api.mfaVerify(ui.mfaFactor, String(fd.get('code')).trim()); ui.busy = false; await afterLogin(); }
    catch (e) { ui.busy = false; ui.err = e.message; render(); }
  },
  async setup(fd) {
    const p1 = String(fd.get('p1')), p2 = String(fd.get('p2'));
    if (p1 !== p2) { ui.err = 'הסיסמאות לא זהות'; return render(); }
    ui.busy = true; ui.err = ''; render();
    try { ui.recoveryKey = await store.createVault(p1); ui.keysRow = await store.vaultState(); ui.busy = false; ui.screen = 'showRecovery'; render(); }
    catch (e) { ui.busy = false; ui.err = e.message; render(); }
  },
  async unlock(fd) {
    ui.busy = true; ui.err = ''; render();
    try { await store.unlock(String(fd.get('vp')), ui.keysRow, !!fd.get('remember')); ui.busy = false; await enterMain(); }
    catch (e) { ui.busy = false; ui.err = e.message; render(); }
  },
  async recover(fd) {
    if (fd.get('n1') !== fd.get('n2')) { ui.err = 'הסיסמאות לא זהות'; return render(); }
    ui.busy = true; render();
    try { ui.keysRow = await store.unlockWithRecovery(String(fd.get('rk')), String(fd.get('n1')), ui.keysRow); ui.busy = false; await enterMain(); toast('הסיסמה הוחלפה'); }
    catch (e) { ui.busy = false; ui.err = e.message; render(); }
  },
  async pass(fd) {
    if (fd.get('n1') !== fd.get('n2')) return toast('הסיסמאות החדשות לא זהות');
    try { await store.masterFromPass(String(fd.get('op')), ui.keysRow); ui.keysRow = await store.changePassphrase(String(fd.get('n1')), ui.keysRow); ui.sheet = null; render(); toast('סיסמת הכספת הוחלפה'); }
    catch (e) { fail(e); }
  },
  async pk(fd) {
    try { const k = await store.masterFromPass(String(fd.get('p')), ui.keysRow); await PK.enroll(k, (api.currentUser() || {}).id || 'me'); ui.pkEnrolled = true; ui.sheet = null; render(); toast('זיהוי פנים הופעל'); }
    catch (e) { fail(e); }
  },
  async savings(fd) {
    const n = x => { const v = Number(String(x || '').replace(/[,₪\s]/g, '')); return isFinite(v) && v >= 0 ? v : 0; };
    const pv = n(fd.get('pv')), pc = String(fd.get('pc') || '').trim() ? n(fd.get('pc')) : pv;
    const cu = n(fd.get('cu')), cf = n(fd.get('cf'));
    if (!pv && !cu) return toast('חסר שווי תיק או כרית');
    await store.saveSettings({ portfolio: { value: pv, cost: Math.min(pc, pv), at: M.today() }, cushion: { amount: cu, floor: cf, at: M.today() }, savingsAt: M.today(), income: { partial: n(fd.get('ip')), target: n(fd.get('it')) }, redLine: Math.max(1, n(fd.get('rl')) || 3) });
    ui.sheet = null; render(); toast('המאגר נמדד מחדש');
  },
  async withdraw(fd) {
    const s = S(), f = M.funding(s);
    const amount = Number(String(fd.get('amount') || '').replace(/[,₪\s]/g, ''));
    const date = String(fd.get('date') || M.today());
    if (!isFinite(amount) || amount <= 0) return toast('סכום לא תקין');
    const gross = f.gainShare ? M.r2(amount / (1 - f.gainShare * M.TAX)) : amount;
    if (f.value && gross > f.value) return toast('הסכום גדול משווי התיק');
    const ratio = f.value ? (f.value - gross) / f.value : 1;
    const patch = { withdrawals: (s.withdrawals || []).concat({ id: store.uid(), date, amount: M.r2(amount), gross, tax: M.r2(gross - amount) }) };
    if (s.portfolio) patch.portfolio = { value: M.r2(Math.max(0, f.value - gross)), cost: M.r2(f.cost * ratio), at: M.today() };
    patch.cushion = { amount: M.r2(f.cushion + amount), floor: f.floor, at: M.today() };
    await store.saveSettings(patch); ui.sheet = null; render(); toast('נרשמה משיכה: ' + fmt(amount) + ' ₪');
  },
  async budget(fd) {
    const s = S();
    const cats = s.cats.map((c, i) => Object.assign({}, c, { name: String(fd.get('n' + i) || c.name).trim() || c.name, cap: Math.max(0, Number(fd.get('c' + i)) || 0), locked: !!fd.get('l' + i) }));
    const n = k => { const v = Number(String(fd.get(k) || '').replace(/[,₪\s]/g, '')); return isFinite(v) && v >= 0 ? v : null; };
    const mb = String(fd.get('mbudget') || '').trim() ? n('mbudget') : null;
    const plan = { method: fd.get('method') === 'pct' ? 'pct' : 'anchors', cap: Math.min(1, Math.max(0, (n('cap') || 40) / 100)), band: Math.min(0.5, Math.max(0, (n('band') || 40) / 100)), investFloor: n('floor') == null ? M.PLAN_DEFAULT.investFloor : n('floor'), budget: mb };
    await store.saveSettings({ cats, plan }); back(); toast('העוגנים והכללים עודכנו');
  },
  async fund(fd) {
    const s = S(), sh = ui.sheet;
    const f = { name: String(fd.get('name')).trim(), target: Number(fd.get('target')) || 0, saved: Number(fd.get('saved')) || 0, due: String(fd.get('due') || '') };
    const funds = sh.id ? s.funds.map(x => x.id === sh.id ? Object.assign({}, x, f) : x) : (s.funds || []).concat(Object.assign({ id: store.uid(), icon: 'box' }, f));
    await store.saveSettings({ funds }); ui.sheet = null; render();
  },
  async commit(fd) {
    const s = S(), sh = ui.sheet;
    const c = { name: String(fd.get('name')).trim(), monthly: Number(fd.get('monthly')) || 0, cat: String(fd.get('cat')), payer: String(fd.get('payer')), status: String(fd.get('status')), match: String(fd.get('match') || '').trim(), note: String(fd.get('note') || '') };
    const list = sh.id ? s.commitments.map(x => x.id === sh.id ? Object.assign({}, x, c) : x) : (s.commitments || []).concat(Object.assign({ id: store.uid() }, c));
    await store.saveSettings({ commitments: list }); ui.sheet = null; render();
  },

  async seed(fd) {
    ui.busy = true; render();
    try {
      const rows = await api.listSeed();
      if (!rows || !rows.length) throw new Error('אין חבילה שמחכה לטעינה. אם כבר טענת אותה, היא נמחקה אחרי הטעינה.');
      let st = null, id = null;
      for (const r of rows) { try { st = await IMP.openSeed(r.enc, String(fd.get('code') || '')); id = r.id; break; } catch (e) { /* קוד לא מתאים לשורה הזו */ } }
      ui.busy = false;
      if (!st) { toast('הקוד לא נכון. בודקים שהוקלד בדיוק כמו בשיחה'); return render(); }
      starterPreview(st, id); render();
    } catch (e) { fail(e); }
  },
  async close(fd) {
    const s = S(), m = ui.sheet.m;
    const num = k => { const v = Number(String(fd.get(k) || '').replace(/[,₪\s]/g, '')); return String(fd.get(k) || '').trim() && isFinite(v) && v >= 0 ? v : null; };
    const patch = { closes: Object.assign({}, s.closes || {}, { [m]: { at: M.today(), focus: String(fd.get('focus') || '').trim(), invested: num('invested') } }) };
    const pv = num('pv'), cu = num('cu'), f = M.funding(s);
    if (pv != null) patch.portfolio = { value: pv, cost: s.portfolio ? Math.min(f.cost, pv) : pv, at: M.today() };
    if (cu != null) patch.cushion = { amount: cu, floor: f.floor, at: M.today() };
    if (pv != null || cu != null) patch.savingsAt = M.today();
    const ea = num('eamount'), ed = String(fd.get('edate') || '');
    if (ea && /^\d{4}-\d{2}-\d{2}$/.test(ed)) patch.plans = (s.plans || []).concat({ id: store.uid(), name: String(fd.get('ename') || '').trim() || 'הכנסה צפויה', date: ed, amount: ea, dir: 'in', sure: !!fd.get('esure') });
    const lot = M.inMonth(store.txs(), m).find(t => t.cat === 'lotto' && Number(t.amount) > 0);
    if (lot) patch.lottoLast = Number(lot.amount);
    await store.saveSettings(patch); ui.closeDraft = null; ui.closeShowSav = false; ui.returnTo = null; ui.sheet = null; render(); toast(M.monthName(m).split(' ')[0] + ' נסגר');
  },
  async salary(fd) {
    const s = S();
    await store.saveSettings({ salary: Object.assign({}, s.salary || {}, { on: !!fd.get('on'), amount: Number(fd.get('amount')) || null, day: Math.min(28, Math.max(1, Number(fd.get('day')) || 1)) }) });
    render(); toast('נשמר');
  },
  async plan(fd) {
    const s = S(), sh = ui.sheet;
    const p = { name: String(fd.get('name')).trim(), amount: Math.abs(Number(fd.get('amount')) || 0), date: String(fd.get('date')), dir: String(fd.get('dir')) === 'out' ? 'out' : 'in', sure: !!fd.get('sure') };
    if (!p.amount || !p.date) return toast('חסר סכום או תאריך');
    const plans = sh.id ? (s.plans || []).map(x => x.id === sh.id ? Object.assign({}, x, p) : x) : (s.plans || []).concat(Object.assign({ id: store.uid() }, p));
    await store.saveSettings({ plans }); ui.sheet = { type: 'plans' }; render();
  },
  async inc(fd) {
    const sh = ui.sheet;
    const prev = sh.id ? store.incs().find(x => x.id === sh.id) : null;
    const i = Object.assign({}, prev || {}, { from: String(fd.get('from')).trim(), amount: Number(String(fd.get('amount')).replace(/[,₪\s]/g, '')) || 0, date: String(fd.get('date')), kind: String(fd.get('kind') || 'other') });
    if (!i.amount || i.amount < 0) return toast('סכום לא תקין');
    await store.saveInc(i);
    const s = S();
    if (!sh.id && fd.get('toSav')) { const f = M.funding(s); await store.saveSettings(s.cushion || s.portfolio ? { cushion: { amount: M.r2(f.cushion + i.amount), floor: f.floor, at: M.today() } } : { savings: M.r2(Number(s.savings || 0) + i.amount), savingsAt: M.today() }); }
    if (ui.returnTo) back(); else { ui.sheet = { type: 'incomes' }; render(); } toast('נרשמה הכנסה: ' + fmt(i.amount) + ' ₪');
  },
  before(fd) {
    const s = S(), sh = ui.sheet;
    sh.name = String(fd.get('name')).trim(); sh.price = Number(fd.get('price')) || 0; sh.m = String(fd.get('m') || M.ym(M.today()));
    if (s.savings == null) { sh.result = ['קודם צריך להזין את שווי התיק ואת הכרית, כדי שיהיה מפלס למדוד.']; return render(); }
    const base = M.runway(s, ui.sc), with_ = M.runway(s, ui.sc, { m: sh.m, amount: sh.price });
    const lbl = rw => M.runwayLabel(rw) === 'יציב' ? 'יציב' : M.runwayLabel(rw) + ' חודשים';
    const out = ['היום: ' + lbl(base) + '. אחרי ' + sh.name + ': ' + lbl(with_) + '.'];
    if (with_.redAt && (!base.redAt || with_.redAt < base.redAt)) out.push('המפלס יגיע לקו האדום ב' + M.monthName(with_.redAt) + (base.redAt ? ' במקום ב' + M.monthName(base.redAt) : '') + '.');
    else out.push('המפלס נשאר מעל הקו האדום.');
    const n = Math.max(1, monthsBetween(M.ym(M.today()), sh.m) + 1);
    const per = Math.ceil(sh.price / n);
    if (sh.price >= 200) out.push('לפני הקנייה: אם החנות היא רשת שמכבדת את הכרטיס הנטען של בהצדעה, טעינה מראש בהנחה של 15% חוסכת כאן בערך ' + fmt(sh.price * 0.15) + ' ₪. הרשימה באתר של בהצדעה.');
    out.push(n > 1 ? 'כדי שהקנייה לא תוריד את המפלס, צריך לחסוך עבורה ' + fmt(per) + ' ₪ בחודש במשך ' + n + ' חודשים.' : 'זו קנייה של החודש הזה, והיא יורדת ישר מהמאגר.');
    sh.result = out; render();
  }
};

// ---------- אירועים ----------
root.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  if (!el || !root.contains(el)) return;
  const fn = A[el.dataset.a];
  if (fn) { if (el.dataset.a !== 'closeOv') ev.preventDefault(); fn(el, ev); }
});
root.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target.closest('[data-form]'); if (!f) return;
  const fn = F[f.dataset.form]; if (fn) fn(new FormData(f));
});
root.addEventListener('change', ev => {
  if (ev.target.id === 'importFile' && ev.target.files[0]) { const f = ev.target.files[0]; ev.target.value = ''; onImport(f); }
  if (ev.target.id === 'autolock') { ui.autolock = Number(ev.target.value); kv.set('autolock', ui.autolock); toast('נשמר'); }
});
function closeDraftCapture(ev) {
  const f = ev.target.form;
  if (!f || f.dataset.form !== 'close' || !ui.closeDraft || !ev.target.name) return;
  ui.closeDraft[ev.target.name] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
}
root.addEventListener('change', closeDraftCapture);
root.addEventListener('input', ev => {
  closeDraftCapture(ev);
  if (ev.target.id === 'mer' && ui.sheet && ui.sheet.type === 'add') {
    const d = ui.sheet.draft; d.merchant = ev.target.value;
    if (!ui.sheet.catManual) { const g = M.categorize(S(), d.merchant, { guess: false }); d.cat = g ? g.cat : null; const sub = root.querySelector('.big .m'); if (sub) sub.textContent = (g ? M.catOf(S(), g.cat).name : 'בחר תחום') + ' · ' + dayLabel(d.date); root.querySelectorAll('[data-a="dCat"]').forEach(b => b.classList.toggle('on', b.dataset.k === d.cat)); }
  }
});


// ---------- רישום מהיר מקיצור דרך באייפון ----------
// הכתובת נושאת את הפרטים אחרי הסולמית, ולכן הם לא נשלחים לשום שרת. נשמרים רק בזיכרון הלשונית עד שהכספת נפתחת.
function readQuick() {
  const h = location.hash || '';
  if (!h.startsWith('#add')) return;
  const q = new URLSearchParams(h.slice(h.indexOf('?') + 1));
  const num = v => { const x = Number(String(v || '').replace(/[^\d.,]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(x) && x > 0 && x < 50000 ? M.r2(x) : null; };
  const src = ['applepay', 'bit'].includes(q.get('src')) ? q.get('src') : 'manual';
  const w = M.WALLETS.some(x => x.k === q.get('w')) ? q.get('w') : (src === 'bit' ? 'bit' : 'isracard');
  ui.quick = { amount: num(q.get('a')), merchant: M.normMerchant(q.get('m') || '').slice(0, 60), wallet: w, source: src, auto: q.get('auto') === '1' };
  try { sessionStorage.setItem('maagar.quick', JSON.stringify(ui.quick)); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
}
async function runQuick() {
  if (!ui.quick) { try { ui.quick = JSON.parse(sessionStorage.getItem('maagar.quick') || 'null'); } catch (e) {} }
  const q = ui.quick; ui.quick = null; try { sessionStorage.removeItem('maagar.quick'); } catch (e) {}
  if (!q || ui.screen !== 'main') return;
  const s = S(), g = q.merchant ? M.categorize(s, q.merchant) : null;
  if (q.auto && q.amount && g && g.src !== 'guess') {
    const id = await store.saveTx({ date: M.today(), amount: q.amount, merchant: q.merchant, cat: g.cat, kind: g.kind, wallet: q.wallet, source: q.source, note: '' });
    render(); toast('נרשם: ' + q.merchant + ' · ' + fmt(q.amount, q.amount % 1 ? 2 : 0) + ' ₪', () => store.deleteTx(id).then(render));
    return;
  }
  openAdd(null);
  Object.assign(ui.sheet.draft, { amount: q.amount ? String(q.amount) : '', merchant: q.merchant, wallet: q.wallet, source: q.source, cat: g ? g.cat : null, kind: g ? g.kind : 'var' });
  render();
}
window.addEventListener('hashchange', () => { readQuick(); if (ui.screen === 'main') runQuick(); });

async function pullInbox() {
  if (!store.inboxOn()) return;
  try {
    const r = await store.inboxPull();
    if (r.warn) { ui.inboxWarn = r.warn; render(); }
    else if (r.n) toast(r.n === 1 ? 'נכנס תשלום אחד מאפל פיי' : 'נכנסו ' + r.n + ' תשלומים מאפל פיי');
  } catch (e) { console.warn('inbox', e && e.status); }
}

// ---------- זרימת פתיחה ----------
async function afterLogin() {
  const factors = await api.verifiedFactors();
  if (factors.length && api.currentAal() !== 'aal2') { ui.mfaFactor = factors[0].id; ui.screen = 'mfa'; return render(); }
  ui.keysRow = await store.vaultState();
  if (!ui.keysRow) { ui.screen = 'setup'; return render(); }
  await loadPrefs();
  if (!ui.pkEnrolled && await store.tryRemembered(ui.keysRow)) return enterMain();
  ui.screen = 'unlock'; render();
}
async function loadPrefs() {
  ui.pkEnrolled = await PK.enrolled();
  const al = await kv.get('autolock'); ui.autolock = al == null ? 5 : al;
  ui.sc = (await kv.get('sc')) || 'partial';
  ui.dismissed = new Set((await kv.get('dismissed')) || []);
  ui.weekSeen = (await kv.get('weekSeen')) || null;
}
async function enterMain() {
  await loadPrefs();
  if (ui.pkEnrolled) await kv.del('mk');
  ui.screen = 'main'; ui.err = ''; ui.tab = 'home'; ui.sheet = null;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  await store.loadLocal();
  render();
  await runQuick().catch(fail);
  store.sync().then(pullInbox).then(render).catch(e => { if (e.status === 401) { ui.screen = 'auth'; render(); } });
}
store.onChange(() => { if (ui.screen === 'main' && !ui.sheet && !['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement || {}).tagName)) render(); });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { ui.hiddenAt = Date.now(); return; }
  if (!store.isUnlocked()) return;
  if (ui.pkEnrolled && ui.hiddenAt && Date.now() - ui.hiddenAt >= ui.autolock * 60000) { ui.sheet = null; await store.lock(); ui.screen = 'unlock'; render(); return; }
  store.sync().then(pullInbox).then(render).catch(() => {});
});
window.addEventListener('online', () => { if (store.isUnlocked()) store.sync().then(render); });

async function boot() {
  readQuick();
  render();
  if (!api.hasSession()) { ui.screen = 'auth'; return render(); }
  try { await afterLogin(); }
  catch (e) { ui.keysRow = ui.keysRow || null; ui.screen = e.status === 401 || !ui.keysRow ? 'auth' : 'unlock'; render(); }
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
