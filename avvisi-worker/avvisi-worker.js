// Spells: manda subito gli avvisi ai telefoni (messaggi al team, risposte, sfide).
// Non tiene dati: chiede al database, con il permesso di chi preme il tasto, se la cosa e' vera e recente.
const enc = new TextEncoder();
const x = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, b) => n + b.length, 0)); let i = 0; a.forEach(b => { o.set(b, i); i += b.length; }); return o; };
const DH = { name: 'ECDH', namedCurve: 'P-256' }, DS = { name: 'ECDSA', namedCurve: 'P-256' }, S = crypto.subtle;
const BUONI = /(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

async function hkdf(ikm, salt, info, n) {
  const k = await S.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
function chiave(env) {
  const [pub, d] = String(env.AVVISI_CHIAVE || '').trim().split('.');
  if (!pub || !d) return null;
  const p = un(pub);
  return { pub, p, jwk: { kty: 'EC', crv: 'P-256', x: x(p.subarray(1, 33)), y: x(p.subarray(33)), d } };
}
async function apri(k, c) { // l'indirizzo del telefono e' salvato cifrato: si apre solo con la chiave segreta
  const [e, iv, t] = c.split('.');
  const priv = await S.importKey('jwk', k.jwk, DH, false, ['deriveBits']);
  const bits = await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', un(e), DH, false, []) }, priv, 256);
  const a = await S.importKey('raw', await S.digest('SHA-256', bits), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: un(iv) }, a, un(t))));
}
async function manda(k, c, msg, env) {
  const s = await apri(k, c), u = new URL(s.endpoint);
  if (!env.PROVE && (u.protocol !== 'https:' || !BUONI.test(u.hostname))) return 0;
  const ua = un(s.keys.p256dh), auth = un(s.keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await S.generateKey(DH, true, ['deriveBits']), mp = new Uint8Array(await S.exportKey('raw', me.publicKey));
  const sec = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', ua, DH, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(sec, auth, cat(enc.encode('WebPush: info\0'), ua, mp), 32);
  const cek = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv: nonce }, await S.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(enc.encode(JSON.stringify(msg)), new Uint8Array([2]))));
  const tk = x(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + x(enc.encode(JSON.stringify({ aud: u.origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://spells-gioco.github.io/' })));
  const sig = await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('jwk', k.jwk, DS, false, ['sign']), enc.encode(tk));
  const r = await fetch(s.endpoint, { method: 'POST', body: cat(salt, new Uint8Array([0, 0, 16, 0, 65]), mp, body),
    headers: { TTL: String(msg.ttl || 86400), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${tk}.${x(sig)}, k=${k.pub}` } });
  return r.status;
}
const UID = /^[A-Za-z0-9]{10,40}$/;

export default {
  async fetch(req, env) {
    const DB = env.DB, H = { 'Access-Control-Allow-Origin': env.ORIGINE, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const out = (c, o) => new Response(JSON.stringify(o), { status: c, headers: { ...H, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
    const k = chiave(env);
    if (req.method !== 'POST') return out(200, { spells: 'avvisi', chiave: !!k });
    if (req.headers.get('Origin') !== env.ORIGINE) return out(403, { ok: false });
    if (!k) return out(503, { ok: false, perche: 'chiave' });
    try {
      const t = await req.text(); if (t.length > 6000) return out(413, { ok: false });
      const q = JSON.parse(t), { tipo, io, a, token } = q;
      if (typeof token !== 'string' || !UID.test(io || '') || (a != null && !UID.test(a))) return out(400, { ok: false });
      const leggi = async p => { const r = await fetch(`${DB}/${p}.json?auth=${encodeURIComponent(token)}`); if (!r.ok) throw 403; return r.json(); };
      const fresco = v => typeof v === 'number' && Math.abs(Date.now() - v) < 60000;
      const tutti = async (subs, msg) => { const r = await Promise.all(subs.slice(0, 5).map(c => manda(k, c, msg, env).catch(() => 0))); return out(200, { ok: r.some(n => n >= 200 && n < 300), stati: r }); };
      const pubblico = async p => (await fetch(`${DB}/avvisi${p ? '/' + p : ''}.json`)).json();
      if (tipo === 'msg') { // un giocatore ha scritto al team
        const [i, nome, v] = await Promise.all([leggi('msgi/' + io), leggi(`players/${io}/name`), pubblico('')]);
        if (!i || !fresco(i.g) || !v || !v.sub) return out(200, { ok: false });
        const n = Math.max(1, (v.tot || 0) - (v.letti || 0)), che = { mazzo: 'vuole il mazzo di carte', problema: 'segnala un problema' }[q.k] || 'ti ha scritto';
        return tutti(Object.values(v.sub), { t: 'Gestione Spells', b: `${nome} ${che}.`, n });
      }
      if (tipo === 'risposta') { // solo il gestore riesce a leggere i messaggi di un altro
        if (!a || a === io) return out(400, { ok: false });
        const [i, s] = await Promise.all([leggi('msgi/' + a), pubblico(`pg/${a}/s`)]);
        if (!i || !fresco(i.t) || !s) return out(200, { ok: false });
        return tutti([s], { t: 'Spells', b: 'Il team di Spells ti ha risposto.', n: 1, u: 'gioco' });
      }
      if (tipo === 'sfida') {
        if (!a || a === io) return out(400, { ok: false });
        const [f, nome, s] = await Promise.all([leggi(`sfide/${a}/${io}`), leggi(`players/${io}/name`), pubblico(`pg/${a}/s`)]);
        if (!f || !fresco(f.t) || !s) return out(200, { ok: false });
        return tutti([s], { t: 'Spells', b: q.cr ? `${nome} ti sfida${f.am === true ? ' in amichevole' : ''} a Spells! Hai due minuti per entrare, poi gioca il tuo mago.` : `${nome} ti sfida${f.am === true ? ' in amichevole' : ''} a Spells! Tocca per giocare.`, n: 1, u: 'gioco', sf: 1, ttl: q.cr ? 120 : 600 });
      }
      if (tipo === 'prova') {
        await leggi('msgi'); // msgi intero lo legge solo il gestore
        const v = await pubblico('sub'); return tutti(Object.values(v || {}), { t: 'Gestione Spells', b: 'Avviso di prova: funziona!', n: 1 });
      }
      return out(400, { ok: false });
    } catch (e) { return out(e === 403 ? 403 : 500, { ok: false }); }
  }
};
