// חיבור לשרת: כניסה, אימות דו־שלבי ושתי טבלאות של מידע מוצפן. בלי ספריות חיצוניות.
import { CONFIG } from './config.js';

// מפתח נפרד מהמגירה: שתי האפליקציות יושבות באותו אתר, ולכל אחת חיבור משלה
const SKEY = 'maagar.session';
let session = null;
try { session = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { session = null; }

function saveSession(s) {
  session = s;
  try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); } catch (e) {}
}

export const currentUser = () => session && session.user;
export function currentAal() {
  try { return JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal || 'aal1'; } catch (e) { return 'aal1'; }
}
export const hasSession = () => !!(session && session.refresh_token);

class ApiError extends Error {
  constructor(status, body) {
    super(friendly(status, body));
    this.status = status; this.body = body;
  }
}
function friendly(status, b) {
  const raw = (b && (b.msg || b.message || b.error_description || b.error)) || '';
  if (/invalid login|invalid_grant|Invalid login credentials/i.test(raw)) return 'המייל או הסיסמה לא נכונים';
  if (/invalid totp|Invalid TOTP|expired/i.test(raw)) return 'הקוד לא נכון או שפג תוקפו. נסה את הקוד הבא';
  if (status === 0) return 'אין חיבור לרשת';
  if (status === 429) return 'יותר מדי ניסיונות. חכה דקה ונסה שוב';
  return raw ? 'השרת החזיר שגיאה (' + status + ')' : 'שגיאה ' + status;
}

async function parse(res) {
  const t = await res.text();
  let b = null;
  try { b = t ? JSON.parse(t) : null; } catch (e) { b = t; }
  if (!res.ok) throw new ApiError(res.status, b);
  return b;
}

function fromAuth(b) {
  if (!b || !b.access_token) return null;
  return { access_token: b.access_token, refresh_token: b.refresh_token, expires_at: Date.now() + (b.expires_in || 3600) * 1000, user: { id: b.user.id, email: b.user.email } };
}

async function authPost(path, body) {
  let res;
  try { res = await fetch(CONFIG.url + '/auth/v1/' + path, { method: 'POST', headers: { apikey: CONFIG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch (e) { throw new ApiError(0, null); }
  return parse(res);
}

export async function signIn(email, password) {
  const b = await authPost('token?grant_type=password', { email, password });
  saveSession(fromAuth(b));
}

let refreshing = null;
async function refresh() {
  if (!refreshing) {
    refreshing = authPost('token?grant_type=refresh_token', { refresh_token: session.refresh_token })
      .then(b => saveSession(fromAuth(b)))
      .catch(e => { if (e.status === 400 || e.status === 401) saveSession(null); throw e; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function signOut() {
  try { if (session) await req('/auth/v1/logout', { method: 'POST' }); } catch (e) {}
  saveSession(null);
}

async function token() {
  if (!session) throw new ApiError(401, { msg: 'לא מחובר' });
  if (Date.now() > session.expires_at - 60000) await refresh();
  return session.access_token;
}

async function req(path, opts = {}) {
  const t = await token();
  const headers = Object.assign({ apikey: CONFIG.key, Authorization: 'Bearer ' + t }, opts.headers || {});
  let res;
  try { res = await fetch(CONFIG.url + path, Object.assign({}, opts, { headers })); }
  catch (e) { throw new ApiError(0, null); }
  if (res.status === 401) {
    await refresh();
    headers.Authorization = 'Bearer ' + session.access_token;
    res = await fetch(CONFIG.url + path, Object.assign({}, opts, { headers }));
  }
  return res;
}

const J = { 'Content-Type': 'application/json' };
const UPSERT = Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, J);

// ---------- הכספת ----------
export async function getKeys() {
  const b = await parse(await req('/rest/v1/money_keys?select=*'));
  return b && b[0] || null;
}
export async function putKeys(row) {
  return parse(await req('/rest/v1/money_keys', { method: 'POST', headers: UPSERT, body: JSON.stringify(row) }));
}

// ---------- רשומות מוצפנות: תנועות, הגדרות ---------
export async function listDocs() {
  return parse(await req('/rest/v1/money_docs?select=id,enc,updated_at,deleted_at&order=updated_at.desc'));
}
export async function upsertDoc(row) {
  return parse(await req('/rest/v1/money_docs', { method: 'POST', headers: UPSERT, body: JSON.stringify(row) }));
}
export async function upsertDocs(rows) {
  return parse(await req('/rest/v1/money_docs', { method: 'POST', headers: UPSERT, body: JSON.stringify(rows) }));
}

// ---------- תיבת אפל פיי ----------
export async function getInboxKey() {
  const b = await parse(await req('/rest/v1/money_inbox_keys?select=token_hash,pub_jwk,created_at'));
  return b && b[0] || null;
}
export async function putInboxKey(row) {
  return parse(await req('/rest/v1/money_inbox_keys', { method: 'POST', headers: UPSERT, body: JSON.stringify(row) }));
}
export async function listInbox() {
  return parse(await req('/rest/v1/money_inbox?select=id,enc,created_at&order=created_at.asc&limit=300'));
}
export async function deleteInbox(ids) {
  if (!ids.length) return;
  return parse(await req('/rest/v1/money_inbox?id=in.(' + ids.map(encodeURIComponent).join(',') + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }));
}
// ---------- חבילת פתיחה בקוד: שורה מוצפנת שנמחקת אחרי הטעינה ----------
export async function listSeed() { return parse(await req('/rest/v1/money_seed?select=id,enc&order=created_at.desc&limit=5')); }
export async function deleteSeed(id) { return parse(await req('/rest/v1/money_seed?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })); }
export const inboxUrl = () => CONFIG.url + '/functions/v1/maagar-inbox';

// ---------- אימות דו־שלבי (אותו חשבון כמו במגירה) ----------
export async function getUser() { return parse(await req('/auth/v1/user')); }
export async function verifiedFactors() {
  const u = await getUser();
  return (u.factors || []).filter(f => f.factor_type === 'totp' && f.status === 'verified');
}
export async function mfaVerify(factorId, code) {
  const ch = await parse(await req('/auth/v1/factors/' + factorId + '/challenge', { method: 'POST', headers: J, body: '{}' }));
  const b = await parse(await req('/auth/v1/factors/' + factorId + '/verify', { method: 'POST', headers: J, body: JSON.stringify({ challenge_id: ch.id, code }) }));
  const s = fromAuth(b); if (s) saveSession(s);
}
