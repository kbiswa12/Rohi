/* ROHI Worship browser edition: stands in for the desktop app's local server.
   Library, media and imported Bibles are kept in this browser (IndexedDB), and
   screens/remotes opened as tabs of the same browser talk over BroadcastChannel. */
(function (G) {
  'use strict';
  G.ROHI_WEB = true;
  // storage that may be refused inside a sandboxed frame
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  for (const k of ['localStorage', 'sessionStorage']) { try { const s = G[k]; s.setItem('rohi-t', '1'); s.removeItem('rohi-t'); } catch { try { Object.defineProperty(G, k, { value: mem(), configurable: true }); } catch {} } }

  /* ---- key/value store: IndexedDB, else memory ---- */
  const M = new Map(); let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res) => { try { const r = indexedDB.open('rohi-worship', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
    return dbp;
  }
  const tx = async (mode, fn) => { const d = await db(); if (!d) return fn(null); return new Promise((res) => { try { const t = d.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q && q.result); t.onerror = () => res(undefined); } catch { res(fn(null)); } }); };
  const kv = {
    get: (k) => tx('readonly', (s) => (s ? s.get(k) : { result: M.get(k) })),
    set: (k, v) => tx('readwrite', (s) => (s ? s.put(v, k) : (M.set(k, v), null))),
    del: (k) => tx('readwrite', (s) => (s ? s.delete(k) : (M.delete(k), null))),
  };

  /* ---- media as blob URLs ---- */
  const urls = {}; let media = [];
  const loadMedia = async () => { media = (await kv.get('media-list')) || []; for (const f of media) if (!urls[f.name]) { const b = await kv.get('media:' + f.name); if (b) urls[f.name] = URL.createObjectURL(b); } };
  const mediaReady = loadMedia();
  G.ROHI_WEB_MEDIA = (name) => urls[name] || '';

  let chan = null; try { chan = new BroadcastChannel('rohi-worship'); } catch {}
  chan && chan.addEventListener('message', (e) => { if (e.data && e.data.t === 'media') loadMedia(); });

  const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  const realFetch = G.fetch.bind(G);
  G.fetch = async (input, init = {}) => {
    if (typeof input !== 'string' || !input.startsWith('/')) return realFetch(input, init);
    const u = new URL(input, 'http://x'); const p = u.pathname; const m = (init.method || 'GET').toUpperCase();
    if (p === '/api/library') {
      if (m === 'PUT') { JSON.parse(init.body); await kv.set('library', init.body); return json({ ok: true }); }
      await mediaReady; const t = await kv.get('library'); return new Response(t || 'null', { headers: { 'Content-Type': 'application/json' } });
    }
    if (p === '/api/info') return json({ port: '', pin: '', addresses: [], version: '1.0.0', web: true });
    if (p === '/api/pin') return json({ ok: true });
    if (p === '/api/media') {
      const name = (u.searchParams.get('name') || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
      if (m === 'POST') {
        if (!/\.(png|jpe?g|gif|webp|mp4|webm|m4v|mov)$/i.test(name)) return json({ error: 'Use a photo (PNG, JPG, GIF, WebP) or video (MP4, WebM).' }, 400);
        const blob = init.body instanceof Blob ? init.body : new Blob([init.body]);
        await kv.set('media:' + name, blob); media = media.filter((f) => f.name !== name).concat({ name, size: blob.size }); await kv.set('media-list', media);
        if (urls[name]) URL.revokeObjectURL(urls[name]); urls[name] = URL.createObjectURL(blob); chan && chan.postMessage({ t: 'media' }); return json({ ok: true, name });
      }
      if (m === 'DELETE') { await kv.del('media:' + name); media = media.filter((f) => f.name !== name); await kv.set('media-list', media); chan && chan.postMessage({ t: 'media' }); return json({ ok: true }); }
      await mediaReady; return json(media);
    }
    if (p === '/api/bibles') {
      const list = (await kv.get('bibles')) || [];
      if (m === 'POST') {
        const b = JSON.parse(init.body);
        if (!Array.isArray(b.books) || b.books.length !== 66) return json({ error: 'A translation needs all 66 books.' }, 400);
        if (!String(b.ab || '').trim() || !String(b.lic || '').trim()) return json({ error: 'Give a short name and the licence.' }, 400);
        const id = 'imp-' + Math.random().toString(36).slice(2, 10);
        await kv.set('bible:' + id, JSON.stringify(b.books));
        list.push({ id, ab: String(b.ab).slice(0, 12), name: String(b.name || b.ab).slice(0, 80), lic: String(b.lic).slice(0, 300), imported: true }); await kv.set('bibles', list); return json({ ok: true, id });
      }
      if (m === 'DELETE') { const id = u.searchParams.get('id'); await kv.del('bible:' + id); await kv.set('bibles', list.filter((x) => x.id !== id)); return json({ ok: true }); }
      return json(list);
    }
    if (p.startsWith('/bible/imp-')) { const t = await kv.get('bible:' + p.slice(7).replace(/\.json$/, '')); return t ? new Response(t) : new Response('', { status: 404 }); }
    if (p.startsWith('/bible/') || p.startsWith('/media/')) return realFetch(input.slice(1), init);
    return realFetch(input, init);
  };

  /* ---- live link ----
     Tabs of this browser talk over BroadcastChannel. Across devices (a phone as the remote for a laptop) the page
     uses Claude's room: everyone with this page open right now. Only the artifact's owner (and its editors) may send
     on its topics, so only they can steer the laptop from a phone; the room keeps nothing. */
  let roomP = null;
  function getRoom() {
    if (roomP) return roomP;
    roomP = (async () => {
      if (G.ROHI_SITE) return null; // the public website: no Claude room, this browser's tabs only
      for (let i = 0; i < 40 && !(G.claude && typeof G.claude.use === 'function'); i++) await new Promise((r) => setTimeout(r, 100));
      if (!(G.claude && typeof G.claude.use === 'function')) return null;
      try { return (await G.claude.use('room')) || null; } catch { return null; }
    })();
    return roomP;
  }
  // what the pages show about it: wait | on | off, and who else is here
  let roomInfo = { state: 'wait', ops: 0, remotes: 0, owner: true };
  G.ROHI_ROOM_INFO = roomInfo;
  const setInfo = (patch) => { const n = { ...roomInfo, ...patch }; if (JSON.stringify(n) === JSON.stringify(roomInfo)) return; roomInfo = n; G.ROHI_ROOM_INFO = n; try { G.dispatchEvent(new CustomEvent('rohi-room', { detail: n })); } catch {} };

  const enc = new TextEncoder(); const bytes = (v) => enc.encode(JSON.stringify(v)).length;
  // a room message holds at most 4 KiB: longer state goes in numbered pieces
  function pieces(str) {
    const out = []; let at = 0;
    while (at < str.length) {
      let lo = 1, hi = str.length - at;
      while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (bytes(str.slice(at, at + mid)) <= 3200) lo = mid; else hi = mid - 1; }
      let end = at + lo; const c = str.charCodeAt(end - 1); if (c >= 0xd800 && c <= 0xdbff && end - at > 1) end--; // never split an emoji
      out.push(str.slice(at, end)); at = end;
    }
    return out.length ? out : [''];
  }
  const slim = (s) => ({ v: s.v, slide: s.slide, next: s.next, itemTitle: s.itemTitle, nextItemTitle: s.nextItemTitle, black: s.black, clear: s.clear, logo: s.logo, theme: { langs: (s.theme || {}).langs }, lt: s.lt ? { id: s.lt.id, on: !!s.lt.on } : null, timer: s.timer, msg: s.msg });
  const errCode = (e) => (e && (e.code || e.name)) || '';

  G.ROHI_WEB_CONNECT = (role, onMsg, onStatus) => {
    const me = Math.random().toString(36).slice(2); let last = null; const peers = new Map(); let sent = '';
    let room = null, seq = 0, opPeer = '', opSeen = 0;
    // a projector window (screen:audience …) follows this browser's tabs, and Claude's room when tabs can't reach each other
    const SID = /^(?:audience|stage|stream)(?:-[2-9])?$/; // a screen of Screen Setup: audience, audience-2 …
    const SCREEN = [/^screen:(.+)$/.exec(role)?.[1] || ''].filter((x) => SID.test(x))[0] || ''; let bcAt = 0;
    const seen = []; const fresh = (cid) => { if (!cid) return true; if (seen.includes(cid)) return false; seen.push(cid); if (seen.length > 200) seen.shift(); return true; };
    const post = (m) => { try { chan && chan.postMessage(m); } catch {} };
    if (chan) chan.addEventListener('message', (e) => {
      const m = e.data || {};
      if (role === 'operator') {
        if (m.t === 'hello') { peers.set(m.id, { role: m.role, at: Date.now() }); if (m.first && last) post({ t: 'state', s: last, ts: Date.now() }); count(); }
        if (m.t === 'bye') { peers.delete(m.id); count(); }
        if (m.t === 'cmd' && fresh(m.cid)) onMsg({ t: 'cmd', c: m.c });
      } else if (m.t === 'state') { bcAt = Date.now(); onMsg(m); }
    });
    const roomRemotes = () => (room ? room.peers().filter((p) => !p.sameTab && p.presence && p.presence.role === 'remote') : []);
    const roomScreens = () => (room ? room.peers().filter((p) => !p.sameTab && p.presence && p.presence.role === 'screen' && SID.test(String(p.presence.r || ''))) : []);
    function count() {
      const now = Date.now(); for (const [k, v] of peers) if (now - v.at > 9000) peers.delete(k);
      const n = { screen: 0, remote: 0, roles: {}, sids: {} }; // which outputs (roles) and which screens (sids) have a window following
      const add = (sid) => { const r = sid.split('-')[0]; n.roles[r] = (n.roles[r] || 0) + 1; n.sids[sid] = (n.sids[sid] || 0) + 1; };
      for (const v of peers.values()) { n[v.role === 'remote' ? 'remote' : 'screen']++; const r = /^screen:(.+)$/.exec(v.role || ''); if (r && SID.test(r[1])) add(r[1]); }
      for (const p of roomRemotes()) if (!peers.has(String(p.presence.bc || ''))) n.remote++; // the same phone may be here twice
      for (const p of roomScreens()) if (!peers.has(String(p.presence.bc || ''))) { n.screen++; add(String(p.presence.r)); } // a window in both counts once
      const k = JSON.stringify(n); if (k !== sent) { sent = k; onMsg({ t: 'clients', n }); }
    }

    /* operator: send the live state to phones in the room, a few times a second at most */
    let lastL = '', lastC = '', lastS = '', thr = null, again = false, known = new Set();
    function emitBig(k, str) {
      if (!room) return; const id = me + '.' + (++seq); const ps = pieces(str); const ts = Date.now();
      ps.forEach((d, i) => room.emit('state', { k, id, i, n: ps.length, d, ts }).catch(() => {}));
    }
    function roomSend(force) {
      const phones = roomRemotes().length, screens = roomScreens().length;
      if (!room || !last || !(phones || screens)) return;
      if (thr && !force) { again = true; return; }
      if (phones) {
        const L = JSON.stringify(slim(last)), C = JSON.stringify(last.rc || null);
        if (force || L !== lastL) { lastL = L; emitBig('l', L); }
        if (force || C !== lastC) { lastC = C; emitBig('c', C); }
      }
      if (screens) { // projector windows get everything they draw (not the phone's song list), up to 60 pieces
        const { rc, ...full } = last; const S = JSON.stringify(full);
        if ((force || S !== lastS) && S.length < 180000) { lastS = S; emitBig('s', S); }
      }
      clearTimeout(thr); thr = setTimeout(() => { thr = null; if (again) { again = false; roomSend(); } }, 300);
    }

    /* remote: put the pieces back together and follow one laptop */
    const asm = {}; let liveO = null, rcO = null, lts = 0;
    function hearState(m) {
      const d = m.data; if (!d || typeof d !== 'object' || m.kind !== 'viewer' || m.sameTab) return;
      const n = +d.n, i = +d.i; if (!(n >= 1 && n <= 60 && i >= 0 && i < n && Number.isInteger(i)) || typeof d.d !== 'string') return;
      const stillThere = room.peers().some((p) => p.peer === opPeer);
      if (opPeer && m.peer !== opPeer && stillThere && Date.now() - opSeen < 15000) return; // two laptops: keep to the first
      if (m.peer !== opPeer) { opPeer = m.peer; liveO = rcO = null; for (const k in asm) delete asm[k]; }
      opSeen = Date.now();
      const key = d.k === 'c' ? 'c' : d.k === 's' ? 's' : 'l';
      if ((key === 's') !== !!SCREEN) return; // phones take the song list and live slide; projector windows the whole screen
      let a = asm[key];
      if (!a || a.id !== d.id) a = asm[key] = { id: d.id, n, parts: new Array(n), got: 0 };
      if (a.n !== n || a.parts[i] !== undefined) return;
      a.parts[i] = d.d; if (++a.got < n) return;
      delete asm[key]; let v; try { v = JSON.parse(a.parts.join('')); } catch { return; }
      if (key === 's') { if (v && typeof v === 'object' && Date.now() - bcAt > 5000) onMsg({ t: 'state', s: v, ts: +d.ts || Date.now() }); return; } // this browser's tabs come first
      if (key === 'c') rcO = v && typeof v === 'object' ? v : null; else if (v && typeof v === 'object') { liveO = v; lts = +d.ts || Date.now(); }
      if (liveO) onMsg({ t: 'state', s: { ...liveO, rc: rcO || {} }, ts: lts });
    }

    function seeRoom() {
      if (!room) return; const ps = room.peers();
      const ops = ps.filter((p) => !p.sameTab && p.presence && p.presence.role === 'operator').length;
      setInfo({ state: 'on', ops, remotes: roomRemotes().length });
      if (role === 'operator') {
        const now = new Set([...roomRemotes(), ...roomScreens()].map((p) => p.peer)); let fresh2 = false;
        for (const k of now) if (!known.has(k)) fresh2 = true; known = now;
        if (fresh2) roomSend(true); count();
      }
    }
    if (role === 'operator' || role === 'remote') setTimeout(() => { if (roomInfo.state === 'wait') setInfo({ state: 'off' }); }, 10000); // it can still come on later
    if (role === 'operator' || role === 'remote' || SCREEN) getRoom().then((r) => {
      if (!r) { setInfo({ state: 'off' }); return; }
      room = r; const dead = () => { room = null; setInfo({ state: 'off', ops: 0, remotes: 0 }); count(); };
      r.presence(role === 'operator' ? { role: 'operator' } : SCREEN ? { role: 'screen', r: SCREEN, bc: me } : { role: 'remote', bc: me }).catch(() => {});
      r.onPeers(seeRoom, dead);
      if (role === 'operator') {
        r.on('cmd', (m) => {
          const d = m.data; if (!d || typeof d !== 'object' || !d.c || typeof d.c !== 'object' || m.sameTab) return;
          const mine = r.peers().find((p) => p.sameTab); if (d.to && mine && d.to !== mine.peer) return;
          if (fresh(String(d.cid || ''))) onMsg({ t: 'cmd', c: d.c });
        }, dead);
        setInterval(() => roomSend(true), 10000); // messages can drop: say it all again now and then
      } else r.on('state', hearState, dead);
      setInfo({ state: 'on' }); seeRoom();
    });

    let iv;
    if (role === 'operator') iv = setInterval(count, 3000);
    else { post({ t: 'hello', id: me, role, first: true }); iv = setInterval(() => post({ t: 'hello', id: me, role }), 3000); addEventListener('pagehide', () => post({ t: 'bye', id: me })); }
    setTimeout(() => onStatus && onStatus('open'), 0);
    return {
      send: (m) => {
        if (m.t === 'state') { last = m.s; post({ t: 'state', s: m.s, ts: Date.now() }); roomSend(); }
        else if (m.t === 'cmd') {
          const cid = me + ':' + (++seq); post({ t: 'cmd', c: m.c, cid });
          if (room) room.emit('cmd', { c: m.c, cid, to: opPeer }).catch((err) => { if (errCode(err) === 'not_permitted') { setInfo({ owner: false }); onStatus && onStatus('denied', 'owner'); } });
        }
        return true;
      },
      close: () => { clearInterval(iv); post({ t: 'bye', id: me }); },
      get open() { return true; },
    };
  };
})(window);
