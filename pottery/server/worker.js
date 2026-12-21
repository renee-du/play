/* Clay public shelf: a tiny Cloudflare Worker.
   One D1 database keeps everything: the pieces, the likes, and the photos and
   3D models themselves (each well under D1's 2 MB per value), so there is no
   separate storage to set up. Files are cached at the edge once read.

   Visitors are anonymous: each browser makes a random secret and sends it as
   X-Clay-Key. The server only ever stores a SHA-256 fingerprint of it, which is
   also the public "uid" that marks whose piece is whose, so people can delete
   their own pieces (from the browser that made them) and nobody else's.
   The shelf's owner can remove anything with the ADMIN_KEY secret.

   Routes
     GET    /pieces              every piece with its like count, plus your likes
     POST   /blob                upload a photo (image/webp|png) or model (application/json)
     GET    /blob/:id            read one back
     POST   /pieces              add a piece {pid, thumb, model, sz, th, ar}
     DELETE /pieces/:pid         remove your own piece (or any, with the admin key)
     PUT    /likes               set the pieces you like {pids:[...]}
*/

const ORIGINS = ['https://renee-du.github.io', 'http://localhost:8765'];
const MAX_THUMB = 700 * 1024, MAX_MODEL = 1900 * 1024;
const MAX_PIECES_PER_PERSON = 40, MAX_UPLOADS_PER_IP_PER_DAY = 120;
const ID = /^[a-z0-9]{6,40}$/;

const enc = new TextEncoder();
async function sha(s) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  return [...h].map(b => b.toString(16).padStart(2, '0')).join('');
}
function cors(req) {
  const o = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Clay-Key,X-Clay-Admin',
    'Access-Control-Max-Age': '86400', Vary: 'Origin',
  };
}
const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req), ...extra } });
const fail = (req, status, msg) => json(req, { error: msg }, status);

async function who(req, env) {
  const key = req.headers.get('X-Clay-Key') || '';
  const admin = !!env.ADMIN_KEY && (req.headers.get('X-Clay-Admin') || '') === env.ADMIN_KEY;
  return { uid: /^[A-Za-z0-9_-]{20,100}$/.test(key) ? (await sha('clay:' + key)).slice(0, 32) : null, admin };
}
async function underIpLimit(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x', day = new Date().toISOString().slice(0, 10);
  const k = (await sha('ip:' + ip)).slice(0, 24);
  const row = await env.DB.prepare('INSERT INTO uploads (ip, day, n) VALUES (?1, ?2, 1) ON CONFLICT(ip, day) DO UPDATE SET n = n + 1 RETURNING n').bind(k, day).first();
  return (row?.n || 0) <= MAX_UPLOADS_PER_IP_PER_DAY;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '') || '/';
    const me = await who(req, env);
    try {
      // ---- read the shelf ----
      if (req.method === 'GET' && p === '/pieces') {
        const { results } = await env.DB.prepare(
          'SELECT p.pid, p.uid, p.at, p.thumb, p.model, p.sz, p.th, p.ar, (SELECT COUNT(*) FROM likes l WHERE l.pid = p.pid) AS likes FROM pieces p ORDER BY p.at DESC LIMIT 2000').all();
        let mine = [];
        if (me.uid) mine = (await env.DB.prepare('SELECT pid FROM likes WHERE uid = ?1').bind(me.uid).all()).results.map(r => r.pid);
        return json(req, { pieces: results, me: me.uid, admin: me.admin, likes: mine }, 200, { 'Cache-Control': 'no-store' });
      }
      // ---- files ----
      if (req.method === 'GET' && p.startsWith('/blob/')) {
        const id = p.slice(6); if (!ID.test(id)) return fail(req, 404, 'not found');
        // files never change once uploaded: serve from the edge cache when we can
        const cache = caches.default, ck = new Request(url.origin + '/blob/' + id);
        const hit = await cache.match(ck);
        if (hit) { const r = new Response(hit.body, hit); for (const [k, v] of Object.entries(cors(req))) r.headers.set(k, v); return r; }
        const row = await env.DB.prepare('SELECT type, data FROM blobs WHERE id = ?1').bind(id).first();
        if (!row) return fail(req, 404, 'not found');
        const res = new Response(new Uint8Array(row.data), { headers: { 'Content-Type': row.type, 'Cache-Control': 'public, max-age=31536000, immutable' } });
        await cache.put(ck, res.clone());
        for (const [k, v] of Object.entries(cors(req))) res.headers.set(k, v);
        return res;
      }
      if (req.method === 'POST' && p === '/blob') {
        if (!me.uid) return fail(req, 401, 'no key');
        const type = (req.headers.get('Content-Type') || '').split(';')[0].trim();
        const max = type === 'application/json' ? MAX_MODEL : (type === 'image/webp' || type === 'image/png') ? MAX_THUMB : 0;
        if (!max) return fail(req, 415, 'type');
        const len = +(req.headers.get('Content-Length') || 0); if (len > max) return fail(req, 413, 'too big');
        const buf = await req.arrayBuffer(); if (!buf.byteLength || buf.byteLength > max) return fail(req, 413, 'too big');
        if (!(await underIpLimit(req, env))) return fail(req, 429, 'slow down');
        // a file id starts with its uploader's uid, so a piece can only use its own files
        // tidy up this person's files from saves that never became a piece (over an hour old)
        await env.DB.prepare('DELETE FROM blobs WHERE uid = ?1 AND at < ?2 AND id NOT IN (SELECT thumb FROM pieces WHERE uid = ?1 UNION SELECT model FROM pieces WHERE uid = ?1)').bind(me.uid, Date.now() - 3600e3).run();
        const id = me.uid.slice(0, 12) + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        await env.DB.prepare('INSERT INTO blobs (id, uid, type, data, at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(id, me.uid, type, buf, Date.now()).run();
        return json(req, { id });
      }
      // ---- pieces ----
      if (req.method === 'POST' && p === '/pieces') {
        if (!me.uid) return fail(req, 401, 'no key');
        const b = await req.json().catch(() => null); if (!b) return fail(req, 400, 'bad json');
        const { pid, thumb, model } = b;
        if (!ID.test(pid || '') || !ID.test(thumb || '') || !ID.test(model || '')) return fail(req, 400, 'bad ids');
        const pre = me.uid.slice(0, 12);
        if (!thumb.startsWith(pre) || !model.startsWith(pre)) return fail(req, 403, 'not your files');
        const have = (await env.DB.prepare('SELECT COUNT(*) AS n FROM blobs WHERE id IN (?1, ?2)').bind(thumb, model).first())?.n || 0;
        if (have < 2) return fail(req, 400, 'missing files');
        const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM pieces WHERE uid = ?1').bind(me.uid).first())?.n || 0;
        if (n >= MAX_PIECES_PER_PERSON) return fail(req, 429, 'shelf full');
        const num = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
        await env.DB.prepare('INSERT INTO pieces (pid, uid, at, thumb, model, sz, th, ar) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
          .bind(pid, me.uid, Date.now(), thumb, model, num(b.sz, .5, 20, 3), num(b.th, .05, 1, .6), num(b.ar, .1, 6, 1)).run();
        return json(req, { ok: true });
      }
      if (req.method === 'DELETE' && p.startsWith('/pieces/')) {
        const pid = p.slice(8); if (!ID.test(pid)) return fail(req, 404, 'not found');
        const row = await env.DB.prepare('SELECT uid, thumb, model FROM pieces WHERE pid = ?1').bind(pid).first();
        if (!row) return fail(req, 404, 'not found');
        if (!me.admin && row.uid !== me.uid) return fail(req, 403, 'not yours');
        await env.DB.batch([env.DB.prepare('DELETE FROM pieces WHERE pid = ?1').bind(pid), env.DB.prepare('DELETE FROM likes WHERE pid = ?1').bind(pid),
          env.DB.prepare('DELETE FROM blobs WHERE id IN (?1, ?2)').bind(row.thumb, row.model)]);
        return json(req, { ok: true });
      }
      // ---- likes ----
      if (req.method === 'PUT' && p === '/likes') {
        if (!me.uid) return fail(req, 401, 'no key');
        const b = await req.json().catch(() => null);
        const pids = [...new Set((b?.pids || []).filter(x => typeof x === 'string' && ID.test(x)))].slice(0, 2000);
        const st = [env.DB.prepare('DELETE FROM likes WHERE uid = ?1').bind(me.uid)];
        for (const pid of pids) st.push(env.DB.prepare('INSERT OR IGNORE INTO likes (pid, uid) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM pieces WHERE pid = ?1)').bind(pid, me.uid));
        await env.DB.batch(st);
        return json(req, { ok: true });
      }
      return fail(req, 404, 'not found');
    } catch (e) {
      return fail(req, 500, 'server error');
    }
  },
};
