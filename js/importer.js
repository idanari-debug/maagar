// ייבוא: דוח ישראכרט כקובץ אקסל, קובץ טבלה (מהסקיל או מהלוח), וחבילת פתיחה.
// הכל נקרא במכשיר. הקובץ המקורי לא נשמר ולא עולה לשום מקום.
import { normMerchant, r2 } from './model.js';

// ---------- טבלה פשוטה ----------
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

// ---------- קובץ אקסל, בלי ספריות חיצוניות ----------
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

async function unzip(buf) {
  const u = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('הקובץ לא נראה כמו קובץ אקסל');
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = {};
  const td = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = td.decode(u.subarray(p + 46, p + 46 + nl));
    const lnl = dv.getUint16(off + 26, true), lxl = dv.getUint16(off + 28, true);
    const data = u.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize);
    files[name] = { method, data };
    p += 46 + nl + xl + cl;
  }
  return {
    async text(name) {
      const f = files[name]; if (!f) return null;
      return td.decode(f.method === 0 ? f.data : await inflate(f.data));
    },
    names: Object.keys(files)
  };
}

const colIdx = ref => { const m = /^([A-Z]+)/.exec(ref || ''); let n = 0; for (const ch of m ? m[1] : 'A') n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

export async function parseXLSX(buf) {
  const z = await unzip(buf);
  const dp = new DOMParser();
  const ssText = await z.text('xl/sharedStrings.xml');
  const shared = [];
  if (ssText) {
    const d = dp.parseFromString(ssText, 'application/xml');
    for (const si of d.getElementsByTagName('si')) shared.push([...si.getElementsByTagName('t')].map(t => t.textContent).join(''));
  }
  const sheets = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort();
  const all = [];
  for (const sn of sheets) {
    const d = dp.parseFromString(await z.text(sn), 'application/xml');
    for (const r of d.getElementsByTagName('row')) {
      const row = [];
      for (const c of r.getElementsByTagName('c')) {
        const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('is')[0];
        let val = v ? v.textContent : (is ? is.textContent : '');
        if (t === 's') val = shared[Number(val)] || '';
        row[colIdx(c.getAttribute('r'))] = val;
      }
      all.push(row.map(x => x == null ? '' : String(x)));
    }
  }
  return all;
}

// ---------- זיהוי דוח ישראכרט ----------
const num = s => { const n = Number(String(s || '').replace(/[₪,\s]/g, '').replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : NaN; };

function toDate(v) {
  const s = String(v || '').trim();
  let m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/.exec(s);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[0];
  const n = Number(s);
  if (isFinite(n) && n > 30000 && n < 80000) { // מספר תאריך של אקסל
    const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  return null;
}

// מוצא בכל קטע של הדוח את שורת הכותרות, ומשם קורא תאריך, בית עסק וסכום חיוב בשקלים.
export function readStatement(rows) {
  const out = [], totals = [];
  let cols = null;
  for (const r of rows) {
    const cells = r.map(c => String(c || '').trim());
    const joined = cells.join(' ');
    const hDate = cells.findIndex(c => /תאריך/.test(c));
    const hMer = cells.findIndex(c => /בית\s*(ה)?עסק|שם בית/.test(c));
    if (hDate >= 0 && hMer >= 0) {
      let hAmt = cells.findIndex(c => /סכום\s*חיוב/.test(c));
      if (hAmt < 0) hAmt = cells.findIndex(c => /סכום/.test(c));
      cols = { d: hDate, m: hMer, a: hAmt };
      continue;
    }
    if (/סה"?כ|סה״כ|סך הכל/.test(joined)) {
      const nums = cells.map(num).filter(n => isFinite(n) && n !== 0);
      if (nums.length) totals.push(nums[nums.length - 1]);
      continue;
    }
    if (!cols) continue;
    const date = toDate(cells[cols.d]);
    const amount = num(cells[cols.a]);
    const merchant = normMerchant(cells[cols.m]);
    if (!date || !merchant || !isFinite(amount)) continue;
    out.push({ date, merchant, amount: r2(amount), recurring: /ה\.?\s?קבע|הוראת קבע/.test(joined) });
  }
  return { rows: out, totals, sum: r2(out.reduce((s, x) => s + x.amount, 0)) };
}

// ---------- קובץ הטבלה של הסקיל או של הלוח ----------
const CAT_BY_NAME = {
  'אוכל בחוץ': 'eat', 'ביטוחים ובריאות': 'ins', 'כושר': 'fit', 'טיפוח': 'groom', 'דלק': 'fuel',
  'בילויים ותרבות': 'fun', 'השקעה בקריירה': 'career', 'שונות קטנות (ביט)': 'bit', 'שונות קטנות': 'bit',
  'קניות ומוצרים': 'shop', 'סופר ומכולת': 'super', 'הימורים ולוטו': 'lotto', 'לוטו': 'lotto', 'מינויים ובידור': 'subs'
};
export const catKeyByName = name => CAT_BY_NAME[String(name || '').trim()] || (String(name).startsWith('חד') ? 'fund' : null);
const KIND_BY_NAME = { 'משתנה': 'var', 'קבוע': 'fixed', 'חד-פעמי': 'once', 'חד־פעמי': 'once' };

export function readTable(rows) {
  const h = rows[0].map(x => String(x).trim());
  const ix = k => h.indexOf(k);
  if (ix('date') < 0 || ix('merchant') < 0 || ix('amount') < 0) return null;
  return rows.slice(1).map(r => {
    const cat = catKeyByName(r[ix('category')]);
    const kind = KIND_BY_NAME[String(r[ix('kind')] || '').trim()] || 'var';
    return { date: String(r[ix('date')]).slice(0, 10), merchant: normMerchant(r[ix('merchant')]), amount: r2(num(r[ix('amount')])), cat, kind, note: ix('note') >= 0 ? String(r[ix('note')] || '') : '' };
  }).filter(x => x.date && x.merchant && isFinite(x.amount));
}

// ---------- נקודת כניסה ----------
// מזהים את סוג הקובץ לפי התוכן שלו ולא לפי הסיומת, כי האייפון ואתרי הבנקים לא תמיד שומרים על סיומת נכונה.
function htmlTableRows(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const rows = [];
  for (const tr of doc.querySelectorAll('tr')) rows.push([...tr.querySelectorAll('th,td')].map(td => td.textContent.replace(/\s+/g, ' ').trim()));
  return rows;
}
export async function readFile(file) {
  const name = (file.name || '').toLowerCase();
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const sig = String.fromCharCode(...head);
  if (sig.startsWith('%PDF') || name.endsWith('.pdf')) throw new Error('קובץ פי די אף עוד לא נקרא באפליקציה. אני עובד על זה. בינתיים: באתר ישראכרט יש כפתור ייצוא לאקסל בפירוט העסקאות.');
  if (head[0] === 0xD0 && head[1] === 0xCF && head[2] === 0x11 && head[3] === 0xE0) throw new Error('זה קובץ אקסל בפורמט הישן, שהאפליקציה עוד לא קוראת. שלח אותו לקלוד בשיחה, ואתאים את הקריאה בדיוק לקובץ שלך.');
  let rows;
  if (sig.startsWith('PK')) rows = await parseXLSX(await file.arrayBuffer());
  else {
    const text = await file.text();
    const t = text.replace(/^\uFEFF/, '').trimStart();
    if (t.startsWith('{')) {
      const j = JSON.parse(t);
      if (j && j.type === 'maagar-plans') return { kind: 'plans', data: j };
      if (!j || j.type !== 'maagar-starter') throw new Error('זו לא חבילת פתיחה של המאגר');
      return { kind: 'starter', data: j };
    }
    rows = t.startsWith('<') ? htmlTableRows(t) : parseCSV(t);
  }
  if (!rows || !rows.length) throw new Error('הקובץ ריק, או בפורמט שהאפליקציה לא מכירה. שלח אותו לקלוד בשיחה.');
  const table = readTable(rows);
  if (table) return { kind: 'table', rows: table };
  const st = readStatement(rows);
  if (!st.rows.length) throw new Error('הקובץ נפתח, אבל לא מצאתי בו עסקאות. שלח אותו לקלוד בשיחה, ואתאים את הקריאה למבנה שלו.');
  return { kind: 'statement', ...st };
}
