// Maine Coon Manor: API (Cloudflare Pages Functions + D1 + R2)
// Bindings required (Pages project > Settings > Bindings):
//   D1 database binding : DB
//   R2 bucket binding   : IMAGES   (BUCKET also works)
//   Secret              : ADMIN_PASSWORD
//   Optional            : NTFY_TOPIC (phone alerts for new chats; a built-in default is used if unset)
const DEFAULT_TOPIC = 'maine-coon-manor-d51cd04f36';
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
let ready;
const ensure = db => ready ??= (async () => {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS kittens (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, coat TEXT, sex TEXT, age TEXT, price TEXT, status TEXT NOT NULL DEFAULT 'available', description TEXT, photo TEXT, photos TEXT, created INTEGER NOT NULL, updated INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, owner_name TEXT NOT NULL, kitten_name TEXT, detail TEXT, quote TEXT NOT NULL, photo TEXT, created INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY AUTOINCREMENT, vid TEXT NOT NULL, who TEXT NOT NULL, name TEXT, text TEXT NOT NULL, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE INDEX IF NOT EXISTS chat_vid ON chat (vid,id)"),
    db.prepare("CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)")
  ]);
})().catch(e => { ready = null; throw e; });

/* ---------- auth ---------- */
const enc = new TextEncoder();
async function sig(secret, msg) { const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
const safeEq = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
async function valid(req, env) { if (!env.ADMIN_PASSWORD) return false; const m = (req.headers.get('cookie') || '').match(/(?:^|; )adm=(\d+)\.([0-9a-f]+)/); if (!m || +m[1] < Date.now()) return false; return safeEq(m[2], await sig(env.ADMIN_PASSWORD, m[1])); }

/* ---------- helpers ---------- */
const vidOk = v => /^[0-9a-f-]{36}$/.test(v || '');
const t = (v, n) => String(v ?? '').trim().slice(0, n);
const MAX_PHOTOS = 30;
const keyOk = k => typeof k === 'string' && /^[\w-]+\.(jpg|png|webp)$/.test(k);
const photoSet = b => { const photos = [...new Set((Array.isArray(b.photos) ? b.photos : [b.photo]).filter(keyOk))].slice(0, MAX_PHOTOS); return { photos, photo: photos[0] || '' }; };
const withPhotos = d => { let a = []; try { a = JSON.parse(d.photos || '[]'); } catch { } if (!Array.isArray(a) || !a.length) a = d.photo ? [d.photo] : []; return { ...d, photos: a }; };
const STATUS = ['available', 'reserved', 'soon', 'sold', 'hidden'];
const cleanKitten = b => ({ name: t(b.name, 60), coat: t(b.coat, 40), sex: t(b.sex, 20), age: t(b.age, 40), price: t(b.price, 30), status: STATUS.includes(b.status) ? b.status : 'available', description: t(b.description, 800), ...photoSet(b) });
const cleanReview = b => ({ owner_name: t(b.owner_name, 60), kitten_name: t(b.kitten_name, 60), detail: t(b.detail, 80), quote: t(b.quote, 900), photo: keyOk(b.photo) ? b.photo : '' });
const PHOTO_KEYS = ['hero_photo', 'story_1', 'story_2', 'story_3', 'meet_1', 'meet_2', 'meet_3', 'about_photo'];
const SETTING_KEYS = ['phone', 'whatsapp', 'email', 'instagram', 'facebook', 'location', 'hours'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const nf = () => json({ error: 'Not found' }, 404);
const publicSettings = async db => { const o = {}; for (const r of (await db.prepare('SELECT k,v FROM settings').all()).results) o[r.k] = r.v; return o; };

export async function onRequest({ request, env, waitUntil }) {
  const u = new URL(request.url), p = u.pathname.replace(/^\/api\/?/, '').replace(/\/$/, ''), m = request.method, db = env.DB, R = env.IMAGES || env.BUCKET, q = u.searchParams;
  try {
    /* setup status: lets the admin page say exactly what is missing */
    if (p === 'status' && m === 'GET') return json({ db: !!db, images: !!R, password: !!env.ADMIN_PASSWORD, ntfy: String(env.NTFY_TOPIC || DEFAULT_TOPIC) ? true : false });

    /* login */
    if (p === 'login') {
      if (m === 'GET') return json({ ok: await valid(request, env) });
      if (m === 'DELETE') return json({ ok: true }, 200, { 'set-cookie': 'adm=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
      if (m === 'POST') {
        if (!env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD is not set in Cloudflare yet.' }, 500);
        let pw = ''; try { pw = String((await request.json()).password || ''); } catch { }
        if (!safeEq(await sig(pw, 'x'), await sig(env.ADMIN_PASSWORD, 'x'))) { await new Promise(r => setTimeout(r, 700)); return json({ error: 'Wrong password.' }, 401); }
        const e = Date.now() + 6048e5;
        return json({ ok: true }, 200, { 'set-cookie': `adm=${e}.${await sig(env.ADMIN_PASSWORD, String(e))}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800` });
      }
    }

    /* public */
    if (p === 'settings' && m === 'GET') {
      if (!db) return json({ settings: {} }); await ensure(db);
      return json({ settings: await publicSettings(db) }, 200, { 'cache-control': 'public, max-age=60' });
    }
    if (p === 'kittens' && m === 'GET') {
      if (!db) return json({ kittens: [], setup: true }); await ensure(db);
      const cols = "id,name,coat,sex,age,price,status,description,photo,photos,COALESCE(updated,created) updated";
      const id = +q.get('id');
      if (id) { const k = await db.prepare(`SELECT ${cols} FROM kittens WHERE id=? AND status!='hidden'`).bind(id).first(); return k ? json({ kitten: withPhotos(k) }, 200, { 'cache-control': 'public, max-age=20' }) : json({ error: 'This kitten is no longer listed.' }, 404); }
      const lim = Math.min(100, Math.max(1, +q.get('limit') || 100));
      const { results } = await db.prepare(`SELECT ${cols} FROM kittens WHERE status!='hidden' ORDER BY CASE status WHEN 'available' THEN 0 WHEN 'soon' THEN 1 WHEN 'reserved' THEN 2 ELSE 3 END, COALESCE(updated,created) DESC LIMIT ?`).bind(lim).all();
      return json({ kittens: results.map(withPhotos) }, 200, { 'cache-control': 'public, max-age=20' });
    }
    if (p === 'reviews' && m === 'GET') {
      if (!db) return json({ reviews: [] }); await ensure(db);
      const { results } = await db.prepare('SELECT id,owner_name,kitten_name,detail,quote,photo FROM reviews ORDER BY created DESC LIMIT 60').all();
      return json({ reviews: results }, 200, { 'cache-control': 'public, max-age=30' });
    }
    if (p.startsWith('photos/') && m === 'GET') {
      const key = p.slice(7); if (!R || !keyOk(key)) return new Response('Not found', { status: 404 });
      const o = await R.get(key); if (!o) return new Response('Not found', { status: 404 });
      return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    }
    if (p === 'chat') {
      if (m === 'GET') {
        const vid = q.get('vid');
        if (!db || !vidOk(vid)) return json({ msgs: [] }); await ensure(db);
        const { results } = await db.prepare('SELECT id,who,text,ts FROM chat WHERE vid=? AND id>? ORDER BY id LIMIT 100').bind(vid, +q.get('after') || 0).all();
        return json({ msgs: results });
      }
      if (m === 'POST') {
        if (!db) return json({ error: 'Chat is not available right now.' }, 500);
        let b; try { b = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
        const text = t(b.text, 600), name = t(b.name, 40);
        if (!vidOk(b.vid) || !text) return json({ error: 'Message is empty.' }, 400);
        await ensure(db);
        const n = await db.prepare("SELECT COUNT(*) c FROM chat WHERE vid=? AND who='v' AND ts>?").bind(b.vid, Date.now() - 36e5).first();
        if (n.c >= 30) return json({ error: 'Too many messages for now. Please try again later.' }, 429);
        const r = await db.prepare("INSERT INTO chat (vid,who,name,text,ts) VALUES (?,'v',?,?,?)").bind(b.vid, name, text, Date.now()).run();
        // phone alert through ntfy; never blocks or fails the chat
        const topic = String(env.NTFY_TOPIC || DEFAULT_TOPIC).trim();
        if (topic) {
          const job = fetch('https://ntfy.sh/' + encodeURIComponent(topic), { method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Title': 'New chat - Maine Coon Manor', 'Priority': 'high', 'Tags': 'speech_balloon', 'Click': u.origin + '/admin/' }, body: `${name || 'Visitor'}: ${text}`.slice(0, 300) }).catch(() => { });
          waitUntil ? waitUntil(job) : await job;
        }
        return json({ id: r.meta.last_row_id });
      }
    }

    /* admin (needs session; writes need the x-requested-with header) */
    if (p.startsWith('admin/')) {
      if (!await valid(request, env)) return json({ error: 'Please sign in again.' }, 401);
      if (m !== 'GET' && request.headers.get('x-requested-with') !== 'admin') return json({ error: 'Bad request' }, 400);
      if (!db && p !== 'admin/upload') return json({ error: 'The D1 database is not connected yet (binding name DB).' }, 500);
      if (db) await ensure(db);

      if (p === 'admin/kittens') {
        if (m === 'GET') return json({ kittens: (await db.prepare('SELECT * FROM kittens ORDER BY COALESCE(updated,created) DESC').all()).results.map(withPhotos) });
        if (m === 'POST') {
          const d = cleanKitten(await request.json()); if (!d.name) return json({ error: 'Please enter a name.' }, 400);
          const now = Date.now(); const r = await db.prepare('INSERT INTO kittens (name,coat,sex,age,price,status,description,photo,photos,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(d.name, d.coat, d.sex, d.age, d.price, d.status, d.description, d.photo, JSON.stringify(d.photos), now, now).run();
          return json({ ok: true, id: r.meta.last_row_id });
        }
        if (m === 'PUT') {
          const b = await request.json(), d = cleanKitten(b), id = +b.id; if (!id || !d.name) return json({ error: 'Please enter a name.' }, 400);
          const old = await db.prepare('SELECT photo,photos FROM kittens WHERE id=?').bind(id).first();
          await db.prepare('UPDATE kittens SET name=?,coat=?,sex=?,age=?,price=?,status=?,description=?,photo=?,photos=?,updated=? WHERE id=?').bind(d.name, d.coat, d.sex, d.age, d.price, d.status, d.description, d.photo, JSON.stringify(d.photos), Date.now(), id).run();
          if (old && R) for (const k of withPhotos(old).photos) if (!d.photos.includes(k)) await R.delete(k);
          return json({ ok: true });
        }
        if (m === 'DELETE') {
          const id = +q.get('id'), old = await db.prepare('SELECT photo,photos FROM kittens WHERE id=?').bind(id).first();
          await db.prepare('DELETE FROM kittens WHERE id=?').bind(id).run();
          if (old && R) for (const k of withPhotos(old).photos) await R.delete(k);
          return json({ ok: true });
        }
      }
      if (p === 'admin/reviews') {
        if (m === 'GET') return json({ reviews: (await db.prepare('SELECT * FROM reviews ORDER BY created DESC').all()).results });
        if (m === 'POST') {
          const d = cleanReview(await request.json()); if (!d.owner_name || !d.quote) return json({ error: 'Owner name and review are required.' }, 400);
          const r = await db.prepare('INSERT INTO reviews (owner_name,kitten_name,detail,quote,photo,created) VALUES (?,?,?,?,?,?)').bind(d.owner_name, d.kitten_name, d.detail, d.quote, d.photo, Date.now()).run();
          return json({ ok: true, id: r.meta.last_row_id });
        }
        if (m === 'PUT') {
          const b = await request.json(), d = cleanReview(b), id = +b.id; if (!id || !d.owner_name || !d.quote) return json({ error: 'Owner name and review are required.' }, 400);
          const old = await db.prepare('SELECT photo FROM reviews WHERE id=?').bind(id).first();
          await db.prepare('UPDATE reviews SET owner_name=?,kitten_name=?,detail=?,quote=?,photo=? WHERE id=?').bind(d.owner_name, d.kitten_name, d.detail, d.quote, d.photo, id).run();
          if (old && old.photo && old.photo !== d.photo && R) await R.delete(old.photo);
          return json({ ok: true });
        }
        if (m === 'DELETE') {
          const id = +q.get('id'), old = await db.prepare('SELECT photo FROM reviews WHERE id=?').bind(id).first();
          await db.prepare('DELETE FROM reviews WHERE id=?').bind(id).run();
          if (old && old.photo && R) await R.delete(old.photo);
          return json({ ok: true });
        }
      }
      if (p === 'admin/settings') {
        if (m === 'GET') return json({ settings: await publicSettings(db) });
        if (m === 'PUT') {
          const b = await request.json();
          for (const k of SETTING_KEYS) {
            if (!(k in b)) continue; const v = t(b[k], 120);
            if (v) await db.prepare('INSERT INTO settings (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, v).run();
            else await db.prepare('DELETE FROM settings WHERE k=?').bind(k).run();
          }
          for (const k of PHOTO_KEYS) {
            if (!(k in b)) continue;
            const cur = (await db.prepare('SELECT v FROM settings WHERE k=?').bind(k).first()) || {}, nk = keyOk(b[k]) ? b[k] : '';
            if (nk) await db.prepare('INSERT INTO settings (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, nk).run();
            else await db.prepare('DELETE FROM settings WHERE k=?').bind(k).run();
            if (cur.v && cur.v !== nk && R) await R.delete(cur.v);
          }
          return json({ ok: true });
        }
      }
      if (p === 'admin/upload' && m === 'POST') {
        if (!R) return json({ error: 'The R2 bucket is not connected yet (binding name IMAGES).' }, 500);
        const ct = (request.headers.get('content-type') || '').split(';')[0], x = EXT[ct]; if (!x) return json({ error: 'Use a JPG, PNG or WebP photo.' }, 400);
        const buf = await request.arrayBuffer(); if (!buf.byteLength || buf.byteLength > 8e6) return json({ error: 'Photo must be under 8 MB.' }, 400);
        const key = crypto.randomUUID() + '.' + x; await R.put(key, buf, { httpMetadata: { contentType: ct } });
        return json({ photo: key });
      }
      if (p === 'admin/chat') {
        if (m === 'GET') {
          const vid = q.get('vid');
          if (!vid) { const { results } = await db.prepare("SELECT vid,MAX(CASE WHEN who='v' THEN name END) name,MAX(ts) ts,SUM(CASE WHEN who='v' AND seen=0 THEN 1 ELSE 0 END) unread,(SELECT text FROM chat c2 WHERE c2.vid=chat.vid ORDER BY id DESC LIMIT 1) last FROM chat GROUP BY vid ORDER BY ts DESC LIMIT 100").all(); return json({ chats: results }); }
          if (!vidOk(vid)) return json({ msgs: [] });
          const { results } = await db.prepare('SELECT id,who,text,ts FROM chat WHERE vid=? AND id>? ORDER BY id LIMIT 200').bind(vid, +q.get('after') || 0).all();
          await db.prepare("UPDATE chat SET seen=1 WHERE vid=? AND who='v' AND seen=0").bind(vid).run();
          return json({ msgs: results });
        }
        if (m === 'POST') {
          const b = await request.json(), text = t(b.text, 1000); if (!vidOk(b.vid) || !text) return json({ error: 'Message is empty.' }, 400);
          const r = await db.prepare("INSERT INTO chat (vid,who,name,text,ts,seen) VALUES (?,'a','Lucy',?,?,1)").bind(b.vid, text, Date.now()).run();
          return json({ id: r.meta.last_row_id });
        }
        if (m === 'DELETE') { const vid = q.get('vid'); if (!vidOk(vid)) return json({ error: 'Bad request' }, 400); await db.prepare('DELETE FROM chat WHERE vid=?').bind(vid).run(); return json({ ok: true }); }
      }
    }
    return nf();
  } catch (e) { console.error('API error', e && e.stack || e); return json({ error: 'Server error. Please try again.' }, 500); }
}
