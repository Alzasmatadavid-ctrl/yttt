/* Conexión: sala en vivo, datos guardados y quién eres. Cualquiera de las tres puede faltar y el juego sigue. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), use = async (n) => { try { return (await window.claude?.use?.(n)) || null; } catch { return null; } };
/** Espera como mucho `ms`; después sigue con `v`. */
export const limit = (p, ms, v = null) => Promise.race([Promise.resolve(p).catch(() => v), wait(ms).then(() => v)]);

export function createLink() {
  const has = !!window.claude?.use, L = { state: has ? 'wait' : 'off', room: null, db: null, user: null, id: null, write: has ? null : false, up: false }, subs = new Set(), tell = () => { for (const f of subs) f(L); };
  L.on = (f) => { subs.add(f); return () => subs.delete(f); };
  L.roomReady = use('room').then((r) => { L.room = r; L.state = r ? 'on' : 'off'; if (r) { L.up = r.connected(); r.onConnection((c) => { L.up = c; tell(); }, (e) => { L.state = 'off'; L.why = e?.code; L.up = false; tell(); }); r.onPeers(() => tell(), () => {}); } tell(); return r; });
  L.dbReady = Promise.all([use('db'), use('user')]).then(async ([d, u]) => { L.db = d; L.user = u; try { L.id = (await u?.id()) || null; const c = await u?.can?.('data.write'); L.write = d ? c !== false : false; } catch { L.write = !!d; } tell(); return d; });
  L.peers = () => L.room?.peers?.() || []; L.me = () => L.peers().find((p) => p.isMe && p.sameTab)?.peer || '';

  /* ---------- Guardar: una escritura cada vez por documento; si llegan varias, vale la última ---------- */
  const jobs = new Map();
  L.try = async (f) => { for (let i = 0; i < 2; i++) try { return { ok: true, v: await f() }; } catch (e) { if (e?.code === 'unavailable' && !i) { await wait(500 + Math.random() * 900); continue; } L.err = e?.code || String(e); return { ok: false, code: L.err }; } return { ok: false }; };
  L.put = (path, data) => { if (!L.db || L.write === false) return Promise.resolve(false); const j = jobs.get(path) || {}; jobs.set(path, j); j.next = data; return (j.run ||= (async () => { let ok = false; while (j.next) { const d = j.next; j.next = null; const r = await L.try(() => L.db.doc(path).set(d)); ok = r.ok; if (!ok && r.code === 'invalid_argument' && JSON.stringify(d).length < 2e5) { L.write = false; tell(); } } j.run = null; return ok; })()); };
  L.get = async (path, ms = 9000) => { if (!L.db) return null; const r = await limit(L.try(() => L.db.doc(path).get()), ms); return r?.ok ? r.v : null; };
  L.watch = (q, fn) => { try { return q.onSnapshot(fn, (e) => { L.err = e?.code; }); } catch { return () => {}; } };

  /* ---------- Una sala por mundo. Si no se puede abrir, se usa la general y se marca el mundo ---------- */
  L.chan = async (name, z) => {
    const C = { R: null, own: false, off: false, last: {} }, open = async () => {
      for (let i = 0; i < 4 && !C.off; i++) try { C.R = await L.room.join(name); C.own = true; break; } catch (e) { if (!['upstream_error', 'limit_reached'].includes(e?.code)) break; await wait(700 * 2 ** i); }
      if (C.off) { C.own && C.R?.leave?.().catch(() => {}); return; } if (!C.R) { C.R = L.room; C.own = false; }
      if (C.own) C.R.onPeers(() => {}, () => { if (C.off) return; C.R = null; setTimeout(open, 2200); }); C.set({});
    };
    C.set = (p) => { Object.assign(C.last, p); if (C.R) C.R.presence(C.own ? { ...C.last } : { ...C.last, z }).catch(() => {}); };
    C.peers = () => (C.R ? C.R.peers().filter((p) => !p.sameTab && p.kind !== 'agent' && (C.own || p.presence.z === z)) : []);
    C.leave = () => { C.off = true; if (!C.R) return; if (C.own) C.R.leave().catch(() => {}); else C.R.presence(Object.fromEntries([...Object.keys(C.last), 'z'].map((k) => [k, null]))).catch(() => {}); C.R = null; };
    await open(); return C;
  };
  return L;
}
