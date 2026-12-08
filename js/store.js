// מצב האפליקציה: הכספת, תנועות והגדרות מפוענחות בזיכרון בלבד, סנכרון מול השרת ותור שינויים.
import * as api from './api.js';
import * as C from './crypto.js';
import { CONFIG } from './config.js';
import * as M from './model.js';
import * as IB from './inbox.js';
import { kv, docsCache, outbox, wipeLocal } from './db.js';

let key = null;
export const S = { docs: new Map(), online: navigator.onLine, pending: 0, lastSync: null, warning: null };
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });

export const uid = () => crypto.randomUUID();
export const isUnlocked = () => !!key;

// ---------- כספת ----------
export async function vaultState() {
  let row = null;
  try { row = await api.getKeys(); if (row) await kv.set('keys', row); }
  catch (e) { if (e.status === 401) throw e; row = await kv.get('keys'); }
  return row;
}

async function checkKey(k, row) {
  const v = await C.decJSON(k, row.key_check);
  if (!v || v.check !== 'maagar') throw new Error('bad-key');
}

export async function createVault(passphrase) {
  const master = await C.newMasterKey();
  const salt = C.b64.enc(C.randomBytes(16)), rsalt = C.b64.enc(C.randomBytes(16));
  const rk = C.newRecoveryKey(), it = CONFIG.kdfIterations;
  const row = {
    kdf_salt: salt, kdf_iterations: it,
    wrapped_key_password: await C.wrap(master, await C.deriveKek(passphrase, salt, it)),
    recovery_salt: rsalt,
    wrapped_key_recovery: await C.wrap(master, await C.deriveKek(C.normRecovery(rk), rsalt, it)),
    key_check: await C.encJSON(master, { check: 'maagar' })
  };
  await api.putKeys(row);
  await kv.set('keys', row);
  key = master;
  return rk;
}

export async function masterFromPass(passphrase, row) {
  let k;
  try { k = await C.unwrap(row.wrapped_key_password, await C.deriveKek(passphrase, row.kdf_salt, row.kdf_iterations)); }
  catch (e) { throw new Error('סיסמת הכספת שגויה'); }
  await checkKey(k, row);
  return k;
}

export async function unlock(passphrase, row, remember) {
  key = await masterFromPass(passphrase, row);
  if (remember) await kv.set('mk', await C.nonExtractableCopy(key)); else await kv.del('mk');
}
export async function unlockWithKey(k, row) { await checkKey(k, row); key = k; }

export async function unlockWithRecovery(recovery, newPass, row) {
  let k;
  try { k = await C.unwrap(row.wrapped_key_recovery, await C.deriveKek(C.normRecovery(recovery), row.recovery_salt, row.kdf_iterations)); }
  catch (e) { throw new Error('מפתח השחזור שגוי'); }
  await checkKey(k, row);
  key = k;
  return changePassphrase(newPass, row);
}

export async function changePassphrase(newPass, row) {
  const salt = C.b64.enc(C.randomBytes(16));
  const next = Object.assign({}, row, { kdf_salt: salt, wrapped_key_password: await C.wrap(key, await C.deriveKek(newPass, salt, row.kdf_iterations)) });
  delete next.created_at; delete next.updated_at;
  await api.putKeys(next);
  await kv.set('keys', next);
  await kv.del('mk');
  return next;
}

export async function tryRemembered(row) {
  const k = await kv.get('mk');
  if (!k || !row) return false;
  try { await checkKey(k, row); key = k; return true; } catch (e) { await kv.del('mk'); return false; }
}
export async function lock() { key = null; S.docs.clear(); await kv.del('mk'); emit(); }
export async function signOutAll() { await lock(); await wipeLocal(); await api.signOut(); }
export const getKey = () => key;

// ---------- טעינה וסנכרון ----------
async function decode(row) {
  return { id: row.id, data: await C.decJSON(key, row.enc), updated_at: row.updated_at, deleted_at: row.deleted_at || null };
}

export async function loadLocal() {
  for (const r of await docsCache.all()) { try { S.docs.set(r.id, await decode(r)); } catch (e) {} }
  S.pending = (await outbox.all()).length;
  emit();
}

let syncing = false;
export async function sync() {
  if (syncing || !key) return;
  syncing = true;
  try {
    await flush();
    const pend = new Set((await outbox.all()).map(o => o.id));
    const rows = await api.listDocs();
    // הגנה: אם השרת פתאום מחזיר כספת ריקה בזמן שבמכשיר יש נתונים, לא מוחקים את העותק המקומי
    if (rows.length === 0 && S.docs.size > 0) { const e = new Error('השרת החזיר כספת ריקה. העותק במכשיר נשמר בלי שינוי'); e.suspicious = true; throw e; }
    const seen = new Set();
    for (const r of rows) {
      seen.add(r.id);
      if (pend.has(r.id)) continue;
      try { S.docs.set(r.id, await decode(r)); } catch (e) { console.warn('decode', r.id); }
    }
    for (const id of [...S.docs.keys()]) if (!seen.has(id) && !pend.has(id)) S.docs.delete(id);
    await docsCache.clear(); await docsCache.putMany(rows);
    S.lastSync = new Date(); S.online = true; S.warning = null;
  } catch (e) {
    if (e.status === 401) throw e;
    if (e.suspicious) S.warning = e.message;
    S.online = false;
  } finally { syncing = false; emit(); }
}

let flushP = null, again = false;
function flush() {
  if (flushP) { again = true; return flushP; }
  flushP = (async () => { do { again = false; await flushOnce(); } while (again); })().finally(() => { flushP = null; });
  return flushP;
}
async function flushOnce() {
  const ops = (await outbox.all()).sort((a, b) => a.ts - b.ts);
  // בקבוצות של 50, כדי שייבוא של חודש שלם יעלה מהר
  for (let i = 0; i < ops.length; i += 50) {
    const batch = ops.slice(i, i + 50);
    try {
      await api.upsertDocs(batch.map(o => o.row));
      for (const o of batch) await outbox.del(o.id);
    } catch (e) {
      if (e.status && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 408 && e.status !== 429) { console.error('נדחה', e); break; }
      S.online = false; break;
    }
  }
  S.pending = (await outbox.all()).length;
}

async function putDocs(list) {
  const now = new Date().toISOString();
  const rows = [];
  for (const { id, data, deleted } of list) {
    const d = Object.assign({}, data, { editedAt: now });
    const row = { id, enc: await C.encJSON(key, d), deleted_at: deleted ? now : null };
    S.docs.set(id, { id, data: d, updated_at: now, deleted_at: row.deleted_at });
    rows.push(row);
  }
  await docsCache.putMany(rows.map(r => Object.assign({ updated_at: now }, r)));
  await outbox.putMany(rows.map(r => ({ id: r.id, row: r, ts: Date.now() })));
  S.pending += rows.length;
  emit();
  flush().then(emit, emit);
}

// ---------- גישה לנתונים ----------
export function settings() {
  let best = null;
  for (const d of S.docs.values()) if (d.data.type === 'settings' && !d.deleted_at && (!best || (d.data.editedAt || '') > (best.data.editedAt || ''))) best = d;
  return best ? M.cleanSettings(best.data) : null;
}
function settingsId() {
  for (const d of S.docs.values()) if (d.data.type === 'settings' && !d.deleted_at) return d.id;
  return uid();
}
export async function saveSettings(patch) {
  const cur = settings() || M.defaultSettings();
  await putDocs([{ id: settingsId(), data: Object.assign({}, cur, patch, { type: 'settings' }) }]);
}

export const txs = () => [...S.docs.values()].filter(d => d.data.type === 'tx' && !d.deleted_at).map(d => M.cleanTx(Object.assign({ id: d.id }, d.data))).filter(Boolean);
export const tx = id => { const d = S.docs.get(id); return d && d.data.type === 'tx' && !d.deleted_at ? M.cleanTx(Object.assign({ id }, d.data)) : null; };

export async function saveTx(t) {
  const id = t.id || uid();
  const data = Object.assign({}, t, { type: 'tx' }); delete data.id;
  data.merchant = M.normMerchant(data.merchant);
  data.amount = M.r2(Number(data.amount));
  await putDocs([{ id, data }]);
  return id;
}
// ---------- תיבת אפל פיי ----------
// המפתח הפרטי נשמר כמסמך מוצפן בכספת. השרת מחזיק רק את הציבורי ואת גיבוב הקוד.
const inboxDoc = () => { for (const d of S.docs.values()) if (d.data.type === 'inboxkey' && !d.deleted_at) return d; return null; };
export const inboxOn = () => !!inboxDoc();
export async function inboxEnable() {
  const ib = await IB.newInbox();
  const d = inboxDoc();
  await putDocs([{ id: d ? d.id : uid(), data: { type: 'inboxkey', priv: ib.priv, pub: ib.pub, at: new Date().toISOString() } }]);
  await flush();
  if (S.pending) throw new Error('אין חיבור לשרת. נסה שוב כשיש קליטה');
  await api.putInboxKey({ owner: (api.currentUser() || {}).id, token_hash: ib.hash, pub_jwk: JSON.stringify(ib.pub) });
  return ib.token;
}
export async function inboxDisable() {
  const d = inboxDoc(); if (!d) return;
  // מחליפים את הקוד והמפתח בשרת בערכים אקראיים שאף אחד לא מחזיק, ואז מוחקים את המפתח הפרטי
  const dead = await IB.newInbox();
  await api.putInboxKey({ owner: (api.currentUser() || {}).id, token_hash: dead.hash, pub_jwk: JSON.stringify(dead.pub) });
  await putDocs([{ id: d.id, data: d.data, deleted: true }]);
}
// אוספים מהתיבה: פותחים, שומרים כתנועה בכספת, ורק אחרי שהיא עלתה מוחקים מהתיבה
export async function inboxPull() {
  const d = inboxDoc(); if (!d || !key) return { n: 0 };
  const srv = await api.getInboxKey();
  if (!srv || !IB.samePub(JSON.parse(srv.pub_jwk || 'null'), d.data.pub)) return { n: 0, warn: 'המפתח של תיבת אפל פיי בשרת לא תואם לזה שבכספת. התיבה הושבתה. כדאי להפעיל אותה מחדש בהגדרות.' };
  const rows = await api.listInbox();
  if (!rows || !rows.length) return { n: 0 };
  const s = settings() || M.defaultSettings();
  const add = [], done = [];
  for (const r of rows) {
    try {
      const p = await IB.open(d.data.priv, r.enc);
      const t = M.cleanTx({ date: String(p.at || r.created_at).slice(0, 10), amount: p.a, merchant: p.m || 'אפל פיי', wallet: 'isracard', source: 'applepay', kind: 'var', note: '' });
      if (!t || !(t.amount > 0)) { done.push(r.id); continue; }
      const g = M.categorize(s, t.merchant); if (g) { t.cat = g.cat; t.kind = g.kind; t.guess = g.src === 'guess'; }
      // מזהה התנועה = מזהה הפריט בתיבה, כך שאיסוף כפול לא יוצר כפילות
      if (!S.docs.has(r.id)) add.push({ id: r.id, data: Object.assign({ type: 'tx' }, t) });
      done.push(r.id);
    } catch (e) { /* פריט שלא נפתח נשאר בתיבה ונמחק לבד אחרי 30 יום */ }
  }
  if (add.length) { await putDocs(add); await flush(); }
  if (S.pending) return { n: 0 };
  await api.deleteInbox(done);
  return { n: add.length };
}

// הכנסות: מסמך נפרד לכל הכנסה, מוצפן כמו כל השאר
export const incs = () => [...S.docs.values()].filter(d => d.data.type === 'inc' && !d.deleted_at).map(d => M.cleanInc(Object.assign({ id: d.id }, d.data))).filter(Boolean);
export async function saveInc(i) {
  const id = i.id || uid();
  const data = Object.assign({}, i, { type: 'inc', amount: M.r2(Number(i.amount)), from: M.normMerchant(i.from) }); delete data.id;
  await putDocs([{ id, data }]);
  return id;
}
export async function deleteTx(id) {
  const d = S.docs.get(id); if (!d) return;
  await putDocs([{ id, data: d.data, deleted: true }]);
}
export async function restoreTx(id) {
  const d = S.docs.get(id); if (!d) return;
  await putDocs([{ id, data: d.data }]);
}

// ייבוא בבת אחת: תנועות חדשות, התאמות לרישום ידני, והגדרות אם צריך
export async function applyImport({ create = [], replace = [], settingsPatch = null }) {
  const list = [];
  for (const t of create) { const d = Object.assign({}, t, { type: 'tx' }); delete d.id; list.push({ id: uid(), data: d }); }
  for (const { id, t } of replace) { const d = Object.assign({}, t, { type: 'tx' }); delete d.id; list.push({ id, data: d }); }
  if (settingsPatch) list.push({ id: settingsId(), data: Object.assign({}, settings() || M.defaultSettings(), settingsPatch, { type: 'settings' }) });
  for (let i = 0; i < list.length; i += 100) await putDocs(list.slice(i, i + 100));
  return list.length;
}

// גיבוי מוצפן: אותו מידע מוצפן שבשרת, בקובץ אחד. נפתח רק עם מפתח הכספת.
export async function exportBackup() {
  const rows = await docsCache.all();
  const keys = await kv.get('keys');
  return JSON.stringify({ type: 'maagar-backup', v: 1, at: new Date().toISOString(), keys, rows });
}
