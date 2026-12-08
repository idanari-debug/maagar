// תיבת אפל פיי: זוג מפתחות שנוצר במכשיר. הפרטי נשמר רק בכספת המוצפנת; לשרת עולים הציבורי וגיבוב הקוד.
import { b64 } from './crypto.js';
const te = new TextEncoder(), td = new TextDecoder();
const ALG = { name: 'ECDH', namedCurve: 'P-256' };
const INFO = te.encode('maagar-inbox-v1');

export async function newInbox() {
  const kp = await crypto.subtle.generateKey(ALG, true, ['deriveBits']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const tok = b64.enc(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { priv, pub: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }, token: tok, hash: await sha256hex(tok) };
}
export async function sha256hex(s) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
}
export const samePub = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y && a.crv === b.crv;

export async function open(privJwk, sealed) {
  if (!String(sealed).startsWith('b1.')) throw new Error('bad');
  const u = b64.dec(sealed.slice(3));
  const epk = u.slice(0, 65), iv = u.slice(65, 77), ct = u.slice(77);
  const priv = await crypto.subtle.importKey('jwk', privJwk, ALG, false, ['deriveBits']);
  const pub = await crypto.subtle.importKey('raw', epk, ALG, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const hk = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: epk, info: INFO }, hk, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: INFO }, key, ct)));
}
