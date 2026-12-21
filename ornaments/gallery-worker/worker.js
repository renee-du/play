// Still Life, Glass — the gallery: everyone's windows, their names and their likes.
// One Durable Object (SQLite) holds it all, so likes count exactly and posts keep their order.
import { DurableObject } from 'cloudflare:workers';
import ADMIN_HTML from './admin-page.js';   // built from admin.html by build-admin.py

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS', 'access-control-allow-headers': 'content-type,x-admin-key,x-owner-token', 'access-control-max-age': '86400' };
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', ...CORS, ...h } });
const MAX_IMG = 450 * 1024, PAGE = 24;

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    // the admin page lives only at a secret address (the ADMIN_PATH secret); it's linked from nowhere and every other address is 'not found'
    if (req.method === 'GET' && env.ADMIN_PATH && new URL(req.url).pathname === '/' + env.ADMIN_PATH)
      return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'content-security-policy': "frame-ancestors 'none'" } });
    const stub = env.GAL.get(env.GAL.idFromName('gallery'));
    return stub.handle(req.method, req.url, req.method === 'GET' || req.method === 'DELETE' ? null : await req.text(), req.headers.get('x-admin-key') || '', req.headers.get('cf-connecting-ip') || '', env.ADMIN_KEY || '', req.headers.get('x-owner-token') || '');
  },
};

async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''); }
const cleanName = s => String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
// names stay kind (the same check the page makes): common obscenities and slurs, caught through spacing, symbols, repeated letters and number-for-letter swaps
const BAD_STEM = ['fuck', 'fuk', 'fck', 'shit', 'cunt', 'bitch', 'bastard', 'nigg', 'niga', 'fagg', 'whore', 'slut', 'fvck', 'phuck', 'porn', 'penis', 'vagina', 'dildo', 'jizz', 'retard', 'nazi', 'hitler', 'molest', 'pedophil', 'paedo', 'boob', 'tranny', 'motherf', 'asshole', 'arsehole', 'dickhead', 'bollock', 'blowjob', 'handjob', 'killyourself'];
const BAD_WORD = ['pussy', 'pussies', 'wank', 'wanker', 'wanking', 'ass', 'arse', 'dick', 'cock', 'piss', 'twat', 'fag', 'tit', 'tits', 'cum', 'kike', 'spic', 'chink', 'dyke', 'gook', 'coon', 'wop', 'sex', 'sexy', 'nude', 'nudes', 'anal', 'kys', 'rape', 'raped', 'rapist', 'raping'];
function badName(s) {
  const low = String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[0@4]/g, m => ({ '0': 'o', '@': 'a', '4': 'a' })[m]).replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/\+/g, 't');
  // a word list pattern that also catches stretched letters ("fuuuck"); a doubled letter in it must stay doubled, so "nigg" never matches "night"
  const rx = w => w.replace(/(.)\1*/g, m => m.slice(1) + m[0] + '+');
  // words, with spelled-out letters ("f u c k", "s.h.i.t") joined back up; separate words are never run together, so "wish it" is fine
  const toks = []; let run = '';
  for (const t of low.split(/[^a-z]+/).filter(Boolean)) { if (t.length === 1) run += t; else { if (run) toks.push(run); run = ''; toks.push(t); } }
  if (run) toks.push(run);
  return toks.some(t => /k{3}/.test(t) || BAD_STEM.some(w => new RegExp(rx(w)).test(t)) || BAD_WORD.some(w => new RegExp('^' + rx(w) + 's*$').test(t)));
}
const okDevice = d => typeof d === 'string' && /^[a-z0-9-]{16,64}$/i.test(d);

export class Gallery extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, w INTEGER, h INTEGER, mime TEXT, img BLOB, who TEXT);
      CREATE INDEX IF NOT EXISTS posts_new ON posts(created DESC);
      CREATE INDEX IF NOT EXISTS posts_top ON posts(likes DESC, created DESC);
      CREATE TABLE IF NOT EXISTS likes (post TEXT NOT NULL, device TEXT NOT NULL, PRIMARY KEY (post, device));
      CREATE TABLE IF NOT EXISTS hits (who TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS hits_who ON hits(who, kind, at);`);
    // each post keeps the hash of a private token that only the browser which made it holds, so its maker can take it down
    if (!this.sql.exec('PRAGMA table_info(posts)').toArray().some(c => c.name === 'owner')) this.sql.exec('ALTER TABLE posts ADD COLUMN owner TEXT');
  }
  limited(who, kind, max, ms) {
    const now = Date.now(); this.sql.exec('DELETE FROM hits WHERE at < ?', now - 3600e3);
    const n = this.sql.exec('SELECT COUNT(*) AS n FROM hits WHERE who = ? AND kind = ? AND at > ?', who, kind, now - ms).one().n;
    if (n >= max) return true; this.sql.exec('INSERT INTO hits VALUES (?, ?, ?)', who, kind, now); return false;
  }
  async handle(method, url, body, adminKey, ip, ADMIN, ownerToken = '') {
    const u = new URL(url), p = u.pathname.replace(/\/+$/, '') || '/', admin = ADMIN && adminKey === ADMIN;
    try {
      if (method === 'GET' && p === '/posts') {
        const sort = u.searchParams.get('sort') === 'top' ? 'top' : 'new', off = Math.max(0, parseInt(u.searchParams.get('offset') || '0') | 0), dev = u.searchParams.get('device') || '';
        const rows = this.sql.exec(`SELECT id, name, created, likes, w, h FROM posts ORDER BY ${sort === 'top' ? 'likes DESC, created DESC' : 'created DESC'} LIMIT ? OFFSET ?`, PAGE + 1, off).toArray();
        const more = rows.length > PAGE; rows.length = Math.min(rows.length, PAGE);
        if (okDevice(dev) && rows.length) { const mine = new Set(this.sql.exec(`SELECT post FROM likes WHERE device = ? AND post IN (${rows.map(() => '?').join(',')})`, dev, ...rows.map(r => r.id)).toArray().map(r => r.post)); for (const r of rows) r.liked = mine.has(r.id); }
        return json({ posts: rows, next: more ? off + PAGE : null }, 200, { 'cache-control': 'no-store' });
      }
      let m;
      if (method === 'GET' && (m = p.match(/^\/img\/([a-z0-9]{10,24})$/))) {
        const r = this.sql.exec('SELECT mime, img FROM posts WHERE id = ?', m[1]).toArray()[0]; if (!r) return json({ error: 'not found' }, 404);
        return new Response(r.img, { headers: { 'content-type': r.mime, 'cache-control': 'public, max-age=31536000, immutable', ...CORS } });
      }
      if (method === 'POST' && p === '/posts') {
        const who = await hash(ip + '|post'); if (this.limited(who, 'post', 6, 3600e3)) return json({ error: 'Please wait a little before sharing another.' }, 429);
        const d = JSON.parse(body || '{}'), name = cleanName(d.name); if (!name) return json({ error: 'Give it a name.' }, 400);
        if (badName(name)) return json({ error: 'Please choose a kinder name.' }, 400);
        const mt = /^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(d.image || ''); if (!mt) return json({ error: 'bad image' }, 400);
        const bin = Uint8Array.from(atob(mt[2]), c => c.charCodeAt(0)); if (bin.length > MAX_IMG || bin.length < 2000) return json({ error: 'bad image' }, 400);
        const jpg = bin[0] === 0xff && bin[1] === 0xd8, webp = String.fromCharCode(...bin.slice(8, 12)) === 'WEBP'; if (!(mt[1] === 'image/jpeg' ? jpg : webp)) return json({ error: 'bad image' }, 400);
        const w = d.w | 0, h = d.h | 0; if (w < 200 || h < 200 || w > 2000 || h > 2000) return json({ error: 'bad image' }, 400);
        const id = Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 8);
        const token = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
        this.sql.exec('INSERT INTO posts (id, name, created, likes, w, h, mime, img, who, owner) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?)', id, name, Date.now(), w, h, mt[1], bin, who, await hash(token + '|owner'));
        return json({ id, name, created: Date.now(), likes: 0, w, h, liked: false, token }, 201);
      }
      if (method === 'POST' && (m = p.match(/^\/posts\/([a-z0-9]{10,24})\/like$/))) {
        const d = JSON.parse(body || '{}'); if (!okDevice(d.device)) return json({ error: 'bad device' }, 400);
        if (this.limited(await hash(ip + '|like'), 'like', 240, 3600e3)) return json({ error: 'slow down' }, 429);
        if (!this.sql.exec('SELECT 1 FROM posts WHERE id = ?', m[1]).toArray().length) return json({ error: 'not found' }, 404);
        const had = this.sql.exec('SELECT 1 FROM likes WHERE post = ? AND device = ?', m[1], d.device).toArray().length > 0, want = d.like ?? !had;
        if (want && !had) { this.sql.exec('INSERT INTO likes VALUES (?, ?)', m[1], d.device); this.sql.exec('UPDATE posts SET likes = likes + 1 WHERE id = ?', m[1]); }
        if (!want && had) { this.sql.exec('DELETE FROM likes WHERE post = ? AND device = ?', m[1], d.device); this.sql.exec('UPDATE posts SET likes = MAX(0, likes - 1) WHERE id = ?', m[1]); }
        return json({ likes: this.sql.exec('SELECT likes FROM posts WHERE id = ?', m[1]).one().likes, liked: !!want });
      }
      if (method === 'DELETE' && (m = p.match(/^\/posts\/([a-z0-9]{10,24})$/))) {
        let ok = admin;
        if (!ok && /^[0-9a-f]{48}$/.test(ownerToken)) {
          if (this.limited(await hash(ip + '|del'), 'del', 30, 3600e3)) return json({ error: 'slow down' }, 429);
          const r = this.sql.exec('SELECT owner FROM posts WHERE id = ?', m[1]).toArray()[0]; ok = !!(r && r.owner && r.owner === await hash(ownerToken + '|owner')); }
        if (!ok) return json({ error: 'forbidden' }, 403);
        this.sql.exec('DELETE FROM posts WHERE id = ?', m[1]); this.sql.exec('DELETE FROM likes WHERE post = ?', m[1]); return json({ ok: true });
      }
      if (method === 'GET' && p === '/') return json({ ok: true });
      // the admin page checks its key before showing delete buttons; wrong keys are rate limited
      if (method === 'GET' && p === '/admin/check') { if (!admin && this.limited(await hash(ip + '|adm'), 'adm', 10, 3600e3)) return json({ error: 'slow down' }, 429); return admin ? json({ ok: true, posts: this.sql.exec('SELECT COUNT(*) AS n FROM posts').one().n }) : json({ error: 'forbidden' }, 403); }
      return json({ error: 'not found' }, 404);
    } catch (e) { return json({ error: 'server error' }, 500); }
  }
}
