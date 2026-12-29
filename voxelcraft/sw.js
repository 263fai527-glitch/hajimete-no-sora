/* VOXELCRAFT のページだけの係（GitHub の置き場のこのフォルダだけ）。
   開く時は、まず小さい ver.json（100 字くらい）だけを聞く。同じ版なら、端末に残した物で開く（通信は、ほとんど無い）。新しい版なら、いつものように受け取る。
   電波が無い時・3 秒たっても返事が無い時も、残した物で開ける。残すのは、長さと合計が ver.json と同じだった物だけ（途中で切れた物や、古い物は残さない）。
   ワールドや設定には、さわらない。ver.json に off があれば、残した物を消して、この係もやめる */
const NAME = 'voxelcraft-page', P = self.registration.scope, MARK = P + 'kept.json', KEY = v => P + 'kept/' + encodeURIComponent(v);
const mine = u => { const q = new URL(u), a = q.origin + q.pathname; return a === P || a === P + 'index.html'; };
async function ask(ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(P + 'ver.json', { cache: 'no-store', signal: c.signal }); if (!r.ok) return null; const v = await r.json(); return v && (v.off || typeof v.v === 'string') ? v : null; } catch (e) { return null; } finally { clearTimeout(t); }
}
async function mark(c) { try { const r = await c.match(MARK); return r ? await r.json() : null; } catch (e) { return null; } }
// 長さと合計（FNV-1a）を、少しずつ読みながら数える（全部をいちどに覚えない）
async function same(r, v) {
  if (!r || !r.body) return false; const d = r.body.getReader(); let n = 0, h = 0x811c9dc5;
  for (;;) { const q = await d.read(); if (q.done) break; const b = q.value; n += b.length; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); }
  return n === v.n && (h >>> 0).toString(16).padStart(8, '0') === v.h;
}
async function open(req) {
  let c = null, m = null; try { c = await caches.open(NAME); m = await mark(c); } catch (e) {}
  if (!m) return fetch(req);
  const v = await ask(3000), kept = () => c.match(KEY(m.v));
  if (v && v.off) return fetch(req);
  if (!v || v.v === m.v) { const h = await kept(); if (h) return h; }
  try { return await fetch(P, { cache: 'no-cache' }); } catch (e) { const h = await kept(); if (h) return h; throw e; }
}
let busy = null;
async function keep() {
  const v = await ask(15000); if (!v) return 'no answer';
  if (v.off) { await caches.delete(NAME); await self.registration.unregister(); return 'off'; }
  const c = await caches.open(NAME), m = await mark(c); if (m && m.v === v.v && await c.match(KEY(v.v))) return 'same';
  const k = KEY(v.v); let ok = false;
  for (const cache of ['force-cache', 'reload']) {   // 1 回目は、いま開いた時に受け取った物（通信しない）。中身が違ったら、置き場からもう 1 回だけ
    const r = await fetch(P, { cache }); if (!r.ok || r.redirected) continue; await c.put(k, r); ok = await same(await c.match(k), v); if (ok) break;
  }
  if (!ok) { await c.delete(k); return 'different'; }
  await c.put(MARK, new Response(JSON.stringify({ v: v.v }), { headers: { 'content-type': 'application/json' } }));
  for (const q of await c.keys()) if (q.url !== k && q.url !== MARK) await c.delete(q);
  return 'kept';
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { const r = e.request; if (r.mode === 'navigate' && r.method === 'GET' && mine(r.url)) e.respondWith(open(r)); });
self.addEventListener('message', e => { if (!e.data || e.data.t !== 'keep') return; const p = busy || (busy = keep().catch(x => 'error ' + x).finally(() => { busy = null; })); e.waitUntil(p.then(s => { if (e.source) e.source.postMessage({ t: 'kept', s }); })); });
