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
    for (const si of d.getElementsByTagNameNS('*', 'si')) shared.push([...si.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join(''));
  }
  const sheets = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort();
  const all = [];
  for (const sn of sheets) {
    const d = dp.parseFromString(await z.text(sn), 'application/xml');
    // יש קבצים (כמו של ישראכרט) שכותבים את התגיות עם קידומת, למשל x:row, ולכן מחפשים לפי השם בלי קידומת
    for (const r of d.getElementsByTagNameNS('*', 'row')) {
      const row = [];
      let k = 0;
      for (const c of r.getElementsByTagNameNS('*', 'c')) {
        const t = c.getAttribute('t'), v = c.getElementsByTagNameNS('*', 'v')[0], is = c.getElementsByTagNameNS('*', 'is')[0];
        let val = v ? v.textContent : (is ? is.textContent : '');
        if (t === 's') val = shared[Number(val)] || '';
        const ref = c.getAttribute('r');
        k = ref ? colIdx(ref) : k;
        row[k++] = val;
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
// דוח ישראכרט (אקסל או פי די אף). יש בו שני חלקים:
// "עסקאות למועד חיוב" (סופיות) ו"עסקאות שטרם נקלטו" (בהמתנה, לפעמים במטבע זר).
// לכל חלק שורת סה"כ, ואליה משווים. מספר כרטיס, מספר שובר ופרטי מסגרת לא נקראים בכלל.
const FX = /[$€£]|USD|EUR|GBP|דולר|יורו/;
export function readStatement(rows) {
  const out = [], totals = [];
  let cols = null, section = 'charged', charge = null;
  let pend = [];
  const closePending = total => {
    // שורות במטבע זר בהמתנה: הסכום בשקלים נגזר משורת הסה"כ של החלק, באופן יחסי
    const fx = pend.filter(x => x.fx);
    if (fx.length && isFinite(total)) {
      const ils = pend.filter(x => !x.fx).reduce((a, x) => a + x.amount, 0);
      const left = total - ils, base = fx.reduce((a, x) => a + x.orig, 0) || 1;
      for (const x of fx) { x.amount = r2(left * x.orig / base); x.note = 'בהמתנה · ' + x.cur + x.orig + ', הסכום הסופי יופיע בחיוב'; }
    }
    pend = [];
  };
  for (const r of rows) {
    const cells = r.map(c => String(c == null ? '' : c).replace(/[‎‏‪-‮]/g, '').trim());
    const joined = cells.join(' ');
    if (/שטרם נקלטו/.test(joined) && !/סה"?כ|סה״כ/.test(joined) && cells.filter(Boolean).length <= 2) { section = 'pending'; cols = null; continue; }
    if (/למועד חיוב/.test(joined) && cells.filter(Boolean).length <= 2) { section = 'charged'; cols = null; continue; }
    const hDate = cells.findIndex(c => /^תאריך/.test(c));
    const hMer = cells.findIndex(c => /בית\s*(ה)?עסק|שם בית/.test(c));
    if (hDate >= 0 && hMer >= 0) {
      let hAmt = cells.findIndex(c => /סכום\s*חיוב/.test(c));
      if (hAmt < 0) hAmt = cells.findIndex(c => /סכום/.test(c));
      const hCur = cells.findIndex((c, i) => /מטבע/.test(c) && i > hAmt);
      cols = { d: hDate, m: hMer, a: hAmt, c: hCur };
      continue;
    }
    if (/סה"?כ|סה״כ|סך הכל/.test(joined)) {
      const nums = cells.map(num).filter(n => isFinite(n) && n !== 0);
      if (nums.length) {
        const t = nums[nums.length - 1];
        totals.push(t);
        if (section === 'pending') closePending(t); else if (/לחיוב/.test(joined)) charge = t;
      }
      continue;
    }
    if (!cols) continue;
    const date = toDate(cells[cols.d]);
    const rawAmt = cells[cols.a] || '';
    const amount = num(rawAmt);
    const merchant = normMerchant(cells[cols.m]);
    if (!date || !merchant || !isFinite(amount)) continue;
    const curCell = cols.c >= 0 ? cells[cols.c] : '';
    const fx = section === 'pending' && (FX.test(rawAmt) || (curCell && !/₪|ש"?ח|ILS/.test(curCell)));
    const row = { date, merchant, amount: r2(amount), recurring: /ה\.?\s?קבע|הוראת קבע/.test(joined), pending: section === 'pending' };
    if (row.pending) row.note = 'בהמתנה, עוד לא סופי';
    if (fx) Object.assign(row, { fx: true, orig: r2(amount), cur: (rawAmt.match(/[$€£]/) || [curCell || '$'])[0] });
    out.push(row);
    if (row.pending) pend.push(row);
  }
  closePending(NaN);
  for (const x of out) { if (x.fx) x.fxEst = true; delete x.fx; delete x.orig; delete x.cur; }
  return { rows: out, totals, charge, sum: r2(out.reduce((s, x) => s + x.amount, 0)) };
}

// ---------- פי די אף ----------
// הקורא של מוזילה, שמור בתוך האפליקציה עצמה. נטען רק כשבוחרים קובץ פי די אף.
async function pdfRows(buf) {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  const rows = [];
  for (let p = 1; p <= Math.min(doc.numPages, 20); p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 }));
    // שורות לפי גובה, ובתוך שורה מימין לשמאל, ותאים לפי רווח בין הקטעים
    const lines = [];
    for (const it of items.sort((a, b) => b.y - a.y)) {
      const l = lines.find(l => Math.abs(l.y - it.y) < 3);
      if (l) l.items.push(it); else lines.push({ y: it.y, items: [it] });
    }
    for (const l of lines) {
      const its = l.items.sort((a, b) => (b.x + b.w) - (a.x + a.w));
      const cells = [];
      let cur = null;
      for (const it of its) {
        if (cur && cur.left - (it.x + it.w) < 6) { const sp = cur.left - (it.x + it.w) > 1 ? ' ' : ''; cur.s = /[\u0590-\u05FF]/.test(it.s + cur.s) ? cur.s + sp + it.s : it.s + sp + cur.s; cur.left = it.x; }
        else { cur = { s: it.s, left: it.x }; cells.push(cur); }
      }
      // בפי די אף מימין לשמאל, נקודה בסוף שם באנגלית קופצת להתחלה (".SUNO INC"), אז מחזירים אותה למקום
      rows.push(cells.map(c => c.s.trim().replace(/^([.,;:!?]+)([^\u0590-\u05FF]*[A-Za-z][^\u0590-\u05FF]*)$/, '$2$1')));
    }
    page.cleanup();
  }
  try { await (doc.destroy ? doc.destroy() : doc.loadingTask && doc.loadingTask.destroy()); } catch (e) { /* לא קריטי */ }
  return rows;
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
// חבילת פתיחה שנשמרה בשרת מוצפנת בקוד: נפתחת רק כאן, עם הקוד
export async function openSeed(enc, code) {
  const te = new TextEncoder();
  const clean = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 16 || !String(enc).startsWith('s1.')) throw new Error('bad');
  const bin = atob(enc.slice(3)), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const base = await crypto.subtle.importKey('raw', te.encode(clean), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: u.slice(0, 16), iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const gz = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(16, 28), additionalData: te.encode('maagar-seed-v1') }, key, u.slice(28));
  const text = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const j = JSON.parse(text);
  if (!j || j.type !== 'maagar-starter') throw new Error('bad');
  return j;
}
function importError(title, text) { const e = new Error(title); e.importTitle = title; e.importText = text; return e; }
export async function readFile(file) {
  const name = (file.name || '').toLowerCase();
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const sig = String.fromCharCode(...head);
  if (head[0] === 0xD0 && head[1] === 0xCF && head[2] === 0x11 && head[3] === 0xE0) throw importError('קובץ אקסל בפורמט הישן', 'האפליקציה קוראת אקסל מהסוג החדש. באתר של ישראכרט, הייצוא לאקסל יוצא בפורמט הנכון.');
  let rows;
  if (sig.startsWith('%PDF')) {
    try { rows = await pdfRows(await file.arrayBuffer()); }
    catch (e) { console.warn('pdf', e); throw importError('לא הצלחתי לקרוא את הפי די אף', 'אפשר לנסות את קובץ האקסל של אותו דוח.'); }
    if (rows.some(r => r.join(' ').includes('maagar-starter'))) throw importError('חבילת הפתיחה נשמרה כפי די אף', 'האייפון שמר את הקובץ כתמונה של הטקסט, ומזה אי אפשר לקרוא נתונים. אפשר לטעון את החבילה בקוד: בהגדרות, "טעינת חבילת פתיחה בקוד".');
  } else if (sig.startsWith('PK')) rows = await parseXLSX(await file.arrayBuffer());
  else {
    let text = await file.text();
    // אם הקובץ נשמר כעמוד אינטרנט או כמסמך עם תגיות, מחלצים ממנו את הטקסט
    if (/&quot;type&quot;\s*:\s*&quot;maagar-/.test(text)) text = new DOMParser().parseFromString(text, 'text/html').body.textContent || text;
    const t = text.replace(/^\uFEFF/, '').trimStart();
    // קובץ של המאגר מזוהה לפי התוכן, גם אם האייפון שינה לו סיומת או הוסיף משהו בהתחלה
    const isOurs = /"type"\s*:\s*"maagar-(starter|plans)"/.test(text);
    if (t.startsWith('{') || isOurs) {
      let j = null;
      try { j = JSON.parse(isOurs ? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1) : t); }
      catch (e) { throw importError('הקובץ של המאגר פגום או נחתך בדרך', 'כדאי להוריד אותו שוב מהשיחה ולנסות שוב.'); }
      if (j && j.type === 'maagar-plans') return { kind: 'plans', data: j };
      if (!j || j.type !== 'maagar-starter') throw importError('זה קובץ נתונים שהמאגר לא מכיר', 'אפשר לייבא דוח של ישראכרט, אקסל או פי די אף, או קובץ של המאגר.');
      return { kind: 'starter', data: j };
    }
    rows = t.startsWith('<') ? htmlTableRows(t) : parseCSV(t);
  }
  if (!rows || !rows.length) throw importError('לא זיהיתי את סוג הקובץ', 'אפשר לייבא דוח של ישראכרט, אקסל או פי די אף, או קובץ של המאגר.');
  const table = readTable(rows);
  if (table) return { kind: 'table', rows: table };
  const st = readStatement(rows);
  if (!st.rows.length) throw importError('לא מצאתי בקובץ עסקאות', 'הקובץ נפתח, אבל אין בו טבלת עסקאות במבנה של ישראכרט. אם זה דוח של חברת אשראי אחרת, הוא עוד לא נתמך.');
  return { kind: 'statement', ...st };
}
