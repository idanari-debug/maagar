// מצב האפליקציה: הכספת, תנועות והגדרות מפוענחות בזיכרון בלבד, סנכרון מול השרת ותור שינויים.
import * as api from './api.js';
import * as C from './crypto.js';
import { CONFIG } from './config.js';
import * as M from './model.js';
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
  return best ? Object.assign(M.defaultSettings(), best.data) : null;
}
function settingsId() {
  for (const d of S.docs.values()) if (d.data.type === 'settings' && !d.deleted_at) return d.id;
  return uid();
}
export async function saveSettings(patch) {
  const cur = settings() || M.defaultSettings();
  await putDocs([{ id: settingsId(), data: Object.assign({}, cur, patch, { type: 'settings' }) }]);
}

export const txs = () => [...S.docs.values()].filter(d => d.data.type === 'tx' && !d.deleted_at).map(d => Object.assign({ id: d.id }, d.data));
export const tx = id => { const d = S.docs.get(id); return d && d.data.type === 'tx' && !d.deleted_at ? Object.assign({ id }, d.data) : null; };

export async function saveTx(t) {
  const id = t.id || uid();
  const data = Object.assign({}, t, { type: 'tx' }); delete data.id;
  data.merchant = M.normMerchant(data.merchant);
  data.amount = M.r2(Number(data.amount));
  await putDocs([{ id, data }]);
  return id;
}
// הכנסות: מסמך נפרד לכל הכנסה, מוצפן כמו כל השאר
export const incs = () => [...S.docs.values()].filter(d => d.data.type === 'inc' && !d.deleted_at).map(d => Object.assign({ id: d.id }, d.data));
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
