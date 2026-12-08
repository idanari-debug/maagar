// המאגר: תיבת קליטה לתשלומי אפל פיי.
// מקבלת מקיצור הדרך באייפון סכום ושם בית עסק, מצפינה אותם מיד במפתח הציבורי של הבעלים,
// ושומרת רק מידע מוצפן. היא לא כותבת ללוג שום פרט מהבקשה, ולא מחזירה שום מידע.
// מספר כרטיס לא מגיע לכאן אף פעם: אפל פיי לא חושף אותו לקיצורי דרך, וכל רצף של 4 ספרות ומעלה נמחק בכל מקרה.

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const te = new TextEncoder();
const H = { apikey: SRK, Authorization: 'Bearer ' + SRK, 'Content-Type': 'application/json' };
const PER_HOUR = 60, MAX_PENDING = 300;

const res = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
const b64 = (u: Uint8Array) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

function parseAmount(v: unknown): number | null {
  if (/-/.test(String(v ?? ''))) return null;
  const s = String(v ?? '').replace(/[^\d.,]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const x = Number(s);
  return isFinite(x) && x > 0 && x < 50000 ? Math.round(x * 100) / 100 : null;
}
const cleanMerchant = (v: unknown) => String(v ?? '').replace(/\d{4,}/g, ' ').replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);

async function seal(pubJwk: JsonWebKey, data: unknown): Promise<string> {
  const pub = await crypto.subtle.importKey('jwk', pubJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, eph.privateKey, 256);
  const epk = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const hk = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: epk, info: te.encode('maagar-inbox-v1') }, hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('maagar-inbox-v1') }, key, te.encode(JSON.stringify(data))));
  const out = new Uint8Array(epk.length + iv.length + ct.length);
  out.set(epk); out.set(iv, epk.length); out.set(ct, epk.length + iv.length);
  return 'b1.' + b64(out);
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') return res(405);
    const raw = await req.text();
    if (raw.length > 2000) return res(413);
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { return res(400); }
    const t = String(body.t ?? '');
    if (!/^[A-Za-z0-9_-]{43}$/.test(t)) return res(401);
    const amount = parseAmount(body.a);
    const merchant = cleanMerchant(body.m);
    if (amount == null) return res(400);

    const th = hex(await crypto.subtle.digest('SHA-256', te.encode(t)));
    const kr = await fetch(`${URL_}/rest/v1/money_inbox_keys?select=owner,pub_jwk&token_hash=eq.${th}`, { headers: H });
    const rows = kr.ok ? await kr.json() : [];
    if (!rows.length) return res(401);
    const { owner, pub_jwk } = rows[0];

    // הגבלת קצב: לא יותר מ־60 בשעה, ולא יותר מ־300 שמחכות
    const since = new Date(Date.now() - 3600e3).toISOString();
    const cnt = async (q: string) => { const r = await fetch(`${URL_}/rest/v1/money_inbox?select=id&owner=eq.${owner}${q}`, { headers: Object.assign({ Prefer: 'count=exact', Range: '0-0' }, H) }); return Number((r.headers.get('content-range') || '*/0').split('/')[1]) || 0; };
    if (await cnt(`&created_at=gt.${since}`) >= PER_HOUR || await cnt('') >= MAX_PENDING) return res(429);

    const enc = await seal(JSON.parse(pub_jwk), { a: amount, m: merchant, at: new Date().toISOString() });
    const ir = await fetch(`${URL_}/rest/v1/money_inbox`, { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, H), body: JSON.stringify({ owner, enc }) });
    return res(ir.ok ? 204 : 500);
  } catch {
    return res(500);
  }
});
