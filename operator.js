/* ROHI Worship operator workspace */
(async function () {
  'use strict';
  const R = ROHI, B = R.Bible, e = R.esc;
  const $ = (id) => document.getElementById(id);
  const N = window.rohiNative || null; const MAC = !!N && N.platform === 'darwin';
  // the web edition inside another page (Claude's viewer) cannot open a second window or tab
  const FRAMED = !N && (() => { try { return window.top !== window.self; } catch { return true; } })();
  const SITE = !N && !!window.ROHI_SITE; // the public website (build-web.py --site): no Claude, no local server
  const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('rohi.' + k)); localStorage.setItem('rohi.' + k, JSON.stringify(v)); } catch { return null; } };
  // full screen, with the names older Safari uses
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const reqFs = (el) => { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f) return Promise.reject(new Error('no full screen')); try { const q = f.call(el); return q && q.then ? q : Promise.resolve(); } catch (err) { return Promise.reject(err); } };
  const exitFs = () => { try { const f = document.exitFullscreen || document.webkitExitFullscreen; const q = f && f.call(document); q && q.catch && q.catch(() => {}); } catch {} };
  const onFs = (fn) => { document.addEventListener('fullscreenchange', fn); document.addEventListener('webkitfullscreenchange', fn); };

  /* ================= web: this window is a projector screen =================
     The link opened again with #audience, #stage or #stream (Screens → Copy link) shows that output and follows
     the ROHI window in another window of the same browser. The controls never start here, so nothing is saved. */
  const SCREEN_SID = !N && R.SCREEN_ID.test(location.hash.slice(1)) ? location.hash.slice(1) : ''; // #audience, #audience-2 … (a screen of Screen Setup)
  if (SCREEN_SID) { projectorWindow(SCREEN_SID); return; }
  function projectorWindow(sid) {
    const role = sid.split('-')[0], num = +(sid.split('-')[1] || 1);
    const name = { audience: 'Audience', stage: 'Stage display', stream: 'Livestream' }[role] + (num > 1 ? ' · Screen ' + num : '');
    document.title = 'ROHI · ' + name;
    document.documentElement.style.cssText = 'height:100%;background:#000';
    document.body.className = ''; document.body.style.cssText = 'margin:0;height:100%;background:#000;overflow:hidden;display:block';
    const MACK = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const fsKey = MACK ? 'Ctrl + ⌘ + F' : 'F11';
    const card = 'position:fixed;left:50%;transform:translateX(-50%);max-width:min(640px,92vw);background:rgba(11,15,26,.92);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;font:16px/1.5 Inter,system-ui,sans-serif;text-align:center;z-index:5;transition:opacity .4s';
    const btn = 'font:600 16px Inter,system-ui,sans-serif;padding:10px 18px;border-radius:10px;border:0;background:#A78BFA;color:#140F2B;cursor:pointer;margin:6px';
    const lnk = 'font:14px Inter,system-ui,sans-serif;color:#C9BEFF;background:none;border:0;text-decoration:underline;cursor:pointer;margin:6px';
    document.body.innerHTML = `<div id="s" style="position:fixed;inset:0"></div>
      <div id="pjWait" role="status" style="${card};top:50%;transform:translate(-50%,-50%);padding:26px 28px"><b style="font-size:22px">ROHI projector window · ${name}</b>
        <p style="margin:12px 0">Waiting for the ROHI controls. Keep ROHI open in another tab or window of this same browser, and run the service there.</p>
        <p style="margin:12px 0;color:#B8BED0;font-size:14px">Then drag this tab out of the browser window, onto the projector, and click it for full screen (or press ${fsKey}).</p>
        <div id="pjWhy" role="alert" hidden style="margin:14px 0 6px;padding:12px 14px;border:1px solid rgba(255,198,107,.55);background:rgba(255,198,107,.1);border-radius:10px;color:#FFE3A8;font-size:15px;line-height:1.5;text-align:left"></div>
        <button id="pjCtl" style="${lnk}">Use this window for the controls instead</button></div>
      <div id="pjIdle" role="status" hidden style="${card};top:50%;transform:translate(-50%,-50%);padding:22px 26px"><b style="font-size:20px">Connected to the ROHI controls</b>
        <p style="margin:10px 0 0">Nothing is on screen yet: in the controls, double-click a slide or press&nbsp;→.</p></div>
      <div id="pjHint" style="${card};bottom:18px;padding:10px 16px;opacity:0;pointer-events:none"><button id="pjFull" style="${btn}">Full screen</button><span style="margin:0 8px">or press ${fsKey}. Click or move the mouse to see this again.</span><button id="pjCtl2" style="${lnk}">Use this window for the controls</button></div>`;
    const st = new R.Output($('s'), role, { window: true, sid, title: name });
    st.update({ logo: role === 'audience', bg: { type: 'gradient', id: 'midnight' }, stream: { bg: 'transparent', layout: 'lower' } });
    let live = false, shown = false, hideT = 0;
    const hint = $('pjHint');
    /* Still waiting after a few seconds: say why, from what this tab can see of Claude's room (the website has no room).
       apart: no room here, and no controls in this browser — they are in the Claude app or another browser;
       none: the room works but no controls are open anywhere; quiet: controls are open but nothing has come yet. */
    const SITE_W = !!window.ROHI_SITE, it = SITE_W ? 'window' : 'tab', t0 = Date.now();
    const FIX = `<br><b>To fix it:</b> click <b>Use this window for the controls</b> below. Then, in the controls, click <b>Screens → Open projector window</b>: the new ${it} opens in this browser and connects.`;
    const WHY = {
      apart: (SITE_W ? '<b>This window can’t reach the ROHI controls.</b> They are probably open in a different browser: ROHI windows only find each other in the same browser (Safari with Safari, Chrome with Chrome).'
        : '<b>This tab can’t reach the ROHI controls.</b> They are probably open in the Claude app or in a different browser: this tab only finds controls in this same browser (Safari with Safari, Chrome with Chrome).') + FIX,
      none: `<b>The ROHI controls aren’t open.</b> Open the ROHI link again in another tab of this browser${SITE_W ? '' : ' or in the Claude app'}, and this ${it} connects by itself. Or click <b>Use this window for the controls</b> below.`,
      quiet: `<b>The ROHI controls are open, but nothing has arrived yet.</b> Reload this ${it} (${MACK ? '⌘R' : 'Ctrl+R'}). If it still waits, reload the controls too.`,
    };
    const why = () => {
      const el = $('pjWhy'); if (live || !el) return; const t = Date.now() - t0; if (t < 6000) return;
      const ri = window.ROHI_ROOM_INFO || { state: 'wait' }; const on = ri.state === 'on';
      const cause = !on ? (ri.state === 'off' || t >= 10000 ? 'apart' : '') : (ri.ops || 0) > 0 ? (t >= 12000 ? 'quiet' : '') : 'none';
      if (!cause || el.dataset.c === cause) return;
      el.dataset.c = cause; el.innerHTML = WHY[cause]; el.hidden = false;
      const c = $('pjCtl'); if (cause === 'quiet') { c.style.cssText = lnk; c.textContent = 'Use this window for the controls instead'; } else { c.style.cssText = btn; c.textContent = 'Use this window for the controls'; }
    };
    const whyT = setInterval(() => { if (live) clearInterval(whyT); else why(); }, 1000); addEventListener('rohi-room', why);
    const showHint = () => {
      if (!live) return; const full = !!fsEl();
      $('pjFull').style.display = full ? 'none' : ''; hint.style.opacity = full ? 0 : 1; hint.style.pointerEvents = full ? 'none' : 'auto'; document.body.style.cursor = '';
      clearTimeout(hideT); hideT = setTimeout(() => { hint.style.opacity = 0; hint.style.pointerEvents = 'none'; document.body.style.cursor = 'none'; }, 4000);
    };
    const goFull = () => reqFs(document.documentElement).catch(() => { $('pjFull').textContent = 'Press ' + fsKey; });
    const toControls = () => { location.hash = ''; location.reload(); };
    $('pjCtl').onclick = $('pjCtl2').onclick = (ev) => { ev.stopPropagation(); toControls(); };
    $('pjFull').onclick = (ev) => { ev.stopPropagation(); goFull(); };
    document.addEventListener('click', () => { if (live && !fsEl()) goFull(); showHint(); });
    document.addEventListener('mousemove', showHint); onFs(showHint);
    addEventListener('hashchange', () => { if (location.hash.slice(1) !== sid) location.reload(); });
    R.connect('screen:' + sid, (m) => {
      if (m.t !== 'state') return;
      st.off = (m.ts || Date.now()) - Date.now(); st.update(m.s);
      if (!live) { live = true; $('pjWait').remove(); showHint(); }
      // until something is first shown, say that it is connected (never again after, so Clear all leaves the screen empty)
      const s = m.s || {};
      if (!shown && (s.slide || s.logo || s.black || (s.lt && s.lt.on) || (s.msg && s.msg.on) || (s.timer && s.timer.audience))) { shown = true; $('pjIdle').remove(); }
      if (!shown) $('pjIdle').hidden = false;
    });
  }

  /* ================= data & saving ================= */
  const ROHI_PIC = 'brand/rohi-screen.jpg'; // the church picture shown by the Logo button
  let lib = null; const ui0 = { added: 0, moved: 0, migrated: false, logo: false, planned: null };
  let libMtime = 0, baseJSON = 'null'; // the library version this window loaded or last saved (for the shared folder)
  try { const r = await fetch('/api/library'); libMtime = +r.headers.get('X-Lib-Mtime') || 0; lib = await r.json(); baseJSON = JSON.stringify(lib); } catch { lib = null; }
  const fresh = !lib || !Array.isArray(lib.songs);
  if (fresh) lib = R.seedLibrary();
  function ensureDefaults() {
    const d = R.seedLibrary();
    lib.songs ||= []; lib.items ||= []; lib.plans ||= []; lib.lowerThirds ||= [];
    { const t = lib.settings && lib.settings.theme; if (t && !('logoImg' in t) && (!t.logoText || t.logoText === 'ROHI Worship') && (!t.logoSub || t.logoSub === 'One Platform. Every Language. One Purpose.')) { t.logoImg = d.settings.theme.logoImg; t.logoFull = d.settings.theme.logoFull; t.logoText = ''; t.logoSub = ''; } }
    { const t = lib.settings && lib.settings.theme; if (t && !('logoFull' in t)) { if (t.logoImg === 'brand/church-logo.png') { t.logoImg = ROHI_PIC; t.logoFull = true; } else t.logoFull = false; ui0.logo = true; } }
    lib.settings = Object.assign({}, d.settings, lib.settings || {});
    for (const k of ['theme', 'stream', 'stageCfg', 'bible', 'transition']) lib.settings[k] = Object.assign({}, d.settings[k], lib.settings[k] || {});
    lib.settings.theme.langs = Object.assign({}, d.settings.theme.langs, lib.settings.theme.langs || {});
    lib.settings.roman = Object.assign({}, R.ROMAN_DEFAULT, lib.settings.roman || {});
    lib.settings.timerCfg ||= { mode: 'countdown', dur: 300, label: 'Service starts in', until: '10:00', lim: 30 };
    if ((lib.seedV || 1) < d.seedV) { // song packs (new Nepali songs and Scripture songs) are added once to existing libraries
      const from = lib.seedV || 1; const have = new Set(lib.songs.map((x) => x.id)); const add = d.songs.filter((x) => x.pack > from && !have.has(x.id));
      lib.songs.push(...add); lib.seedV = d.seedV; if (add.length) ui0.added = add.length;
      if (from < 6) ui0.toPlan = d.songs.filter((x) => x.church).map((x) => x.id);
      if (from < 7) ui0.toDate = add.filter((x) => x.forDate); // songs from a church song sheet, for the Playlist of their Sunday
    }
    if (!lib.plans.length) lib.plans.push({ id: R.uid(), name: 'Sunday Worship', date: R.nextSunday(), items: [] });
    if (!lib.plans.some((p) => p.id === lib.planId)) lib.planId = lib.plans[0].id;
    if (ui0.toPlan) { // once: the songs the church sent go into the open Playlist (before a closing Doxology)
      const p = lib.plans.find((x) => x.id === lib.planId); const ids = ui0.toPlan.filter((id) => lib.songs.some((s) => s.id === id) && !p.items.includes(id));
      if (ids.length) { p.items.splice(p.items.at(-1) === 'h06' ? p.items.length - 1 : p.items.length, 0, ...ids); ui0.planned = ids.map((id) => lib.songs.find((s) => s.id === id).tRo); }
      delete ui0.toPlan;
    }
    if (ui0.toDate) { // once: the songs on a church song sheet go into the Playlist for that Sunday, found by its date or its name (made if there is none)
      const key = (s) => String((s && s.tRo) || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const date of new Set(ui0.toDate.map((x) => x.forDate))) {
        const [, m, dd] = date.split('-').map(Number), mon = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][m - 1];
        const named = new RegExp(`(^|\\D)0?${m}\\s*[/.-]\\s*0?${dd}(\\D|$)|(^|\\D)0?${dd}\\s*[/.-]\\s*0?${m}(\\D|$)|(^|\\D)${dd}(st|nd|rd|th)?\\s*${mon}|${mon}[a-z]*\\.?\\s*${dd}(\\D|$)`, 'i');
        let p = lib.plans.find((x) => x.id === lib.planId && x.date === date) || lib.plans.find((x) => x.date === date) || lib.plans.find((x) => named.test(x.name || '')), made = false;
        if (!p) { p = { id: R.uid(), name: 'Sunday Worship', date, items: [] }; lib.plans.push(p); made = true; }
        const inPlan = new Set(p.items.map((id) => key(lib.songs.find((s) => s.id === id))).filter(Boolean)); // a song already in it under the same title is not added twice
        const ids = ui0.toDate.filter((x) => x.forDate === date && !p.items.includes(x.id) && !inPlan.has(key(x))).map((x) => x.id);
        if (!ids.length) { if (made) lib.plans.pop(); continue; }
        p.items.splice(p.items.at(-1) === 'h06' ? p.items.length - 1 : p.items.length, 0, ...ids);
        if (R.ymd(new Date()) <= date) lib.planId = p.id; // opened, unless that Sunday has passed
        ui0.sheet = { n: ids.length, date: p.date, name: p.name, made };
      }
      delete ui0.toDate;
    }
    if (!lib.settings.songsOnly) { // once: Playlists hold songs only; Bible verses, announcements and pictures stay in the Library
      const songIds = new Set(lib.songs.map((x) => x.id)); let moved = 0;
      for (const p of lib.plans) { const n = p.items.length; p.items = p.items.filter((id) => songIds.has(id)); moved += n - p.items.length; }
      lib.settings.songsOnly = 1; ui0.moved = moved; ui0.migrated = true;
    }
  }
  ensureDefaults();
  const S = () => lib.settings;
  let saveT = null, saving = false, pendingSave = false, edits = 0, unsaved = false;
  const saveEl = $('save');
  function dirty() { edits++; unsaved = true; clearTimeout(saveT); saveEl.textContent = 'Unsaved changes'; saveEl.classList.remove('err'); saveT = setTimeout(saveNow, 600); }
  async function saveNow() {
    clearTimeout(saveT);
    if (saving) { pendingSave = true; return; }
    saving = true; saveEl.textContent = 'Saving…'; const n = edits;
    try {
      const body = JSON.stringify(lib);
      const r = await fetch('/api/library', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Base-Mtime': String(libMtime) }, body });
      if (r.status === 409) { saving = false; await mergeFromDisk(); return; }
      const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
      if (j.mtime) libMtime = j.mtime; baseJSON = body; if (edits === n) unsaved = false;
      saveEl.textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (err) { saveEl.textContent = 'Not saved, retrying'; saveEl.classList.add('err'); saveT = setTimeout(saveNow, 3000); }
    saving = false; if (pendingSave) { pendingSave = false; saveNow(); }
  }
  // closing: the desktop app calls this and waits (main.js); a browser tab gets a last small save (keepalive allows 64 KB)
  window.__rohiFlush = async () => { for (let i = 0; i < 40 && (unsaved || saving); i++) { if (!saving) await saveNow(); else await new Promise((r) => setTimeout(r, 100)); } return !unsaved; };
  addEventListener('beforeunload', () => { if (!unsaved) return; const body = JSON.stringify(lib); if (body.length < 60000) fetch('/api/library', { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Base-Mtime': String(libMtime) }, body }).catch(() => {}); });
  /* Shared folder: when the other computer saved, combine its changes with this one's.
     Per song / item / plan / lower third: what this computer changed since loading wins; everything else comes from the other computer. */
  const J = (x) => JSON.stringify(x);
  function merge3(b, m, t) {
    const B = new Map((b || []).map((x) => [x.id, x])), M = new Map((m || []).map((x) => [x.id, x])), T = new Map((t || []).map((x) => [x.id, x])); const out = [];
    for (const x of t || []) { if (!M.has(x.id)) { if (!B.has(x.id)) out.push(x); continue; } const mine = M.get(x.id); out.push(B.has(x.id) && J(mine) === J(B.get(x.id)) ? x : mine); }
    for (const x of m || []) if (!T.has(x.id) && (!B.has(x.id) || J(x) !== J(B.get(x.id)))) out.push(x);
    return out;
  }
  let onMerged = null;
  async function mergeFromDisk(quiet) {
    let r, theirs; try { r = await fetch('/api/library'); theirs = await r.json(); } catch { return; }
    if (!theirs || !Array.isArray(theirs.songs)) return;
    const base = JSON.parse(baseJSON || 'null') || { songs: [], items: [], plans: [], lowerThirds: [] }; const mine = lib;
    const changed = J(mine) !== J(base);
    const out = changed ? { ...theirs } : theirs;
    if (changed) {
      for (const k of ['songs', 'items', 'plans', 'lowerThirds']) out[k] = merge3(base[k], mine[k], theirs[k]);
      for (const k of Object.keys(mine)) if (!['songs', 'items', 'plans', 'lowerThirds'].includes(k) && J(mine[k]) !== J(base[k])) out[k] = mine[k];
    }
    libMtime = +r.headers.get('X-Lib-Mtime') || libMtime; baseJSON = J(theirs); lib = out; ensureDefaults();
    if (onMerged) await onMerged(quiet);
    if (changed) saveNow(); else saveEl.textContent = 'Up to date with the shared folder';
  }
  if (fresh) saveNow(); else saveEl.textContent = 'All changes saved';

  /* ================= helpers ================= */
  const item = (id) => lib.songs.find((x) => x.id === id) || lib.items.find((x) => x.id === id);
  const kind = (it) => (it && it.kind) || 'song';
  const KIND = { song: 'Song', bible: 'Scripture', text: 'Announcement', media: 'Media' };
  const titleOf = (it) => !it ? '' : it.kind ? (it.title || KIND[it.kind]) : (it.tRo || it.tNp || it.tEn || 'Untitled');
  const slides = (it) => R.slidesFor(it, S().per);
  const plan = () => lib.plans.find((p) => p.id === lib.planId) || lib.plans[0];
  const inPlan = (id) => !!plan()?.items.includes(id);
  const ONLY_SONGS = 'Only songs go in the Playlist. It is saved in your Library.';
  function addToPlan(id, at) { const p = plan(); if (kind(item(id)) !== 'song' || !item(id) || p.items.includes(id)) return false; if (at == null || at < 0 || at > p.items.length) p.items.push(id); else p.items.splice(at, 0, id); return true; }
  function removeItemEverywhere(id) { lib.plans.forEach((p) => (p.items = p.items.filter((x) => x !== id))); }
  const fmtDate = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch { return d; } };

  let toastT, undoFn;
  function toast(msg, undo, ms) { $('toastT').textContent = msg; undoFn = undo || null; $('toastU').style.display = undo ? '' : 'none'; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms || (undo ? 7000 : 3500)); }
  $('toastU').onclick = () => { if (undoFn) { undoFn(); undoFn = null; dirty(); renderAll(); } $('toast').classList.remove('on'); };
  function dialog(html, mount) { $('dlgBody').innerHTML = html; $('dlg').classList.add('on'); mount && mount($('dlgBody')); const f = $('dlgBody').querySelector('input,textarea,select,button'); f && f.focus(); }
  const closeDlg = () => $('dlg').classList.remove('on');
  $('dlg').addEventListener('mousedown', (ev) => { if (ev.target === $('dlg')) closeDlg(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && $('dlg').classList.contains('on')) closeDlg(); }); // also after a button inside was replaced

  /* ================= live engine ================= */
  const ui = {
    lt: LS('ltab') || 'plan', rt: LS('rtab') || 'look', sel: null, live: null, edit: false,
    black: false, clear: false, clearBg: false, logo: false, lt3: { on: false }, msg: { on: false, text: '' },
    timer: null, libCat: '', libQ: '', bSel: new Set(), bHit: 0, bLast: 0, clients: { screen: 0, remote: 0 }, screens: {}, displays: [], ident: false, tp: null,
  };
  ui.sel = plan().items[0] || lib.songs[0]?.id;
  /* ================= Screen Setup =================
     Each output (Audience, Stage display, Livestream) has one or more screens, switched on and off together. A screen has
     its own display and full screen or window (desktop app) or projector window (web), screen colour, colour adjustment,
     corner pin, key and video delay. Screen windows read their settings from the live state (outs), so changes show at once. */
  const OUT_ROLES = [['audience', 'Audience'], ['stage', 'Stage display'], ['stream', 'Livestream']];
  const ROLE_NAME = Object.fromEntries(OUT_ROLES);
  const newScreen = (r, n) => ({ id: n === 1 ? r : r + '-' + n, name: 'Screen ' + n, disp: null, target: 'full', web: 'tab', colorOn: false, color: '#1f6feb', adj: { b: 100, c: 100, s: 100 }, pin: null, key: 'off', delay: 0 });
  function outputs() {
    const st = S(); if (!st.outputs || typeof st.outputs !== 'object') st.outputs = {};
    for (const [r] of OUT_ROLES) {
      let g = st.outputs[r];
      if (!g || typeof g !== 'object' || !Array.isArray(g.list)) { g = st.outputs[r] = { on: !N, list: [] }; const d = (st.screenDisp || {})[r]; g.list.push(newScreen(r, 1)); if (N && d != null) g.list[0].disp = d; }
      g.list = g.list.filter((x, i, a) => x && typeof x === 'object' && R.SCREEN_ID.test(x.id) && x.id.split('-')[0] === r && a.findIndex((y) => y && y.id === x.id) === i);
      if (!g.list.some((x) => x.id === r)) g.list.unshift(newScreen(r, 1)); // Screen 1 always there: the Screens tab buttons and #audience links use it
      g.list.sort((a, b) => (+(a.id.split('-')[1] || 1)) - (+(b.id.split('-')[1] || 1)));
    }
    return st.outputs;
  }
  const scrById = (sid) => { const g = outputs()[String(sid).split('-')[0]]; return g ? g.list.find((x) => x.id === sid) || null : null; };
  const clampN = (v, lo, hi, d) => (v !== '' && v != null && Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d);
  function outsState() {
    const out = {}; const o = outputs();
    for (const [r, t] of OUT_ROLES) for (const x of o[r].list) {
      const a = x.adj || {};
      out[x.id] = { name: String(x.name || '').slice(0, 40), title: t, off: !N && !o[r].on, color: x.colorOn && /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '',
        adj: { b: clampN(a.b, 20, 200, 100), c: clampN(a.c, 20, 200, 100), s: clampN(a.s, 0, 200, 100) }, pin: R.cleanPin(x.pin), key: R.KEYS[x.key] ? x.key : 'off', delay: Math.round(clampN(x.delay, 0, 60, 0)) };
    }
    return out;
  }
  const ss = { open: false, sel: 'audience', tab: 'out', pv: null, tpOpen: false };
  { const c = S().timerCfg; ui.timer = { mode: c.mode, dur: c.dur, label: c.label, target: c.until, limit: c.lim * 60, running: false, remain: c.dur * 1000, elapsed: 0, audience: false }; }

  function packSlide(sl) { if (!sl) return null; const { key, ai, locked, ...rest } = sl; return rest; }
  function nextPos(from) {
    if (!from) { const it = item(ui.sel); return it && slides(it).length ? { id: it.id, i: 0 } : null; }
    const it = item(from.id); const ss = it ? slides(it) : [];
    if (from.i + 1 < ss.length) return { id: from.id, i: from.i + 1 };
    const p = plan().items; let k = p.indexOf(from.id);
    if (k < 0) return null;
    for (let n = k + 1; n < p.length; n++) { const x = item(p[n]); if (x && slides(x).length) return { id: x.id, i: 0 }; }
    return null;
  }
  function slideAt(pos) { if (!pos) return null; const it = item(pos.id); return it ? slides(it)[pos.i] || null : null; }
  function remoteCatalog() {
    const p = plan(); const cur = item(ui.sel); const L = S().theme.langs;
    return {
      plan: { name: p.name + ' · ' + fmtDate(p.date), items: p.items.map(item).filter(Boolean).map((x) => ({ id: x.id, title: titleOf(x), kind: kind(x) })) },
      cur: cur ? { id: cur.id, title: titleOf(cur), slides: slides(cur).map((s) => [s.label, R.slideText(s, L).slice(0, 80)]) } : null,
      live: ui.live, lts: lib.lowerThirds.map((x) => ({ id: x.id, title: x.title, sub: x.sub })),
    };
  }
  function liveState() {
    const st = S(); const lit = ui.live && item(ui.live.id); const sl = lit ? slides(lit)[ui.live.i] : null;
    const np = nextPos(ui.live); const nsl = ui.live ? slideAt(np) : null;
    const nxtItem = (() => { if (!lit) return ''; const p = plan().items; const k = p.indexOf(lit.id); const n = k >= 0 ? item(p[k + 1]) : null; return n ? titleOf(n) : ''; })();
    return {
      v: 1, slide: packSlide(sl), next: np && np.id === ui.live?.id ? packSlide(nsl) : null, itemTitle: lit ? titleOf(lit) : '', nextItemTitle: np && np.id !== ui.live?.id ? titleOf(item(np.id)) : nxtItem,
      black: ui.black, clear: ui.clear, clearBg: ui.clearBg, logo: ui.logo, bg: st.bg, theme: st.theme, transition: st.transition,
      lt: { ...ui.lt3, style: st.ltStyle, aud: st.ltAud, stream: st.ltStream }, timer: ui.timer, msg: ui.msg, stream: st.stream, stageCfg: st.stageCfg, rc: remoteCatalog(),
      outs: outsState(), ident: !!ui.ident, tp: ui.tp || null, // Screen Setup: each screen's settings, Identify Screens, test pattern
    };
  }
  const conn = R.connect('operator', onServer, (s) => { if (s !== 'open') ui.clients = { screen: 0, remote: 0 }; renderPills(); });
  let pushQ = false;
  function pushLive() {
    if (pushQ) return; pushQ = true;
    requestAnimationFrame(() => {
      pushQ = false; const s = liveState(); conn.send({ t: 'state', s });
      lvStage.update(s);
      const np = nextPos(ui.live);
      pvStage.update({ ...s, slide: packSlide(slideAt(np)), black: false, clear: false, logo: false, timer: { ...s.timer, audience: false }, transition: { type: 'cut' } });
      $('pvLbl').textContent = np ? titleOf(item(np.id)) + ' · ' + (slideAt(np)?.label || '') : 'End of service';
      $('lvLbl').textContent = ui.live ? titleOf(item(ui.live.id)) + ' · ' + (s.slide?.label || '') : 'Nothing live';
      stPrev && stPrev.update(s); streamPrev && streamPrev.update(s); present && present.st.update(s); ss.pv && ss.pv.update(s);
      markLive(); renderClears();
    });
  }
  let autoT;
  function scheduleAuto() {
    clearTimeout(autoT); const sl = ui.live && slideAt(ui.live);
    if (sl && sl.kind === 'text' && sl.auto > 0) autoT = setTimeout(() => { const it = item(ui.live?.id); if (!it) return; const n = slides(it).length; if (ui.live.i + 1 < n) goLive(it.id, ui.live.i + 1); else if (it.loop) goLive(it.id, 0); }, sl.auto * 1000);
  }
  function goLive(id, i) {
    const it = item(id); if (!it) return; const ss = slides(it); if (!ss[i]) return;
    if ((!ui.live || ui.live.id !== id) && !it.kind) { it.times = (it.times || 0) + 1; it.last = Date.now(); dirty(); }
    ui.live = { id, i }; ui.clear = false; ui.logo = false;
    if (ui.sel !== id) { ui.sel = id; renderCenter(); renderPlan(); renderLib(); }
    scheduleAuto(); pushLive();
    const th = $('grid').querySelector(`.th[data-i="${i}"]`); th && th.scrollIntoView({ block: 'nearest' });
  }
  function step(d) {
    if (!ui.live) { const it = item(ui.sel); if (it && slides(it).length) goLive(it.id, d > 0 ? 0 : slides(it).length - 1); return; }
    const it = item(ui.live.id); const ss = it ? slides(it) : []; const ni = ui.live.i + d;
    if (ni >= 0 && ni < ss.length) return goLive(it.id, ni);
    const p = plan().items; const k = p.indexOf(ui.live.id); if (k < 0) return;
    for (let n = k + d; n >= 0 && n < p.length; n += d) { const x = item(p[n]); const xs = x ? slides(x) : []; if (xs.length) return goLive(x.id, d > 0 ? 0 : xs.length - 1); }
    toast(d > 0 ? 'End of the Playlist' : 'Start of the Playlist');
  }
  const act = {
    next: () => step(1), prev: () => step(-1),
    black: (v) => { ui.black = v == null ? !ui.black : !!v; pushLive(); },
    clearText: (v) => { ui.clear = v == null ? !ui.clear : !!v; pushLive(); },
    clearBg: () => { ui.clearBg = !ui.clearBg; pushLive(); },
    clearLt: () => { ui.lt3 = { on: false }; clearTimeout(ltT); pushLive(); renderLt(); },
    logo: (v) => { ui.logo = v == null ? !ui.logo : !!v; pushLive(); },
    clearAll: () => { ui.live = null; ui.clear = false; ui.black = false; ui.logo = false; ui.clearBg = false; ui.lt3 = { on: false }; ui.timer.audience = false; clearTimeout(autoT); $('tAud').checked = false; pushLive(); renderLt(); markLive(); },
  };
  function renderClears() {
    $('cBlack').classList.toggle('on', ui.black); $('cText').classList.toggle('on', ui.clear); $('cBg').classList.toggle('on', ui.clearBg);
    $('cLogo').classList.toggle('on', ui.logo); $('cLt').classList.toggle('on', !!ui.lt3.on); $('logoTest').textContent = ui.logo ? 'Hide logo' : 'Show logo';
  }
  $('cAll').onclick = act.clearAll; $('cText').onclick = () => act.clearText(); $('cBg').onclick = act.clearBg; $('cLt').onclick = act.clearLt; $('cLogo').onclick = () => act.logo(); $('cBlack').onclick = () => act.black();
  $('logoTest').onclick = () => act.logo();
  $('next').onclick = () => step(1); $('prev').onclick = () => step(-1);

  /* monitors */
  const pvEl = $('pv'), lvEl = $('lv');
  const pvStage = new R.Stage(pvEl, 'audience', { thumb: true, fps: 20 });
  const lvStage = new R.Stage(lvEl, 'audience', { thumb: true, fps: 30 });
  let stPrev = null, streamPrev = null;

  /* ================= server messages (remote commands) ================= */
  function onServer(m) {
    if (m.t === 'clients') { const was = JSON.stringify(ui.clients.roles || {}), wasS = JSON.stringify(ui.clients.sids || {}); ui.clients = m.n; renderPills(); if (ui.rt === 'remote') $('rCount').textContent = remoteCountText(); if (ui.rt === 'screens' && JSON.stringify(m.n.roles || {}) !== was) renderScreens(); if (JSON.stringify(m.n.sids || {}) !== wasS) ssRefresh(); cpStatus(); return; }
    if (m.t === 'reload') { mergeFromDisk(); return; }
    if (m.t === 'pinGuess') { toast('Someone on the Wi-Fi is guessing the phone remote PIN. New phone logins are paused for 5 minutes; phones already connected keep working. If this keeps happening, change the PIN under Phone Remote.', null, 20000); return; }
    if (m.t !== 'cmd') return; const c = m.c || {};
    switch (c.a) {
      case 'step': if (c.d === 1 || c.d === -1) step(c.d); break;
      case 'black': act.black(!!c.v); break;
      case 'clear': act.clearText(!!c.v); break;
      case 'logo': act.logo(!!c.v); break;
      case 'clearAll': act.clearAll(); break;
      case 'go': if (typeof c.id === 'string' && Number.isInteger(c.i) && item(c.id)) goLive(c.id, Math.max(0, Math.min(c.i, slides(item(c.id)).length - 1))); break;
      case 'select': if (typeof c.id === 'string' && item(c.id)) { ui.sel = c.id; renderCenter(); renderPlan(); pushLive(); } break;
      case 'lt': { const x = lib.lowerThirds.find((l) => l.id === c.id); if (x) showLt(x); else act.clearLt(); break; }
      case 'timer': if (['start', 'pause', 'reset'].includes(c.op)) timerOp(c.op); break;
      case 'msg': ui.msg = { on: !!c.on && !!String(c.text || ui.msg.text).trim(), text: String(c.text ?? ui.msg.text).slice(0, 200) }; $('msgT').value = ui.msg.text; pushLive(); break;
    }
  }

  /* ================= top bar ================= */
  function renderPills() {
    const sc = ui.screens || {};
    const wr = ui.clients.roles || {}; $('pAud').classList.toggle('on', !!sc.audience?.open || !!wr.audience); $('pStage').classList.toggle('on', !!sc.stage?.open || !!wr.stage); $('pStream').classList.toggle('on', !!sc.stream?.open || !!wr.stream);
    $('pRemote').classList.toggle('on', ui.clients.remote > 0); $('pRemoteT').textContent = ui.clients.remote ? 'Remote ' + ui.clients.remote : 'Remote';
  }
  for (const id of ['pAud', 'pStage', 'pStream']) $(id).onclick = () => setRTab('screens');
  $('pRemote').onclick = () => connectPhone();

  /* ================= tabs ================= */
  // phone: one panel at a time (Songs · Slides · Live), chosen in the bar at the bottom
  const phone = () => matchMedia('(max-width:900px)').matches;
  function setView(v) { ui.view = v; LS('view', v); document.body.dataset.view = v; for (const b of $('mnav').querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === v); }
  $('mnav').onclick = (ev) => { const b = ev.target.closest('[data-view]'); if (b) setView(b.dataset.view); };
  $('mPrev').onclick = () => step(-1); $('mNext').onclick = () => step(1);
  function setLTab(t) {
    if (t === 'svc') t = LS('svc') === 'lib' ? 'lib' : 'plan'; // Service opens the one used last
    const svc = t === 'lib' || t === 'plan'; ui.lt = t; LS('ltab', t); if (svc) LS('svc', t);
    for (const b of $('ltabs').children) b.classList.toggle('on', b.dataset.t === t || (svc && b.dataset.t === 'svc'));
    $('stabs').classList.toggle('hide', !svc); for (const b of $('stabs').children) b.classList.toggle('on', b.dataset.t === t);
    for (const p of ['plan', 'lib', 'bible', 'media', 'roman']) $('t-' + p).classList.toggle('hide', p !== t); renderLeft();
  }
  function setRTab(t) { ui.rt = t; LS('rtab', t); for (const b of $('rtabs').children) b.classList.toggle('on', b.dataset.t === t); for (const p of ['look', 'timer', 'lt', 'msg', 'screens', 'remote']) $('r-' + p).classList.toggle('hide', p !== t); renderRight(); }
  $('ltabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) setLTab(b.dataset.t); };
  $('stabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) setLTab(b.dataset.t); };
  // add a song to the Playlist, saying what happened
  function addSong(id, at) {
    const it = item(id); if (!it) return false;
    if (kind(it) !== 'song') { toast(ONLY_SONGS); return false; }
    if (inPlan(id)) { toast('Already in the Playlist'); return false; }
    addToPlan(id, at); dirty(); renderPlan(); renderLib(); renderCenter(); pushLive(); toast('Added ' + titleOf(it) + ' to the Playlist'); return true;
  }
  { // a song dragged from the Library onto the Playlist button
    const pb = $('stabs').querySelector('[data-t=plan]'); const ok = (ev) => [...ev.dataTransfer.types].includes('text/rohi-item');
    pb.addEventListener('dragover', (ev) => { if (!ok(ev)) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; pb.classList.add('dragover'); });
    pb.addEventListener('dragleave', () => pb.classList.remove('dragover'));
    pb.addEventListener('drop', (ev) => { if (!ok(ev)) return; ev.preventDefault(); pb.classList.remove('dragover'); addSong(ev.dataTransfer.getData('text/rohi-item')); });
  }
  $('rtabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) setRTab(b.dataset.t); };
  function renderLeft() { if (ui.lt === 'plan') renderPlan(); else if (ui.lt === 'lib') renderLib(); else if (ui.lt === 'bible') renderBible(); else if (ui.lt === 'roman') renderRoman(); else renderMedia(); }
  function renderRight() { ({ look: renderLook, timer: renderTimer, lt: renderLt, msg: renderMsg, screens: renderScreens, remote: renderRemote })[ui.rt](); }

  /* ================= service plan ================= */
  function renderPlan() {
    const p = plan();
    $('planSel').innerHTML = [...lib.plans].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((x) => `<option value="${e(x.id)}">${e(fmtDate(x.date))} · ${e(x.name)}</option>`).join('');
    $('planSel').value = p.id;
    if (document.activeElement !== $('planName')) $('planName').value = p.name;
    if (document.activeElement !== $('planDate')) $('planDate').value = p.date;
    p.items = p.items.filter((id) => item(id));
    const n = p.items.reduce((a, id) => a + slides(item(id)).length, 0);
    $('planInfo').textContent = p.items.length ? `${p.items.length} song${p.items.length === 1 ? '' : 's'} · ${n} slides · drag ⋮⋮ to reorder · double-click to go live` : 'The songs you will show on Sunday go here.';
    $('plan').innerHTML = p.items.map((id, i) => {
      const it = item(id); const k = kind(it);
      return `<li class="pi" data-id="${e(id)}"><span class="grip" title="Drag to reorder">⋮⋮</span><span class="pn">${i + 1}</span><span class="pt"><b class="${R.isDev(titleOf(it)) ? 'dev' : ''}">${e(titleOf(it))}</b><small><span class="badge ${k}">${KIND[k]}</span> ${slides(it).length} slides${it.key ? ' · key ' + e(it.key) : ''}</small></span><span class="pa"><button data-mv="-1" title="Move up" ${i ? '' : 'disabled'}>↑</button><button data-mv="1" title="Move down" ${i < p.items.length - 1 ? '' : 'disabled'}>↓</button><button data-rm title="Remove from the Playlist">×</button></span></li>`;
    }).join('') || '<li class="empty">No songs yet. Use <b>+ Song</b> below, or <b>+</b> next to a song in <b>Library</b>.</li>';
    markLive();
  }
  function markLive() {
    for (const li of $('plan').querySelectorAll('.pi')) { li.classList.toggle('sel', li.dataset.id === ui.sel); li.classList.toggle('lv', li.dataset.id === ui.live?.id); }
    const np = nextPos(ui.live);
    for (const th of $('grid').querySelectorAll('.th')) { const i = +th.dataset.i; th.classList.toggle('lv', !!ui.live && ui.live.id === ui.sel && ui.live.i === i); th.classList.toggle('nx', !!np && np.id === ui.sel && np.i === i && !(ui.live && ui.live.id === ui.sel && ui.live.i === i)); }
    for (const b of $('arrow').querySelectorAll('[data-first]')) b.classList.toggle('on', !!ui.live && ui.live.id === ui.sel && slides(item(ui.sel))[ui.live.i]?.ai === +b.dataset.ai);
  }
  function selectItem(id) { if (!item(id)) return; ui.sel = id; renderCenter(); markLive(); renderLib(); pushLive(); if (phone()) setView('mid'); }
  $('plan').addEventListener('click', (ev) => {
    const li = ev.target.closest('.pi'); if (!li || ev.target.closest('.grip')) return;
    const p = plan(); const id = li.dataset.id; const i = p.items.indexOf(id);
    const mv = ev.target.closest('[data-mv]');
    if (mv) { const j = i + +mv.dataset.mv; if (j < 0 || j >= p.items.length) return; [p.items[i], p.items[j]] = [p.items[j], p.items[i]]; dirty(); renderPlan(); pushLive(); $('plan').querySelector(`[data-id="${CSS.escape(id)}"] [data-mv="${mv.dataset.mv}"]`)?.focus(); return; }
    if (ev.target.closest('[data-rm]')) { const snap = [...p.items]; p.items.splice(i, 1); dirty(); renderPlan(); pushLive(); toast('Removed from the Playlist', () => { p.items = snap; }); return; }
    selectItem(id);
  });
  $('plan').addEventListener('dblclick', (ev) => { const li = ev.target.closest('.pi'); if (li && !ev.target.closest('button,.grip')) goLive(li.dataset.id, 0); });
  // reorder by dragging the grip (mouse, pen or touch)
  $('plan').addEventListener('pointerdown', (ev) => {
    const g = ev.target.closest('.grip'); if (!g || ev.button > 0) return; ev.preventDefault();
    const li = g.closest('.pi'); const list = $('plan'); const pid = ev.pointerId; li.classList.add('drag'); let scrollT;
    const move = (m) => {
      if (m.pointerId !== pid) return; const y = m.clientY; const r = list.getBoundingClientRect(); clearInterval(scrollT);
      if (y < r.top + 30) scrollT = setInterval(() => (list.scrollTop -= 8), 16); else if (y > r.bottom - 30) scrollT = setInterval(() => (list.scrollTop += 8), 16);
      const before = [...list.querySelectorAll('.pi:not(.drag)')].find((o) => { const b = o.getBoundingClientRect(); return y < b.top + b.height / 2; });
      if (before) { if (li.nextElementSibling !== before) list.insertBefore(li, before); } else if (list.lastElementChild !== li) list.appendChild(li);
      list.querySelectorAll('.pi').forEach((x, k) => (x.querySelector('.pn').textContent = k + 1));
    };
    const up = (m) => {
      if (m.pointerId !== pid) return; clearInterval(scrollT); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      li.classList.remove('drag'); const p = plan(); const ids = [...list.querySelectorAll('.pi')].map((x) => x.dataset.id);
      if (ids.join() !== p.items.join()) { p.items = ids; dirty(); toast('Order saved'); } renderPlan(); pushLive();
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  // drop songs from the library
  let dropLine = null;
  const dropIndex = (y) => { const lis = [...$('plan').querySelectorAll('.pi')]; const k = lis.findIndex((o) => { const b = o.getBoundingClientRect(); return y < b.top + b.height / 2; }); return k < 0 ? lis.length : k; };
  $('plan').addEventListener('dragover', (ev) => {
    if (![...ev.dataTransfer.types].includes('text/rohi-item')) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy';
    $('plan').classList.add('dragover'); const k = dropIndex(ev.clientY); const lis = $('plan').querySelectorAll('.pi');
    dropLine ||= Object.assign(document.createElement('li'), { className: 'dropline' });
    if (lis[k]) $('plan').insertBefore(dropLine, lis[k]); else $('plan').appendChild(dropLine);
  });
  const endDrop = () => { $('plan').classList.remove('dragover'); dropLine && dropLine.remove(); };
  $('plan').addEventListener('dragleave', (ev) => { if (!$('plan').contains(ev.relatedTarget)) endDrop(); });
  $('plan').addEventListener('drop', (ev) => {
    const id = ev.dataTransfer.getData('text/rohi-item'); if (!id) return; ev.preventDefault(); const k = dropIndex(ev.clientY); endDrop();
    if (!item(id)) return; if (kind(item(id)) !== 'song') { toast(ONLY_SONGS); return; }
    const was = inPlan(id); if (!addToPlan(id, k)) { const p = plan(); p.items.splice(p.items.indexOf(id), 1); p.items.splice(Math.min(k, p.items.length), 0, id); }
    dirty(); renderPlan(); renderLib(); pushLive(); toast(was ? 'Moved ' + titleOf(item(id)) : 'Added ' + titleOf(item(id)) + ' to the Playlist');
  });
  $('planSel').onchange = (ev) => { lib.planId = ev.target.value; dirty(); renderPlan(); pushLive(); };
  $('planName').oninput = (ev) => { plan().name = ev.target.value; dirty(); const o = $('planSel').selectedOptions[0]; if (o) o.textContent = fmtDate(plan().date) + ' · ' + ev.target.value; };
  $('planDate').onchange = (ev) => { if (ev.target.value) { plan().date = ev.target.value; dirty(); renderPlan(); } };
  function newPlan() { const p = { id: R.uid(), name: 'Sunday Worship', date: R.nextSunday(), items: [] }; lib.plans.push(p); lib.planId = p.id; dirty(); setLTab('plan'); $('planName').focus(); }
  $('planNew').onclick = newPlan;
  $('planCopy').onclick = () => { const s = plan(); const p = { id: R.uid(), name: s.name, date: R.nextSunday(s.date), items: [...s.items] }; lib.plans.push(p); lib.planId = p.id; dirty(); renderPlan(); toast('Copied to ' + fmtDate(p.date)); };
  $('planDel').onclick = () => {
    const p = plan(); const i = lib.plans.indexOf(p); lib.plans.splice(i, 1);
    if (!lib.plans.length) lib.plans.push({ id: R.uid(), name: 'Sunday Worship', date: R.nextSunday(), items: [] });
    lib.planId = lib.plans[0].id; dirty(); renderPlan(); pushLive(); toast('Deleted plan ' + fmtDate(p.date), () => { lib.plans.splice(i, 0, p); lib.planId = p.id; });
  };
  $('addSong').onclick = () => { const on = $('pick').classList.toggle('hide'); $('addSong').classList.toggle('on', !on); if (!on) { renderPick(); $('pickQ').focus(); } };
  $('pickQ').oninput = renderPick;
  function renderPick() {
    const q = R.norm($('pickQ').value);
    const list = lib.songs.filter((s) => !q || R.norm([s.num, s.tNp, s.tRo, s.tEn].join(' ')).includes(q)).slice(0, 80);
    $('pickList').innerHTML = list.map((s) => `<div class="it" data-add="${e(s.id)}" tabindex="0"><span class="n">${e(s.num || '–')}</span><span class="t ${R.isDev(titleOf(s)) ? 'dev' : ''}">${e(titleOf(s))}</span><span class="a">${inPlan(s.id) ? '✓' : '+'}</span><span class="s">${e(R.CATS[s.cat] || '')}</span></div>`).join('') || '<div class="empty">No song matches.</div>';
  }
  const pickAdd = (el) => { if (!el) return; addSong(el.dataset.add); renderPick(); };
  $('pickList').onclick = (ev) => pickAdd(ev.target.closest('[data-add]'));
  $('pickList').onkeydown = (ev) => { if (ev.key === 'Enter') pickAdd(ev.target.closest('[data-add]')); };
  $('addScripture').onclick = () => { setLTab('bible'); $('bRef').focus(); toast('Pick verses, then “Save to Library” or “Show now”'); };
  $('addMedia').onclick = () => { setLTab('media'); toast('Use “+ Library” on a photo or video'); };
  $('addAnn').onclick = () => {
    const it = { id: R.uid(), kind: 'text', title: 'Announcement', auto: 0, loop: false, pages: [{ title: 'Announcement', body: 'Write your announcement here.' }] };
    lib.items.push(it); dirty(); ui.sel = it.id; ui.edit = true; ui.libCat = 'k:text'; renderLib(); renderCenter(); pushLive(); if (phone()) setView('mid');
    setTimeout(() => { const f = $('editor').querySelector('[data-f="title"]'); f && f.select(); }, 0);
  };

  /* ================= library ================= */
  // Library: every song, plus the Bible verses, announcements and pictures you saved (they cannot go in the Playlist)
  const OTHER = { 'k:bible': 'Bible verses', 'k:text': 'Announcements', 'k:media': 'Pictures & videos' };
  function otherNote(it) {
    const k = kind(it);
    if (k === 'bible') return ['Bible', (it.vers || []).join(' · '), (it.verses || []).length + ' verse' + ((it.verses || []).length === 1 ? '' : 's')].filter(Boolean).join(' · ');
    if (k === 'text') return 'Announcement · ' + (it.pages || []).length + ' page' + ((it.pages || []).length === 1 ? '' : 's');
    return R.isVideo(it.media?.name || '') ? 'Video' : 'Picture';
  }
  function renderLib() {
    if (ui.lt !== 'lib') return;
    { const keep = $('libCats').scrollLeft; $('libCats').innerHTML = [['', 'All'], ...Object.entries(R.CATS), ['fav', '★ Favourites'], ['recent', 'Recent'], ...Object.entries(OTHER)].map(([k, t]) => `<button data-c="${k}" class="${(ui.libCat || '') === k ? 'on' : ''}">${t}</button>`).join(''); $('libCats').scrollLeft = keep; const on = $('libCats').querySelector('.on'); if (on && (on.offsetLeft < keep || on.offsetLeft + on.offsetWidth > keep + $('libCats').clientWidth)) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    const q = R.norm(ui.libQ); const hits = {}; const cat = ui.libCat || '';
    let list = cat.startsWith('k:') ? [] : lib.songs.filter((s) => !cat || s.cat === cat || (cat === 'fav' && s.fav) || (cat === 'recent' && s.last));
    if (q) list = list.filter((s) => {
      if (R.norm([s.num, s.tNp, s.tRo, s.tEn, (s.tags || []).join(' ')].join(' ')).includes(q)) return true;
      for (const sec of s.sections || []) for (const l of sec.lines) if (R.norm(l.np + ' ' + l.ro + ' ' + l.en).includes(q)) { hits[s.id] = l.ro || l.np || l.en; return true; }
      return false;
    });
    if (cat === 'recent') list.sort((a, b) => b.last - a.last); else list.sort((a, b) => String(a.num || 'zz').localeCompare(String(b.num || 'zz'), undefined, { numeric: true }) || titleOf(a).localeCompare(titleOf(b)));
    let others = !cat || cat.startsWith('k:') ? lib.items.filter((it) => !cat || 'k:' + kind(it) === cat) : [];
    if (q) others = others.filter((it) => R.norm([titleOf(it), it.refNp, ...(it.pages || []).map((g) => g.title + ' ' + g.body)].join(' ')).includes(q));
    others = others.slice().reverse(); // newest first
    const songRows = list.map((s) => `<div class="it ${s.id === ui.sel ? 'sel' : ''}" draggable="true" data-id="${e(s.id)}" tabindex="0"><span class="n">${e(s.num || '–')}</span><span class="t ${R.isDev(titleOf(s)) ? 'dev' : ''}">${e(titleOf(s))}${s.fav ? ' ★' : ''}</span><span class="a"><button class="sm ic" data-plus title="${inPlan(s.id) ? 'In the Playlist' : 'Add to the Playlist'}">${inPlan(s.id) ? '✓' : '+'}</button></span><span class="s">${hits[s.id] ? '“' + e(hits[s.id]) + '”' : e([s.tNp && s.tRo ? s.tNp : '', R.CATS[s.cat], s.key && 'key ' + s.key].filter(Boolean).join(' · '))}</span></div>`).join('');
    const otherRows = others.map((it) => `<div class="it other ${it.id === ui.sel ? 'sel' : ''}" data-id="${e(it.id)}" tabindex="0"><span class="n"><span class="kd ${kind(it)}"></span></span><span class="t ${R.isDev(titleOf(it)) ? 'dev' : ''}">${e(titleOf(it))}</span><span class="a"><button class="sm ic" data-del title="Delete from the Library">×</button></span><span class="s">${e(otherNote(it))}</span></div>`).join('');
    $('lib').innerHTML = songRows + (songRows && otherRows ? '<div class="libsep">Bible verses, announcements and pictures</div>' : '') + otherRows
      || `<div class="empty">${q ? 'Nothing matches “' + e(ui.libQ) + '”.' : cat.startsWith('k:') ? `No ${OTHER[cat].toLowerCase()} yet. Use the buttons below.` : 'No songs in this group yet.'}</div>`;
  }
  $('libQ').oninput = (ev) => { ui.libQ = ev.target.value; renderLib(); };
  $('libCats').onclick = (ev) => { const b = ev.target.closest('[data-c]'); if (b) { ui.libCat = b.dataset.c; renderLib(); } };
  $('libCats').addEventListener('wheel', (ev) => { const el = $('libCats'); if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) && el.scrollWidth > el.clientWidth) { el.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false }); // one row of groups: the wheel scrolls it sideways
  $('lib').addEventListener('click', (ev) => {
    const row = ev.target.closest('.it'); if (!row) return; const id = row.dataset.id;
    if (ev.target.closest('[data-plus]')) { if (inPlan(id)) toast('Already in the Playlist'); else addSong(id); return; }
    if (ev.target.closest('[data-del]')) {
      const it = item(id); const i = lib.items.indexOf(it); if (i < 0) return; const snap = structuredClone(lib.plans);
      lib.items.splice(i, 1); removeItemEverywhere(id); if (ui.live?.id === id) ui.live = null; if (ui.sel === id) { ui.sel = plan().items[0] || lib.songs[0]?.id; ui.edit = false; }
      dirty(); renderLib(); renderCenter(); pushLive(); toast('Deleted ' + titleOf(it), () => { lib.items.splice(i, 0, it); lib.plans = snap; }); return;
    }
    selectItem(id);
  });
  $('lib').addEventListener('dblclick', (ev) => { const row = ev.target.closest('.it'); if (row && !ev.target.closest('button')) goLive(row.dataset.id, 0); });
  $('lib').addEventListener('keydown', (ev) => { const row = ev.target.closest('.it'); if (row && ev.key === 'Enter') selectItem(row.dataset.id); });
  $('lib').addEventListener('dragstart', (ev) => { const row = ev.target.closest('.it'); if (!row) return; ev.dataTransfer.setData('text/rohi-item', row.dataset.id); ev.dataTransfer.effectAllowed = 'copy'; });
  function newSong() {
    const s = { id: R.uid(), num: '', tNp: '', tRo: 'New song', tEn: '', cat: 'nepali_praise', tags: [], key: '', bpm: '', fav: false, times: 0, last: 0, locks: {}, src: '', sections: [{ id: R.uid(), type: 'verse', label: 'Verse 1', rep: 1, lines: [] }, { id: R.uid(), type: 'chorus', label: 'Chorus', rep: 1, lines: [] }] };
    s.arr = s.sections.map((x) => x.id); lib.songs.push(s); dirty(); ui.sel = s.id; ui.edit = true; setLTab('lib'); renderCenter();
    setTimeout(() => $('editor').querySelector('[data-f="tNp"]')?.focus(), 0);
  }
  $('newSong').onclick = newSong;

  /* lyric text parser: blank lines split sections, headings name them, Devanagari lines pair with Latin lines */
  const HEAD = /^\s*\[?\s*(verse|v|stanza|chorus|korus|c|refrain|pre-?chorus|bridge|ending|outro|tag|कोरस|पद|अन्तरा|स्थायी)\s*([0-9०-९]*)\s*\]?\s*[:.)-]?\s*$/i;
  function parseLyrics(txt, latinAs) {
    const blocks = []; let cur = null;
    for (const raw of txt.replace(/\r/g, '').split('\n')) {
      const t = raw.trim().replace(/^\((.*)\)\s*x\s*\d+$/i, '$1').replace(/\s+x\s*\d+$/i, '');
      const rep = (raw.match(/x\s*(\d+)\s*$/i) || [])[1];
      if (!t) { cur = null; continue; }
      const h = t.match(HEAD); if (h) { cur = { head: h[1].toLowerCase(), lines: [] }; blocks.push(cur); continue; }
      if (/^(intro|music|instrumental)\b/i.test(t) || /^[A-G][#b]?m?(?:\s*[,/]\s*[A-G][#b]?m?|\s+[A-G][#b]?m?7?)*\s*$/.test(t)) continue; // skip chord / music lines
      if (!cur) { cur = { lines: [] }; blocks.push(cur); }
      cur.lines.push(t.replace(/^\(|\)$/g, '')); if (rep) cur.rep = +rep;
    }
    const secs = [], arr = [], seen = {}; let vn = 0;
    for (const b of blocks) {
      if (!b.lines.length) continue; const sig = b.lines.join('|'); if (seen[sig]) { arr.push(seen[sig]); continue; }
      const dev = b.lines.filter((l) => R.isDev(l)), lat = b.lines.filter((l) => !R.isDev(l)); const n = Math.max(dev.length, lat.length);
      const hd = b.head || ''; let type = 'verse';
      if (/chorus|korus|^c$|refrain|कोरस|स्थायी/.test(hd)) type = hd.startsWith('pre') ? 'pre_chorus' : 'chorus'; else if (/bridge/.test(hd)) type = 'bridge'; else if (/ending|outro|tag/.test(hd)) type = 'ending';
      const label = type === 'verse' ? 'Verse ' + ++vn : type === 'pre_chorus' ? 'Pre-chorus' : type[0].toUpperCase() + type.slice(1);
      const sec = { id: R.uid(), type, label, rep: b.rep || 1, lines: Array.from({ length: n }, (_, i) => ({ np: dev[i] || '', ro: latinAs === 'en' ? '' : lat[i] || '', en: latinAs === 'en' ? lat[i] || '' : '' })) };
      secs.push(sec); seen[sig] = sec.id; arr.push(sec.id);
    }
    return { secs, arr };
  }
  function songFrom(txt, opts) {
    const r = parseLyrics(txt, opts.latin); if (!r.secs.length) return null; const f = r.secs[0].lines[0] || {};
    return { id: R.uid(), num: opts.num || '', tNp: opts.tNp ?? f.np ?? '', tRo: opts.tRo ?? (opts.latin === 'en' ? '' : f.ro || ''), tEn: opts.tEn ?? (opts.latin === 'en' ? f.en || '' : ''), cat: opts.cat || 'custom', tags: [], key: '', bpm: '', fav: false, times: 0, last: 0, locks: {}, src: opts.src || '', sections: r.secs, arr: r.arr };
  }
  // several songs in one paste: separate them with a line of --- (or ===), or start each with "# Title" or "Title: …"
  function splitSongs(txt) {
    const out = []; let cur = { title: '', lines: [] };
    const push = () => { if (cur.lines.join('').trim()) out.push({ title: cur.title, text: cur.lines.join('\n') }); };
    for (const raw of txt.replace(/\r/g, '').split('\n')) {
      const t = raw.trim(); let m;
      if (/^(-{3,}|={3,}|_{3,})$/.test(t)) { push(); cur = { title: '', lines: [] }; continue; }
      if ((m = t.match(/^(?:#{1,3}\s+|title\s*:\s*|शीर्षक\s*:\s*)(.+)$/i))) { if (cur.lines.join('').trim()) { push(); cur = { title: '', lines: [] }; } cur.title = m[1].trim(); continue; }
      cur.lines.push(raw);
    }
    push(); return out.length ? out : [{ title: '', text: txt }];
  }
  const catOpts = (v) => Object.entries(R.CATS).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
  $('pasteSong').onclick = () => dialog(`<h2>Paste lyrics (one song or many)</h2>
    <p class="small mute" style="margin:0">Paste one song, or many: put a line with <b>---</b> between songs, or start each with <b># Title</b>. Blank lines split sections. A line like “Chorus”, “कोरस” or “Verse 2” names the next section. Chord lines and “x2” marks are handled. Devanagari lines become Nepali; Latin lines become the language you choose, paired line by line.</p>
    <div class="g3"><div><label>Number</label><input id="psNum"></div><div><label>Category</label><select id="psCat">${catOpts('nepali_praise')}</select></div><div><label>Latin lines are</label><select id="psLat"><option value="ro">Romanized Nepali</option><option value="en">English</option></select></div></div>
    <div><label>Source or licence note</label><input id="psSrc" placeholder="Songbook page, CCLI number, writer’s permission"></div>
    <div><label>Lyrics</label><textarea id="psTxt" rows="12" class="dev"></textarea></div><div class="small mute" id="psInfo"></div>
    <div class="row"><button class="pri" id="psGo">Add to library</button><button id="psGoPlan">Add to library and service</button><span class="sp"></span><button id="psX">Cancel</button></div>`, (d) => {
    const info = () => { const ch = splitSongs($('psTxt').value); if (ch.length > 1) { $('psInfo').textContent = ch.length + ' songs found: ' + ch.map((c) => c.title || '(first line)').join(' · '); return; } const r = parseLyrics($('psTxt').value, $('psLat').value); $('psInfo').textContent = r.secs.length ? r.secs.length + ' sections · order: ' + r.arr.map((id) => r.secs.find((x) => x.id === id).label).join(', ') : ''; };
    $('psTxt').oninput = info; $('psLat').onchange = info; $('psX').onclick = closeDlg;
    const go = (toPlan) => {
      const ch = splitSongs($('psTxt').value); const n0 = $('psNum').value.trim(); const made = [];
      ch.forEach((c, k) => {
        const num = !n0 ? '' : ch.length > 1 && /^\d+$/.test(n0) ? String(+n0 + k).padStart(n0.length, '0') : n0;
        const t = c.title; const titles = !t ? {} : R.isDev(t) ? { tNp: t } : $('psLat').value === 'en' ? { tEn: t } : { tRo: t };
        const s = songFrom(c.text, { num, cat: $('psCat').value, latin: $('psLat').value, src: $('psSrc').value.trim(), ...titles }); if (s) made.push(s);
      });
      if (!made.length) { $('psInfo').textContent = 'Paste some lyrics first.'; return; }
      lib.songs.push(...made); if (toPlan) made.forEach((s) => addToPlan(s.id)); dirty(); closeDlg(); ui.sel = made[0].id; renderAll();
      toast(made.length > 1 ? 'Added ' + made.length + ' songs' : 'Added ' + titleOf(made[0]));
    };
    $('psGo').onclick = () => go(false); $('psGoPlan').onclick = () => go(true);
  });
  $('importTxt').onclick = () => $('fileTxt').click();
  $('fileTxt').onchange = async (ev) => {
    let n = 0; for (const f of ev.target.files) { const t = await f.text(); const name = f.name.replace(/\.[^.]+$/, ''); const latin = R.isDev(t) || /\b(yeshu|prabhu|parmeshwor|hamro|mero|timro)\b/i.test(t) ? 'ro' : 'en'; const s = songFrom(t, { latin, cat: 'custom', src: 'Imported from ' + f.name, ...(latin === 'en' ? { tEn: name } : R.isDev(name) ? { tNp: name } : { tRo: name }) }); if (s) { lib.songs.push(s); n++; } }
    ev.target.value = ''; dirty(); setLTab('lib'); toast(n ? 'Imported ' + n + ' song' + (n > 1 ? 's' : '') : 'No lyrics found in those files');
  };

  /* ================= import songs for a service: PowerPoint, Word, PDF, OpenDocument, text ================= */
  const SVC_NAMES = ['Sunday Worship', 'Friday Fellowship', 'Youth Fellowship', 'Prayer Meeting', 'Bible Study', 'Women’s Fellowship', 'Christmas Service', 'Special Service'];
  const RO_W = /^(yeshu|yesu|prabhu|parameshwar|parmeshwar|parmeshwor|parameshwor|hamro|haamro|mero|timro|tapai|tapain|tapaain|tapaainko|cha|chha|ho|ko|lai|laai|le|ra|hami|haami|timi|garchu|garchhu|garau|garaun|gaau|gaun|gaaun|gaaunchhu|hunuhuncha|hunuhunchha|prem|aatma|atma|jiwan|jivan|jeevan|naam|naau|naaun|mahima|dhanyabad|dhanyabaad|dhanyavaad|dhanyabaad|stuti|aaradhana|aradhana|khrist|krus|swarga|pavitra|anugraha|mukti|uhaan|uhan|sadhai|malai|malaai|timilai|kati|sabai|bhayo|thiyo|chhu|chu|chhan|chan|mann|man|haat|baato|aashish|ashish|hallelujah|halleluyaah)$/;
  const EN_W = /^(the|and|you|your|i|my|is|are|of|to|in|we|lord|god|jesus|love|will|be|for|with|our|he|his|me|all|it|this|that|so|holy|grace|heart|king|glory|forever|praise)$/;
  const guessLatin = (lines) => { let ro = 0, en = 0; for (const l of lines) for (const w of l.toLowerCase().split(/[^a-z]+/)) { if (RO_W.test(w)) ro++; else if (EN_W.test(w)) en++; } return ro >= en ? 'ro' : 'en'; };
  const imp = { files: [], opt: {}, target: '', name: '', date: '', more: false };
  const isDeck = (f) => f.kind === 'pptx' || f.kind === 'odp';
  function segsOf(f, fi) {
    const out = []; let cur = null;
    f.blocks.forEach((b, bi) => {
      if (b.skip) return;
      if (b.img) { out.push({ pic: true, fi, bi, b }); cur = null; return; }
      if (b.start || !cur) { cur = { fi, bi, blocks: [] }; out.push(cur); }
      cur.blocks.push({ b, bi });
    });
    return out;
  }
  const segKey = (s) => s.fi + ':' + s.bi;
  const firstLine = (s) => { const l = s && s.sections && s.sections[0] && s.sections[0].lines[0]; return l ? R.norm(l.np || l.ro || l.en) : ''; };
  function buildSeg(f, s) {
    const o = (imp.opt[segKey(s)] ||= {}); const bl = s.blocks.map((x) => x.b);
    const font = R.hasPreetiRuns(bl), text = R.isPreetiText(R.unknownText(bl));
    if (o.preeti == null) o.preeti = font || text;
    const conv = (r) => o.preeti && (r.f === 1 || (r.f == null && (text || !font)));
    const line = (l) => l.map((r) => (conv(r) ? R.preetiToUnicode(r.t) : r.t)).join('').replace(/[ \t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    const head = bl[0].isTitle ? bl[0] : null; const lyr = bl.filter((b) => !b.isTitle);
    const lines = lyr.map((b) => b.lines.map(line).filter(Boolean));
    const hasDev = lines.some((ls) => ls.some((x) => R.isDev(x)));
    o.latin ||= guessLatin(lines.flat().filter((x) => !R.isDev(x)));
    o.cat ||= hasDev || o.latin === 'ro' ? 'nepali_praise' : 'english_worship';
    let title = head ? head.title.map(line).join(' ') : lyr[0] && lyr[0].title ? lyr[0].title.map(line).join(' ') : ''; let num = '';
    const m = title.match(/^\s*(?:song\s*|गीत\s*)?([0-9०-९]{1,4})\s*[.):-]\s*(.+)$/i); if (m) { num = m[1]; title = m[2]; }
    if (o.title != null) title = o.title;
    const txt = lines.map((ls) => ls.join('\n')).filter(Boolean).join('\n\n');
    const t = title.trim(); const titles = !t ? {} : R.isDev(t) ? { tNp: t } : o.latin === 'en' ? { tEn: t } : { tRo: t };
    const song = txt ? songFrom(txt, { latin: o.latin, cat: o.cat, num, src: 'Imported from ' + f.name, ...titles }) : null;
    if (song && isDeck(f)) song.per = Math.min(6, Math.max(1, ...song.sections.map((x) => x.lines.length)));
    const dup = song && lib.songs.find((x) => R.norm(titleOf(x)) === R.norm(titleOf(song)) && firstLine(x) === firstLine(song));
    const canRo = !!song && (dup ? needsRo(dup) : needsRo(song)); if (canRo && o.ro == null) o.ro = true;
    if (canRo && o.ro && !dup) fillRo(song);
    return { o, song, dup, title: song ? titleOf(song) : t, line, showPreeti: font || text, canRo };
  }
  const picURL = (b) => (b.url ||= URL.createObjectURL(new Blob([b.img.bytes], { type: /\.png$/i.test(b.img.name) ? 'image/png' : /\.gif$/i.test(b.img.name) ? 'image/gif' : /\.webp$/i.test(b.img.name) ? 'image/webp' : 'image/jpeg' })));
  async function importSvc(files) {
    files = [...(files || [])]; if (!files.length) return;
    if (!imp.more) { imp.files = []; imp.opt = {}; imp.target = lib.planId; imp.name = ''; imp.date = R.nextSunday(); }
    imp.more = false;
    dialog('<h2>Reading files…</h2><div class="small mute" id="imRead"></div>');
    for (const [i, f] of files.entries()) { $('imRead') && ($('imRead').textContent = `${i + 1} of ${files.length}: ${f.name}`); imp.files.push(await R.importFile(f)); }
    renderImp();
  }
  function renderImp() {
    const keepScroll = $('imList') ? $('imList').scrollTop : 0;
    const plans = [...lib.plans].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const tgt = imp.target === 'new' ? null : lib.plans.find((p) => p.id === imp.target) || plan();
    let list = '', nSongs = 0, nPics = 0;
    imp.files.forEach((f, fi) => {
      const segs = f.error ? [] : segsOf(f, fi); const ns = segs.filter((s) => !s.pic).length, np = segs.length - ns;
      list += `<div class="imfile"><b>${e(f.name)}</b>${f.error ? '' : ` · ${ns} song${ns === 1 ? '' : 's'}${np ? ` · ${np} picture${np === 1 ? '' : 's'}` : ''}`}<button class="sm" data-rmf="${fi}" title="Leave this file out">×</button></div>`;
      if (f.error) { list += `<div class="imwarn">${e(f.error)}</div>`; return; }
      if (f.warn) list += `<div class="imwarn">${e(f.warn)}</div>`;
      segs.forEach((s, si) => {
        const k = segKey(s);
        if (s.pic) { const o = (imp.opt[k] ||= {}); if (o.inc !== false) nPics++; list += `<label class="impic${o.inc === false ? ' off' : ''}"><input type="checkbox" data-inc="${k}" ${o.inc === false ? '' : 'checked'}><img src="${picURL(s.b)}" alt=""><span>Picture slide${s.b.n ? ' ' + s.b.n : ''}<br><span class="small mute">Saved in Library as a picture</span></span></label>`; return; }
        const r = buildSeg(f, s); const on = r.o.inc !== false && !!r.song; if (on) nSongs++;
        const slidesN = r.song ? R.slidesFor(r.song, S().per).length : 0;
        list += `<div class="imsong${on ? '' : ' off'}"><div class="row nw"><input type="checkbox" data-inc="${k}" ${on ? 'checked' : ''} ${r.song ? '' : 'disabled'} title="Import this song"><input data-title="${k}" value="${e(r.title)}" placeholder="Song title" class="${R.isDev(r.title) ? 'dev' : ''}" aria-label="Song title">
          <select data-lat="${k}" title="The Latin-letter lines are"><option value="ro" ${r.o.latin === 'ro' ? 'selected' : ''}>Romanized</option><option value="en" ${r.o.latin === 'en' ? 'selected' : ''}>English</option></select></div>
          <div class="row small mute" style="gap:10px">${r.song ? `${slidesN} slide${slidesN === 1 ? '' : 's'} · ${e(R.CATS[r.o.cat] || '')}` : 'No words on these slides'}${r.dup ? ' · <span class="imdup">Already in your Library: that copy will be used</span>' : ''}${r.showPreeti ? `<label class="row" style="gap:4px;margin:0"><input type="checkbox" data-pre="${k}" ${r.o.preeti ? 'checked' : ''}> Nepali typed in Preeti font</label>` : ''}${r.canRo ? `<label class="row" style="gap:4px;margin:0" title="Write a Romanized line under each Nepali line"><input type="checkbox" data-ro="${k}" ${r.o.ro ? 'checked' : ''}> Add Romanized</label>` : ''}</div>
          <div class="imsl">${s.blocks.map((x, j) => { const ls = x.b.isTitle ? x.b.title : x.b.lines; const tx = ls.map(r.line).filter(Boolean); const canSplit = !(j === 0 && si === 0) && !(j === 0 && segs[si - 1] && segs[si - 1].pic);
            return `<div class="ims${x.b.isTitle ? ' ttl' : ''}"><span class="n">${x.b.isTitle ? 'Title' : x.b.n ? 'Slide ' + x.b.n : ''}</span><span class="tx ${tx.some((y) => R.isDev(y)) ? 'dev' : ''}">${e(tx.slice(0, 4).join(' / '))}${tx.length > 4 ? ' …' : ''}</span>${canSplit ? `<button class="sm" data-split="${s.fi}:${x.bi}">${j === 0 ? 'Join with song above' : 'New song starts here'}</button>` : ''}</div>`; }).join('')}</div></div>`;
      });
    });
    const where = imp.target === 'new' ? (imp.name || 'the new playlist') : tgt.name;
    $('dlgBody').innerHTML = `<h2>Import songs into a Playlist</h2>
      <p class="small mute" style="margin:0">From your worship team’s PowerPoint, Word, PDF or text files. Each song is also saved in your Library. Check the songs below: fix a title, untick what you don’t need, or use <b>New song starts here</b> where two songs were joined.</p>
      <div class="g2"><div><label for="imPlan">Add to</label><select id="imPlan">${plans.map((p) => `<option value="${e(p.id)}" ${p.id === imp.target ? 'selected' : ''}>${e(fmtDate(p.date))} · ${e(p.name)}</option>`).join('')}<option value="new" ${imp.target === 'new' ? 'selected' : ''}>+ New playlist…</option></select></div>
      <div class="g2 ${imp.target === 'new' ? '' : 'hide'}" id="imNew" style="grid-template-columns:minmax(0,1fr) 140px"><div><label for="imName">Playlist name</label><input id="imName" list="imNames" value="${e(imp.name)}" placeholder="Friday Fellowship"><datalist id="imNames">${SVC_NAMES.map((n) => `<option value="${e(n)}">`).join('')}</datalist></div><div><label for="imDate">Date</label><input type="date" id="imDate" value="${e(imp.date)}"></div></div></div>
      <div class="imlist" id="imList">${list || '<div class="empty">No files yet.</div>'}</div>
      <div class="row"><button class="pri" id="imGo" ${nSongs + nPics ? '' : 'disabled'}>Add ${nSongs} song${nSongs === 1 ? '' : 's'} to ${e(where)}</button><button id="imMore">Add more files…</button>${nPics ? `<span class="small mute">${nPics} picture${nPics === 1 ? '' : 's'} will be saved in Library</span>` : ''}<span class="sp"></span><button id="imX">Cancel</button></div>
      <div class="small mute">Google Slides: File → Download → Microsoft PowerPoint (.pptx). Keynote: File → Export To → PowerPoint. Old .ppt or .doc files: open them and Save As .pptx or .docx.</div>`;
    $('imList').scrollTop = keepScroll;
    const body = $('dlgBody'); const opt = (k) => (imp.opt[k] ||= {});
    body.querySelectorAll('[data-inc]').forEach((el) => (el.onchange = () => { opt(el.dataset.inc).inc = el.checked; renderImp(); }));
    body.querySelectorAll('[data-title]').forEach((el) => (el.oninput = () => { opt(el.dataset.title).title = el.value; el.classList.toggle('dev', R.isDev(el.value)); }));
    body.querySelectorAll('[data-lat]').forEach((el) => (el.onchange = () => { const o = opt(el.dataset.lat); o.latin = el.value; o.cat = ''; renderImp(); }));
    body.querySelectorAll('[data-pre]').forEach((el) => (el.onchange = () => { opt(el.dataset.pre).preeti = el.checked; renderImp(); }));
    body.querySelectorAll('[data-ro]').forEach((el) => (el.onchange = () => { opt(el.dataset.ro).ro = el.checked; renderImp(); }));
    body.querySelectorAll('[data-rmf]').forEach((el) => (el.onclick = () => { imp.files.splice(+el.dataset.rmf, 1); const o = {}; for (const [k, v] of Object.entries(imp.opt)) { const [fi, bi] = k.split(':').map(Number); if (fi < +el.dataset.rmf) o[k] = v; else if (fi > +el.dataset.rmf) o[fi - 1 + ':' + bi] = v; } imp.opt = o; renderImp(); }));
    body.querySelectorAll('[data-split]').forEach((el) => (el.onclick = () => {
      const [fi, bi] = el.dataset.split.split(':').map(Number); const b = imp.files[fi].blocks[bi];
      if (b.start) { b.start = false; if (b.isTitle) { b.isTitle = false; b.lines = b.title; b.title = null; } } else b.start = true;
      renderImp();
    }));
    $('imPlan').onchange = (ev) => { imp.target = ev.target.value; renderImp(); if (imp.target === 'new') $('imName').focus(); };
    $('imName').oninput = (ev) => { imp.name = ev.target.value; $('imGo').textContent = $('imGo').textContent.replace(/ to .*$/, ' to ' + (imp.name || 'the new playlist')); };
    $('imDate').onchange = (ev) => { imp.date = ev.target.value; };
    $('imX').onclick = closeDlg; $('imMore').onclick = () => { imp.more = true; $('fileSvc').click(); };
    $('imGo').onclick = doImport;
  }
  async function doImport() {
    $('imGo').disabled = true; $('imGo').textContent = 'Adding…';
    let p;
    if (imp.target === 'new') { p = { id: R.uid(), name: imp.name.trim() || 'Sunday Worship', date: imp.date || R.nextSunday(), items: [] }; lib.plans.push(p); }
    else p = lib.plans.find((x) => x.id === imp.target) || plan();
    lib.planId = p.id; let songs = 0, fresh = 0, pics = 0, first = null, roN = 0;
    for (const [fi, f] of imp.files.entries()) {
      if (f.error) continue;
      for (const s of segsOf(f, fi)) {
        const o = imp.opt[segKey(s)] || {}; if (o.inc === false) continue;
        if (s.pic) {
          const base = f.name.replace(/\.[^.]+$/, '').replace(/[^\wऀ-ॿ -]+/g, '').trim().slice(0, 60) || 'slide';
          const name = `${base} slide ${s.b.n || pics + 1}.${(s.b.img.name.match(/\.(\w+)$/) || [, 'png'])[1].toLowerCase()}`;
          const r = await fetch('/api/media?name=' + encodeURIComponent(name), { method: 'POST', body: new Blob([s.b.img.bytes]) }); const j = await r.json().catch(() => ({}));
          if (!r.ok) { toast(j.error || 'Could not add a picture'); continue; }
          const it = { id: R.uid(), kind: 'media', title: (j.name || name).replace(/\.[^.]+$/, ''), media: { name: j.name || name, mute: false, loop: false } };
          lib.items.push(it); pics++; continue; // pictures stay in the Library: the Playlist holds songs
        }
        const r = buildSeg(f, s); if (!r.song) continue;
        if (r.canRo && r.o.ro) { roN++; if (r.dup) fillRo(r.dup); }
        let id; if (r.dup) id = r.dup.id; else { lib.songs.push(r.song); id = r.song.id; fresh++; }
        addToPlan(id); songs++; first ||= id;
      }
    }
    if (pics) await loadMedia();
    const old = roN ? bothLangs() : null;
    dirty(); closeDlg(); if (first) ui.sel = first; setLTab('plan'); renderAll();
    toast(`Added ${songs} song${songs === 1 ? '' : 's'} to the Playlist ${p.name} (${fmtDate(p.date)})` + (pics ? ` · ${pics} picture${pics === 1 ? '' : 's'} saved in your Library` : '') + (fresh ? ` · ${fresh} new in your Library` : '') + (roN ? ` · Romanized added to ${roN}` : '') + langsNote(old));
  }
  $('addImport').onclick = () => $('fileSvc').click();
  $('fileSvc').onchange = (ev) => { const fs = [...ev.target.files]; ev.target.value = ''; if (fs.length) importSvc(fs); else imp.more = false; };
  // drop files from the computer onto the Playlist
  $('t-plan').addEventListener('dragover', (ev) => { if (![...ev.dataTransfer.types].includes('Files')) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; $('t-plan').classList.add('filedrop'); });
  $('t-plan').addEventListener('dragleave', (ev) => { if (!$('t-plan').contains(ev.relatedTarget)) $('t-plan').classList.remove('filedrop'); });
  $('t-plan').addEventListener('drop', (ev) => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); $('t-plan').classList.remove('filedrop'); importSvc(ev.dataTransfer.files); });

  /* ================= Romanize: Nepali lyrics → Romanized Nepali, shown together ================= */
  const roStyle = () => (S().roman ||= { ...R.ROMAN_DEFAULT });
  const roAuto = (np) => R.romanizeLine(np, roStyle());
  const titleCase = (t) => String(t || '').replace(/(^|[\s(“"'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const ro = { edits: LS('roEd') || {} };
  $('roIn').value = LS('roIn') || '';
  // both Nepali and Romanized must be on (Look → Languages) for slides to show the pair; returns the old setting for undo
  function bothLangs() { const L = S().theme.langs; if (L.np && L.ro) return null; const old = { ...L }; L.np = 1; L.ro = 1; return old; }
  const langsNote = (old) => (old ? ' · Nepali + Romanized switched on in Look' : '');
  const needsRo = (x) => !x.kind && (x.sections || []).some((s) => s.lines.some((l) => R.isDev(l.np) && !(l.ro || '').trim()));
  // fills only empty Romanized lines (and an empty Romanized title); returns the number of lines filled
  function fillRo(x) {
    let n = 0;
    for (const s of x.sections) for (const l of s.lines) if (R.isDev(l.np) && !(l.ro || '').trim()) { l.ro = roAuto(l.np); n++; }
    if (!(x.tRo || '').trim() && R.isDev(x.tNp)) x.tRo = R.romanizeTitle(x.tNp, roStyle());
    return n;
  }
  // the song made from the Romanize box: Latin lines already in the paste are kept, the rest are converted, then your edits
  function roBuild() {
    const txt = $('roIn').value; if (!R.isDev(txt)) return null;
    const song = songFrom(txt, { latin: 'ro', cat: $('roCat').value || 'nepali_praise' }); if (!song) return null;
    for (const s of song.sections) for (const l of s.lines) if (R.isDev(l.np)) { const auto = (l.ro || '').trim() || roAuto(l.np); l.ro = ro.edits[l.np] ?? auto; l._auto = auto; }
    return song;
  }
  const roSaveDraft = () => { LS('roIn', $('roIn').value); LS('roEd', ro.edits); };
  function renderRoPrev(song) {
    const th = { ...S().theme, langs: { ...S().theme.langs, np: 1, ro: 1 } }; const ss = R.slidesFor(song, S().per);
    $('roPrev').innerHTML = `<div class="small mute">On the screen · ${ss.length} slide${ss.length === 1 ? '' : 's'}</div>` + ss.slice(0, 2).map((sl) => `<div class="th still">${thumbHTML(sl, th)}</div>`).join('') + (ss.length > 2 ? `<div class="small mute">… and ${ss.length - 2} more. Save it to see them all.</div>` : ''); fitThumbs($('roPrev'));
    const t = $('roTitle').value.trim(); const f = song.sections[0]?.lines[0] || {};
    $('roTitle').placeholder = f.np || f.ro || 'Song title';
    $('roTitleRo').textContent = R.isDev(t) ? 'Romanized title: ' + R.romanizeTitle(t, roStyle()) : !t && f.ro ? 'Romanized title: ' + titleCase(f.ro) : '';
  }
  function renderRoman() {
    const st = roStyle(); $('roAa').value = st.aa; $('roChh').value = st.chh; $('roWa').value = st.wa; $('roLong').value = st.long;
    if (!$('roCat').options.length) $('roCat').innerHTML = catOpts('nepali_praise');
    const song = roBuild(); const txt = $('roIn').value.trim();
    $('roSaveBox').classList.toggle('hide', !song);
    if (!song) { $('roOut').innerHTML = txt ? '<div class="empty">No Nepali letters found. Paste the lyrics in Nepali (Devanagari) script, like मेरो आत्माले गाउँछ तिम्रो नाम.</div>' : ''; $('roPrev').innerHTML = ''; }
    else {
      const y = $('t-roman').scrollTop;
      $('roOut').innerHTML = `<div class="small mute">Check each line. Fix a word by typing in the box; ↺ goes back to the automatic spelling.</div>` + song.sections.map((s) => `<div class="rosec"><div class="rolab">${e(s.label)}</div>${s.lines.map((l) => R.isDev(l.np)
        ? `<div class="ropair"><div class="dev">${e(l.np)}</div><div class="row nw"><input class="ro" data-np="${e(l.np)}" value="${e(l.ro)}" aria-label="Romanized: ${e(l.np)}">${ro.edits[l.np] != null ? `<button class="sm" data-rst="${e(l.np)}" title="Back to the automatic spelling: ${e(l._auto)}">↺</button>` : ''}</div></div>`
        : `<div class="ropair"><div class="ro mute">${e(l.ro || l.en)}</div></div>`).join('')}</div>`).join('');
      renderRoPrev(song); $('t-roman').scrollTop = y;
    }
    const need = lib.songs.filter(needsRo);
    $('roFill').innerHTML = need.length
      ? `<div><b>${need.length} song${need.length === 1 ? '' : 's'}</b> in your Library ${need.length === 1 ? 'has' : 'have'} Nepali lines with no Romanized line: <span class="mute">${need.slice(0, 4).map((x) => e(titleOf(x))).join(', ')}${need.length > 4 ? ` and ${need.length - 4} more` : ''}</span></div>
        <div class="row"><button class="sm" id="roFillAll">Add Romanized to ${need.length === 1 ? 'this song' : 'these songs'}</button></div><div class="small mute">Only empty lines are filled. Romanized lines you already have are never changed, and you can undo.</div>`
      : '<div class="small mute">Every Nepali song in your Library has Romanized lines.</div>';
  }
  $('roIn').addEventListener('input', () => { roSaveDraft(); renderRoman(); });
  for (const [id, k] of [['roAa', 'aa'], ['roChh', 'chh'], ['roWa', 'wa'], ['roLong', 'long']]) $(id).onchange = (ev) => { roStyle()[k] = ev.target.value; dirty(); renderRoman(); };
  $('roOut').addEventListener('input', (ev) => {
    const t = ev.target; if (!t.dataset.np) return; const np = t.dataset.np;
    if (t.value.trim() === roAuto(np) && !ro.edits[np]) return; ro.edits[np] = t.value.trim();
    $('roOut').querySelectorAll('input[data-np]').forEach((x) => { if (x !== t && x.dataset.np === np) x.value = t.value; });
    roSaveDraft(); const song = roBuild(); if (song) renderRoPrev(song);
  });
  $('roOut').addEventListener('change', (ev) => { if (ev.target.dataset.np) renderRoman(); });
  $('roOut').addEventListener('click', (ev) => { const b = ev.target.closest('[data-rst]'); if (!b) return; delete ro.edits[b.dataset.rst]; roSaveDraft(); renderRoman(); });
  $('roTitle').oninput = () => { const song = roBuild(); if (song) renderRoPrev(song); };
  $('roTitle').addEventListener('input', () => $('roTitle').classList.toggle('dev', R.isDev($('roTitle').value)));
  function roText(both) {
    const song = roBuild(); if (!song) return '';
    return song.arr.map((sid) => song.sections.find((x) => x.id === sid)).filter(Boolean).map((s) => s.lines.map((l) => (both ? [l.np, l.ro || l.en] : [l.ro || l.en]).filter(Boolean).join('\n')).filter(Boolean).join('\n')).join('\n\n');
  }
  async function copyText(t, what) {
    let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch {}
    if (!ok) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); }
    toast(ok ? 'Copied ' + what : 'Could not copy here: select the text and press Ctrl+C');
  }
  $('roCopy').onclick = () => copyText(roText(true), 'Nepali and Romanized lines');
  $('roCopyR').onclick = () => copyText(roText(false), 'Romanized lines');
  $('roClear').onclick = () => { const d = { txt: $('roIn').value, edits: ro.edits, title: $('roTitle').value }; $('roIn').value = ''; $('roTitle').value = ''; ro.edits = {}; roSaveDraft(); renderRoman(); toast('Cleared', () => { $('roIn').value = d.txt; $('roTitle').value = d.title; ro.edits = d.edits; roSaveDraft(); }); };
  $('roSave').onclick = () => {
    const song = roBuild(); if (!song) return;
    for (const s of song.sections) for (const l of s.lines) delete l._auto;
    const t = $('roTitle').value.trim(); const f = song.sections[0].lines[0] || {};
    if (R.isDev(t)) { song.tNp = t; song.tRo = R.romanizeTitle(t, roStyle()); }
    else if (t) { song.tNp = ''; song.tRo = t; }
    else { song.tNp = f.np || ''; song.tRo = titleCase(f.ro); }
    song.cat = $('roCat').value || 'nepali_praise';
    lib.songs.push(song); const inPlan = $('roPlan').checked && addToPlan(song.id); const old = bothLangs();
    const d = { txt: $('roIn').value, edits: ro.edits, title: t };
    $('roIn').value = ''; $('roTitle').value = ''; ro.edits = {}; roSaveDraft();
    ui.sel = song.id; ui.edit = false; dirty(); renderAll(); if (phone()) setView('mid');
    toast(`Saved “${titleOf(song)}”${inPlan ? ' and added it to the Playlist' : ' in your Library'}${langsNote(old)}`, () => {
      const i = lib.songs.indexOf(song); if (i >= 0) lib.songs.splice(i, 1); removeItemEverywhere(song.id);
      if (ui.live?.id === song.id) ui.live = null; if (ui.sel === song.id) ui.sel = plan().items[0] || lib.songs[0]?.id;
      if (old) Object.assign(S().theme.langs, old); $('roIn').value = d.txt; $('roTitle').value = d.title; ro.edits = d.edits; roSaveDraft();
    });
  };
  $('roFill').addEventListener('click', (ev) => {
    if (!ev.target.closest('#roFillAll')) return;
    const need = lib.songs.filter(needsRo); const snap = need.map((x) => ({ x, sections: structuredClone(x.sections), tRo: x.tRo }));
    let n = 0; for (const x of need) n += fillRo(x); const old = bothLangs();
    dirty(); renderAll();
    toast(`Added ${n} Romanized line${n === 1 ? '' : 's'} to ${need.length} song${need.length === 1 ? '' : 's'}${langsNote(old)}`, () => { for (const z of snap) { z.x.sections = z.sections; z.x.tRo = z.tRo; } if (old) Object.assign(S().theme.langs, old); });
  });

  /* ================= centre: slides & editors ================= */
  $('tw').value = LS('tw') || 210; document.documentElement.style.setProperty('--tw', $('tw').value + 'px');
  $('tw').oninput = (ev) => { document.documentElement.style.setProperty('--tw', ev.target.value + 'px'); LS('tw', +ev.target.value); };
  function thumbBg() { const bg = S().bg; if (bg.type === 'image') return `background:#000 url('${R.mediaURL(bg.name)}') center/cover`; return 'background:' + R.bgCSS(bg); }
  // long song lines and Bible verses shrink to fit their thumbnail too; fit again when a hidden panel shows, its size changes or a font arrives
  const fitThumbs = (root) => root && root.querySelectorAll('.th .cl').forEach((cl) => R.fitBox(cl));
  if (window.ResizeObserver) for (const id of ['grid', 'roPrev']) { const el = $(id); if (el) new ResizeObserver(() => fitThumbs(el)).observe(el); }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { fitThumbs($('grid')); fitThumbs($('roPrev')); });
  function thumbHTML(sl, th0) {
    const th = th0 || S().theme;
    if (sl.kind === 'media') { const u = R.mediaURL(sl.media.name); return `<div class="rs">${R.isVideo(sl.media.name) ? `<video src="${u}#t=1" muted preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>` : `<div class="rs-bg" style="background:#000 url('${u}') center/cover"></div>`}</div>`; }
    return `<div class="rs" data-pos="${e(th.pos)}" data-font="${e(th.font)}" style="${thumbBg()};--tc:${e(th.color)}"><div class="rs-dim" style="opacity:${th.dim}"></div><div class="rs-content"><div class="cl">${R.contentHTML(sl, th)}</div></div></div>`;
  }
  function renderCenter() {
    const it = item(ui.sel); const k = kind(it);
    $('itKind').textContent = it ? KIND[k] : ''; $('itKind').className = 'badge ' + k;
    $('itTitle').textContent = it ? titleOf(it) : 'Select an item'; $('itTitle').classList.toggle('dev', R.isDev(titleOf(it)));
    { const song = !!it && kind(it) === 'song'; $('itToPlan').classList.toggle('hide', !song); $('itToPlan').textContent = song && inPlan(it.id) ? 'In the Playlist ✓' : '+ Playlist'; $('itToPlan').disabled = !song; }
    $('itEdit').innerHTML = ui.edit ? 'Done editing <kbd>Ctrl+E</kbd>' : 'Edit <kbd>Ctrl+E</kbd>'; $('itEdit').classList.toggle('on', ui.edit); $('itEdit').disabled = !it;
    const ss = slides(it);
    $('arrow').innerHTML = it && k === 'song' && !ui.edit ? it.arr.map((sid, ai) => { const sec = it.sections.find((x) => x.id === sid); const first = ss.findIndex((x) => x.ai === ai); return sec ? `<button data-first="${first}" data-ai="${ai}" class="${sec.type}" ${first < 0 ? 'disabled' : ''}>${e(sec.label)}</button>` : ''; }).join('') : '';
    $('arrow').classList.toggle('hide', !$('arrow').innerHTML);
    $('grid').classList.toggle('hide', ui.edit); $('editor').classList.toggle('hide', !ui.edit);
    if (ui.edit) renderEditor(it); else renderGrid(it, ss);
  }
  function renderGrid(it, ss) {
    if (!it) { $('grid').innerHTML = '<div class="empty">Choose a song, reading or announcement from the left.</div>'; return; }
    $('grid').innerHTML = ss.map((sl, i) => `<div class="th" data-i="${i}" title="Click to show on screen">${thumbHTML(sl)}<div class="lb"><span class="k">${i + 1}</span><b>${e(sl.label)}</b>${sl.locked ? '<span class="lk" title="Edited slide">✎</span>' : ''}${sl.kind === 'lyrics' || sl.kind === 'bible' ? `<button class="sm ic" data-ed="${i}" title="Edit this slide">✎</button>` : ''}</div></div>`).join('') || '<div class="empty">No slides yet. Click Edit to add lyrics, pages or verses.</div>';
    fitThumbs($('grid')); markLive();
  }
  $('grid').addEventListener('click', (ev) => {
    const ed = ev.target.closest('[data-ed]'); if (ed) { editSlide(+ed.dataset.ed); return; }
    const th = ev.target.closest('.th'); if (th) goLive(ui.sel, +th.dataset.i);
  });
  $('arrow').onclick = (ev) => { const b = ev.target.closest('[data-first]'); if (b && +b.dataset.first >= 0) goLive(ui.sel, +b.dataset.first); };
  $('itToPlan').onclick = () => { const it = item(ui.sel); if (!it) return; if (inPlan(it.id)) { const p = plan(); p.items = p.items.filter((x) => x !== it.id); } else addToPlan(it.id); dirty(); renderPlan(); renderCenter(); renderLib(); pushLive(); };
  function toggleEdit() { if (!item(ui.sel)) return; ui.edit = !ui.edit; renderCenter(); if (!ui.edit) { renderPlan(); renderLib(); pushLive(); } }
  $('itEdit').onclick = toggleEdit;

  function editSlide(i) {
    const it = item(ui.sel); const sl = slides(it)[i]; if (!sl) return;
    if (sl.kind === 'bible') {
      const v = it.verses[i];
      dialog(`<h2>Edit ${e(v.n)}</h2><p class="small mute" style="margin:0">Shorten or adjust the text shown on screen. The Bible itself is not changed.</p>${v.t.map((t, k) => `<div><label>${e(it.vers[k] || 'Text')}</label><textarea data-k="${k}" rows="4" class="dev">${e(t)}</textarea></div>`).join('')}<div class="row"><button class="pri" id="esOk">Save</button><span class="sp"></span><button id="esX">Cancel</button></div>`, (d) => {
        $('esX').onclick = closeDlg; $('esOk').onclick = () => { d.querySelectorAll('[data-k]').forEach((a) => (v.t[+a.dataset.k] = a.value.trim())); dirty(); closeDlg(); renderCenter(); pushLive(); };
      });
      return;
    }
    const cols = (k) => sl.lines.map((l) => l[k]).join('\n');
    dialog(`<h2>Edit slide ${i + 1} · ${e(sl.label)}</h2><p class="small mute" style="margin:0">One line per row. Saving locks this slide so your wording stays even when the song is regenerated.</p>
      <div class="g3"><div><label>Nepali</label><textarea id="esNp" rows="5" class="dev">${e(cols('np'))}</textarea></div><div><label>Romanized</label><textarea id="esRo" rows="5" class="ro">${e(cols('ro'))}</textarea></div><div><label>English</label><textarea id="esEn" rows="5">${e(cols('en'))}</textarea></div></div>
      <div class="row"><button class="pri" id="esOk">Save and lock</button><button id="esUn" ${sl.locked ? '' : 'disabled'}>Unlock (use song text)</button><span class="sp"></span><button id="esX">Cancel</button></div>`, () => {
      $('esX').onclick = closeDlg;
      $('esOk').onclick = () => { const c = ['esNp', 'esRo', 'esEn'].map((id) => $(id).value.split('\n')); const n = Math.max(...c.map((a) => a.length)); it.locks ||= {}; it.locks[sl.key] = { lines: Array.from({ length: n }, (_, j) => ({ np: (c[0][j] || '').trim(), ro: (c[1][j] || '').trim(), en: (c[2][j] || '').trim() })).filter((l) => l.np || l.ro || l.en) }; dirty(); closeDlg(); renderCenter(); pushLive(); };
      $('esUn').onclick = () => { delete it.locks[sl.key]; dirty(); closeDlg(); renderCenter(); pushLive(); };
    });
  }

  const TYPES = ['verse', 'chorus', 'pre_chorus', 'bridge', 'vamp', 'ending'];
  function renderEditor(it) {
    const ed = $('editor'); if (!it) { ed.innerHTML = ''; return; } const k = kind(it);
    const head = (extra) => `<div class="row">${extra || ''}<span class="sp"></span><button class="sm" id="edDup">Duplicate</button><button class="sm danger" id="edDel">Delete</button></div>`;
    if (k === 'song') {
      ed.innerHTML = head(`<button class="sm ${it.fav ? 'on' : ''}" id="edFav">${it.fav ? '★ Favourite' : '☆ Favourite'}</button>${it.sections.some((s) => s.lines.some((l) => R.isDev(l.np))) ? '<button class="sm" id="edRo" title="Write a Romanized line under every Nepali line that has none (Romanize tab spelling)">Fill Romanized from Nepali</button>' : ''}`) + `
      ${it.sample ? '<div class="small mute">Sample song written for ROHI.</div>' : ''}
      <div class="g3"><div><label>Title (Nepali)</label><input data-f="tNp" class="dev" value="${e(it.tNp)}"></div><div><label>Title (Romanized)</label><input data-f="tRo" class="ro" value="${e(it.tRo)}"></div><div><label>Title (English)</label><input data-f="tEn" value="${e(it.tEn)}"></div></div>
      <div class="g3" style="grid-template-columns:repeat(5,minmax(0,1fr))"><div><label>Number</label><input data-f="num" value="${e(it.num)}"></div><div style="grid-column:span 2"><label>Category</label><select data-f="cat">${catOpts(it.cat)}</select></div><div><label>Key</label><input data-f="key" value="${e(it.key)}"></div><div><label>Lines per slide</label><select data-f="per"><option value="">Default (${S().per})</option>${[1, 2, 3, 4, 5, 6].map((n) => `<option ${it.per === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <div class="g2"><div><label>Tags (comma separated)</label><input data-f="tags" value="${e((it.tags || []).join(', '))}"></div><div><label>Source or licence note</label><input data-f="src" value="${e(it.src)}"></div></div>
      <div><div class="row" style="margin-bottom:6px"><b>Arrangement</b><span class="small mute">· the order sung; a chorus can repeat while stored once</span></div><div class="arrbox">${it.arr.map((sid, i) => { const s = it.sections.find((x) => x.id === sid); return `<span class="chip">${e(s ? s.label : '?')}<button data-am="${i}" data-d="-1" title="Earlier">‹</button><button data-am="${i}" data-d="1" title="Later">›</button><button data-ar="${i}" title="Remove">×</button></span>`; }).join('') || '<span class="small mute">Empty: use “+ Arrangement” on a section.</span>'}</div></div>
      <div class="row"><b>Sections</b><span class="small mute">· line N in each language belongs together</span><span class="sp"></span><button class="sm" id="edAddSec">+ Section</button></div>
      ${it.sections.map((s) => `<div class="sec" data-sid="${e(s.id)}"><div class="sech"><select data-sf="type">${TYPES.map((t) => `<option value="${t}" ${s.type === t ? 'selected' : ''}>${t.replace('_', '-')}</option>`).join('')}</select><input data-sf="label" value="${e(s.label)}" aria-label="Section label"><label class="row small" style="margin:0">Repeat ×<input data-sf="rep" value="${s.rep || 1}" style="width:48px"></label><button class="sm" data-add>+ Arrangement</button><button class="sm danger" data-rms>Delete</button></div>
        <div class="g3">${[['np', 'Nepali', 'dev'], ['ro', 'Romanized', 'ro'], ['en', 'English', '']].map(([l, t, c]) => `<div><label>${t}</label><textarea data-lang="${l}" class="${c}" rows="4">${e(s.lines.map((x) => x[l]).join('\n'))}</textarea></div>`).join('')}</div></div>`).join('')}`;
    } else if (k === 'text') {
      ed.innerHTML = head() + `<div class="g3"><div><label>Name</label><input data-f="title" value="${e(it.title)}"></div><div><label>Advance automatically</label><select data-f="auto">${[0, 5, 8, 10, 15, 20, 30].map((n) => `<option value="${n}" ${+it.auto === n ? 'selected' : ''}>${n ? 'Every ' + n + ' s' : 'Off'}</option>`).join('')}</select></div><div><label>&nbsp;</label><label class="row" style="margin:0"><input type="checkbox" data-f="loop" ${it.loop ? 'checked' : ''}> Loop back to the first page</label></div></div>
      <div class="row"><b>Pages</b><span class="sp"></span><button class="sm" id="edAddPage">+ Page</button></div>
      ${it.pages.map((p, i) => `<div class="sec" data-pg="${i}"><div class="sech"><b>Page ${i + 1}</b><span class="sp"></span><button class="sm" data-pm="-1" ${i ? '' : 'disabled'}>↑</button><button class="sm" data-pm="1" ${i < it.pages.length - 1 ? '' : 'disabled'}>↓</button><button class="sm danger" data-prm ${it.pages.length > 1 ? '' : 'disabled'}>Delete</button></div><div class="stack" style="gap:6px"><input data-pf="title" value="${e(p.title)}" placeholder="Heading"><textarea data-pf="body" rows="3" placeholder="Text">${e(p.body)}</textarea></div></div>`).join('')}`;
    } else if (k === 'bible') {
      ed.innerHTML = head() + `<div class="g2"><div><label>Name</label><input data-f="title" value="${e(it.title)}"></div><div><label>Versions</label><input value="${e((it.vers || []).join(' / '))}" disabled></div></div><div class="small mute">${e(it.lic || '')}</div>
      ${it.verses.map((v, i) => `<div class="sec" data-vi="${i}"><div class="sech"><b>${e(v.n)}</b><span class="sp"></span><button class="sm" data-ved="${i}">Edit text</button><button class="sm danger" data-vrm ${it.verses.length > 1 ? '' : 'disabled'}>Remove verse</button></div>${v.t.map((t, k2) => `<div class="${R.isDev(t) ? 'dev' : ''} ${k2 ? 'mute' : ''}" style="margin-top:4px">${e(t)}</div>`).join('')}</div>`).join('')}`;
    } else {
      const m = it.media || {};
      ed.innerHTML = head() + `<div class="g2"><div><label>Name</label><input data-f="title" value="${e(it.title)}"></div><div><label>File</label><input value="${e(m.name)}" disabled></div></div>
      <div class="row"><label class="row" style="margin:0"><input type="checkbox" data-mf="mute" ${m.mute ? 'checked' : ''}> Mute sound</label><label class="row" style="margin:0"><input type="checkbox" data-mf="loop" ${m.loop ? 'checked' : ''}> Loop video</label></div>
      <div class="th" style="max-width:520px">${thumbHTML(slides(it)[0])}</div>`;
    }
  }
  const ed = $('editor');
  ed.addEventListener('input', (ev) => {
    const it = item(ui.sel); if (!it) return; const t = ev.target;
    if (t.dataset.f) {
      const f = t.dataset.f;
      if (f === 'tags') it.tags = t.value.split(',').map((x) => x.trim()).filter(Boolean);
      else if (f === 'per') { if (t.value) it.per = +t.value; else delete it.per; }
      else if (f === 'auto') { it.auto = +t.value; scheduleAuto(); }
      else if (f === 'loop') it.loop = t.checked;
      else it[f] = t.value;
      if (/^t/.test(f) || f === 'title') { $('itTitle').textContent = titleOf(it); }
    }
    if (t.dataset.mf) { it.media[t.dataset.mf] = t.checked; }
    const sec = t.closest('.sec');
    if (sec && sec.dataset.sid) {
      const s = it.sections.find((x) => x.id === sec.dataset.sid);
      if (t.dataset.sf) { s[t.dataset.sf] = t.dataset.sf === 'rep' ? Math.max(1, parseInt(t.value) || 1) : t.value; if (t.dataset.sf === 'label') { const y = ed.scrollTop; const pos = t.selectionStart; renderEditor(it); ed.scrollTop = y; const nt = ed.querySelector(`[data-sid="${CSS.escape(s.id)}"] [data-sf="label"]`); nt.focus(); nt.setSelectionRange(pos, pos); } }
      if (t.dataset.lang) { const c = {}; sec.querySelectorAll('textarea').forEach((a) => (c[a.dataset.lang] = a.value.replace(/\s+$/, '').split('\n'))); const n = Math.max(c.np.length, c.ro.length, c.en.length); s.lines = Array.from({ length: n }, (_, i) => ({ np: (c.np[i] || '').trim(), ro: (c.ro[i] || '').trim(), en: (c.en[i] || '').trim() })).filter((l) => l.np || l.ro || l.en); }
    }
    if (sec && sec.dataset.pg != null && t.dataset.pf) it.pages[+sec.dataset.pg][t.dataset.pf] = t.value;
    dirty(); if (ui.live?.id === it.id) pushLive();
  });
  ed.addEventListener('change', (ev) => { if (ev.target.matches('select,input[type=checkbox]')) ed.dispatchEvent(new Event('input', { bubbles: true })) && 0; });
  ed.addEventListener('click', (ev) => {
    const it = item(ui.sel); if (!it) return; const b = ev.target.closest('button'); if (!b) return;
    const sec = b.closest('.sec'); const sid = sec?.dataset.sid;
    if (b.id === 'edFav') it.fav = !it.fav;
    else if (b.id === 'edRo') {
      const snap = { sections: structuredClone(it.sections), tRo: it.tRo }; const n = fillRo(it);
      if (!n && snap.tRo === it.tRo) { toast('Every Nepali line already has a Romanized line'); return; }
      const old = bothLangs(); if (old) renderRight();
      toast(`Filled ${n} Romanized line${n === 1 ? '' : 's'}${langsNote(old)}`, () => { it.sections = snap.sections; it.tRo = snap.tRo; if (old) Object.assign(S().theme.langs, old); });
    }
    else if (b.id === 'edDup') { const c = structuredClone(it); c.id = R.uid(); if (c.kind) c.title = (c.title || '') + ' (copy)'; else { c.num = ''; c.tRo = (c.tRo || titleOf(it)) + ' (copy)'; c.times = 0; c.last = 0; delete c.sample; } (it.kind ? lib.items : lib.songs).push(c); ui.sel = c.id; toast('Duplicated'); }
    else if (b.id === 'edDel') {
      const arr = it.kind ? lib.items : lib.songs; const i = arr.indexOf(it); const snap = structuredClone(lib.plans);
      arr.splice(i, 1); removeItemEverywhere(it.id); if (ui.live?.id === it.id) ui.live = null; ui.sel = plan().items[0] || lib.songs[0]?.id; ui.edit = false;
      toast('Deleted ' + titleOf(it), () => { arr.splice(i, 0, it); lib.plans = snap; ui.sel = it.id; });
    }
    else if (b.id === 'edAddSec') { const n = it.sections.filter((x) => x.type === 'verse').length + 1; const s = { id: R.uid(), type: 'verse', label: 'Verse ' + n, rep: 1, lines: [] }; it.sections.push(s); it.arr.push(s.id); }
    else if (b.hasAttribute('data-add')) it.arr.push(sid);
    else if (b.hasAttribute('data-rms')) { it.sections = it.sections.filter((x) => x.id !== sid); it.arr = it.arr.filter((x) => x !== sid); }
    else if (b.dataset.ar != null) it.arr.splice(+b.dataset.ar, 1);
    else if (b.dataset.am != null) { const i = +b.dataset.am, j = i + +b.dataset.d; if (j < 0 || j >= it.arr.length) return; [it.arr[i], it.arr[j]] = [it.arr[j], it.arr[i]]; }
    else if (b.id === 'edAddPage') it.pages.push({ title: '', body: '' });
    else if (b.dataset.pm != null) { const i = +sec.dataset.pg, j = i + +b.dataset.pm; [it.pages[i], it.pages[j]] = [it.pages[j], it.pages[i]]; }
    else if (b.hasAttribute('data-prm')) it.pages.splice(+sec.dataset.pg, 1);
    else if (b.dataset.ved != null) { editSlide(+b.dataset.ved); return; }
    else if (b.hasAttribute('data-vrm')) it.verses.splice(+sec.dataset.vi, 1);
    else return;
    dirty(); const y = ed.scrollTop; renderCenter(); ed.scrollTop = y; renderPlan(); renderLib(); pushLive();
  });

  /* ================= Bible ================= */
  let versions = [...B.BUILTIN];
  async function loadVersionList() { try { const imp = await (await fetch('/api/bibles')).json(); versions = [...B.BUILTIN, ...imp]; } catch { versions = [...B.BUILTIN]; } }
  const vById = (id) => versions.find((v) => v.id === id);
  const bcache = {}, bload = {};
  function loadV(id) {
    if (bcache[id]) return Promise.resolve(bcache[id]); if (bload[id]) return bload[id];
    const v = vById(id) || { ab: id };
    bload[id] = (async () => {
      const r = await fetch('/bible/' + id + '.json'); if (!r.ok) throw new Error('could not open ' + v.ab);
      const rd = r.body.getReader(); const parts = []; let got = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; $('bStat').textContent = 'Opening ' + v.ab + '… ' + (got / 1048576).toFixed(1) + ' MB'; }
      const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
      return (bcache[id] = JSON.parse(new TextDecoder().decode(all)));
    })();
    bload[id].catch(() => delete bload[id]); return bload[id];
  }
  const bs = () => S().bible;
  const activeVers = () => bs().vers.filter((x, i) => x && vById(x) && bs().vers.indexOf(x) === i);
  async function renderBible() {
    if (ui.lt !== 'bible') return;
    const opts = (sel, none) => (none ? '<option value="">None</option>' : '') + versions.map((v) => `<option value="${e(v.id)}" ${v.id === sel ? 'selected' : ''}>${e(v.ab)} · ${e(v.name)}</option>`).join('');
    if (!vById(bs().vers[0])) bs().vers[0] = 'npiulb';
    $('bv0').innerHTML = opts(bs().vers[0]); $('bv1').innerHTML = opts(bs().vers[1], true); $('bv2').innerHTML = opts(bs().vers[2], true);
    const q = $('bBookQ').value.trim(); const qk = R.norm(B.D2A(q));
    $('bBooks').innerHTML = B.EN.map((n, i) => (!q || R.norm(n).includes(qk) || B.NP[i].includes(q) || B.ALIAS[i].some((a) => a.startsWith(qk.replace(/ /g, ''))) ? (!q && (i === 0 || i === 39) ? `<div class="bgrp">${i ? 'New Testament · नयाँ करार' : 'Old Testament · पुरानो करार'}</div>` : '') + `<button data-b="${i}" class="${i === bs().bk ? 'on' : ''}" title="${e(n)} · ${e(B.NP[i])}"><span>${e(n)}</span><small>${e(B.NP[i])}</small></button>` : '')).join('') || '<div class="empty">No book matches.</div>';
    $('bBookL').textContent = B.EN[bs().bk]; $('bBookBtn').title = B.EN[bs().bk] + ' · ' + B.NP[bs().bk] + ' (choose a book)'; $('bChapL').textContent = bs().bc; bViews();
    $('bLic').textContent = activeVers().map((id) => vById(id).lic).filter(Boolean).join(' · ');
    let data; try { data = await Promise.all(activeVers().map(loadV)); } catch (err) { $('bStat').textContent = 'Could not open the Bible: ' + err.message; return; }
    const A = data[0]; const chs = A[bs().bk] || []; bs().bc = Math.min(Math.max(1, bs().bc), chs.length || 1); bCount = chs.length;
    $('bChapL').textContent = bs().bc; $('bPrev').disabled = bs().bk === 0 && bs().bc === 1; $('bNext').disabled = bs().bk === 65 && bs().bc >= chs.length;
    $('bChaps').innerHTML = `<div class="bgrp">${e(B.EN[bs().bk])} · ${e(B.NP[bs().bk])} · ${chs.length} chapters</div>` + chs.map((_, i) => `<button data-c="${i + 1}" class="${i + 1 === bs().bc ? 'on' : ''}">${i + 1}</button>`).join('');
    const vs = chs[bs().bc - 1] || [];
    $('bStat').innerHTML = `<b>${e(B.EN[bs().bk])} ${bs().bc} · ${e(B.NP[bs().bk])} ${B.A2D(bs().bc)}</b> · ` + (ui.bSel.size ? ui.bSel.size + ' verse' + (ui.bSel.size > 1 ? 's' : '') + ' selected' : 'tap a verse to pick it');
    $('bVerses').innerHTML = vs.map((t, i) => { const others = data.slice(1).map((d) => d[bs().bk]?.[bs().bc - 1]?.[i] || '').filter(Boolean); return t || others.length ? `<button class="vs ${ui.bSel.has(i + 1) ? 'sel' : ''} ${ui.bHit === i + 1 ? 'hit' : ''}" data-v="${i + 1}"><small>${i + 1}</small><span class="${R.isDev(t) ? 'dev' : ''}">${e(t)}${others.map((o) => `<em class="${R.isDev(o) ? 'dev' : ''}">${e(o)}</em>`).join('')}</span></button>` : ''; }).join('');
    keepInView($('bVerses'), $('bVerses').querySelector('.hit') || $('bVerses').querySelector('.sel'));
    if (ui.bView === 'chaps') keepInView($('bChaps'), $('bChaps').querySelector('.on'));
    $('bAdd').disabled = $('bShow').disabled = !ui.bSel.size;
  }
  let bCount = 0; ui.bView = 'verses';
  // scroll a list so an item shows, without scrolling the panels around it (scrollIntoView moved the whole left side)
  function keepInView(list, el) { if (!list || !el || !list.clientHeight) return; const d = el.getBoundingClientRect().top - list.getBoundingClientRect().top; if (d < 0 || d + el.offsetHeight > list.clientHeight) list.scrollTop += d - 8; }
  function bViews() { // one thing at a time in the big area: books, chapters, verses or search results
    const v = ui.bView; $('bPickBooks').hidden = v !== 'books'; $('bChaps').hidden = v !== 'chaps'; $('bHits').hidden = v !== 'hits'; $('bVerses').hidden = $('bStat').hidden = v !== 'verses';
    $('bBookBtn').classList.toggle('on', v === 'books'); $('bChapBtn').classList.toggle('on', v === 'chaps');
    if (v === 'books') keepInView($('bBooks'), $('bBooks').querySelector('.on'));
  }
  const bView = (v) => { ui.bView = ui.bView === v ? 'verses' : v; renderBible(); if (ui.bView === 'books' && !matchMedia('(pointer:coarse)').matches) $('bBookQ').focus(); };
  $('bBookBtn').onclick = () => bView('books'); $('bChapBtn').onclick = () => bView('chaps');
  const bStep = (d) => { let k = bs().bk, c = bs().bc + d; if (c < 1) { if (k === 0) return; k--; c = 999; } else if (c > bCount) { if (k === 65) return; k++; c = 1; } bs().bk = k; bs().bc = c; ui.bSel.clear(); ui.bHit = 0; ui.bView = 'verses'; dirty(); renderBible().then(() => { $('bVerses').scrollTop = 0; }); };
  $('bPrev').onclick = () => bStep(-1); $('bNext').onclick = () => bStep(1);
  const setVer = (k) => (ev) => { bs().vers[k] = ev.target.value; if (k === 0) ui.bSel.clear(); dirty(); renderBible(); };
  $('bv0').onchange = setVer(0); $('bv1').onchange = setVer(1); $('bv2').onchange = setVer(2);
  $('bBookQ').oninput = () => renderBible();
  $('bBooks').onclick = (ev) => { const b = ev.target.closest('[data-b]'); if (!b) return; bs().bk = +b.dataset.b; bs().bc = 1; ui.bSel.clear(); ui.bHit = 0; ui.bView = 'chaps'; $('bBookQ').value = ''; dirty(); renderBible(); }; // a book, then its chapters
  $('bBookQ').onkeydown = (ev) => { if (ev.key === 'Enter') { const b = $('bBooks').querySelector('[data-b]'); if (b) b.click(); } };
  $('bChaps').onclick = (ev) => { const b = ev.target.closest('[data-c]'); if (!b) return; bs().bc = +b.dataset.c; ui.bSel.clear(); ui.bHit = 0; ui.bView = 'verses'; dirty(); renderBible().then(() => { $('bVerses').scrollTop = 0; }); };
  const goRef = () => { const r = B.parseRef($('bRef').value); if (!r) { $('bStat').textContent = 'Could not read that reference. Try “John 3:16-18”, “Ps 23” or “यूहन्ना ३:१६”.'; return; } bs().bk = r.b; bs().bc = r.c; ui.bSel = new Set(); if (r.v1) for (let v = r.v1; v <= Math.max(r.v1, r.v2); v++) ui.bSel.add(v); ui.bHit = r.v1 || 0; ui.bView = 'verses'; $('bBookQ').value = ''; dirty(); renderBible(); };
  $('bGo').onclick = goRef; $('bRef').onkeydown = (ev) => { if (ev.key === 'Enter') goRef(); };
  $('bVerses').onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; if (ev.shiftKey && ui.bLast) { for (let i = Math.min(ui.bLast, v); i <= Math.max(ui.bLast, v); i++) ui.bSel.add(i); } else ui.bSel.has(v) ? ui.bSel.delete(v) : ui.bSel.add(v); ui.bLast = v; ui.bHit = 0; renderBible(); };
  $('bVerses').ondblclick = (ev) => { const b = ev.target.closest('[data-v]'); if (b) { ui.bSel = new Set([+b.dataset.v]); makeScripture(true); } };
  $('bClear').onclick = () => { ui.bSel.clear(); ui.bHit = 0; renderBible(); };
  async function makeScripture(live, quiet) {
    if (!ui.bSel.size) return; const vs = [...ui.bSel].sort((a, b) => a - b); const ids = activeVers(); const bk = bs().bk, bc = bs().bc; const r = B.range(vs);
    let d; try { d = await Promise.all(ids.map(loadV)); } catch (err) { toast('Could not open the Bible: ' + err.message); return; } // a version chosen a moment ago may still be opening
    const title = `${B.EN[bk]} ${bc}:${r}`;
    voice.ctx = { b: bk, c: bc, v: vs[vs.length - 1], at: Date.now() }; // so “verse 17” or “next verse” follows on
    // the same verses in the same versions are already in the Library: use them again instead of adding a copy
    const old = lib.items.find((x) => x.kind === 'bible' && x.title === title && (x.ids || []).join() === ids.join());
    if (old && live && ui.live && ui.live.id === old.id && ui.live.i === 0) { renderBible(); return; } // already on screen
    const it = old || { id: R.uid(), kind: 'bible', title, refNp: `${B.NP[bk]} ${B.A2D(bc + ':' + r)}`, ids, vers: ids.map((id) => vById(id).ab), lic: ids.map((id) => vById(id).lic).filter(Boolean).join(' · '),
      verses: vs.map((v) => ({ n: `${B.EN[bk]} ${bc}:${v}`, np: `${B.NP[bk]} ${B.A2D(bc + ':' + v)}`, t: d.map((x) => x[bk]?.[bc - 1]?.[v - 1] || '') })) };
    if (!old) lib.items.push(it);
    dirty(); ui.sel = it.id; ui.edit = false; renderCenter(); renderBible();
    if (live) goLive(it.id, 0); else pushLive();
    if (!quiet) toast((live ? 'Showing ' : old ? 'Already in Library → Bible verses: ' : 'Saved in Library → Bible verses: ') + it.title);
  }
  $('bAdd').onclick = () => makeScripture(false); $('bShow').onclick = () => makeScripture(true);
  const bFind = async () => {
    const q = $('bQ').value.trim().toLowerCase(); if (q.length < 2) { $('bHits').innerHTML = ''; if (ui.bView === 'hits') { ui.bView = 'verses'; bViews(); } return; }
    const back = `<div class="bhits-h"><span>Verses with “${e(q)}”</span><button class="sm" data-back>‹ Back to ${e(B.EN[bs().bk])} ${bs().bc}</button></div>`;
    ui.bView = 'hits'; bViews(); $('bHits').scrollTop = 0; $('bHits').innerHTML = back + '<div class="empty">Searching…</div>';
    const all = await Promise.all(activeVers().map(loadV)); const hits = [];
    outer: for (let b = 0; b < 66; b++) { const n = Math.max(...all.map((A) => (A[b] || []).length)); for (let c = 0; c < n; c++) { const m = Math.max(...all.map((A) => (A[b]?.[c] || []).length)); for (let v = 0; v < m; v++) { const t = all.map((A) => A[b]?.[c]?.[v] || '').find((x) => x.toLowerCase().includes(q)); if (t) { hits.push([b, c + 1, v + 1, t]); if (hits.length >= 200) break outer; } } } }
    $('bHits').innerHTML = back + (hits.length ? hits.map(([b, c, v, t]) => `<button class="vs" data-h="${b},${c},${v}"><small></small><span><b>${e(B.EN[b])} ${c}:${v}</b> <span class="${R.isDev(t) ? 'dev' : ''}">${e(t.slice(0, 110))}</span></span></button>`).join('') + (hits.length >= 200 ? '<div class="empty">First 200 matches shown.</div>' : '') : `<div class="empty">No verse contains “${e(q)}”.</div>`);
  };
  $('bFind').onclick = bFind; $('bQ').onkeydown = (ev) => { if (ev.key === 'Enter') bFind(); };
  $('bHits').onclick = (ev) => { if (ev.target.closest('[data-back]')) { ui.bView = 'verses'; renderBible(); return; } const b = ev.target.closest('[data-h]'); if (!b) return; const [k, c, v] = b.dataset.h.split(',').map(Number); bs().bk = k; bs().bc = c; ui.bSel = new Set([v]); ui.bHit = v; ui.bView = 'verses'; dirty(); renderBible(); };
  /* ================= Voice: the preacher says a verse, ROHI shows it =================
     Words come from Claude's dictation (Claude link), from Whisper running on this computer (desktop app, and the
     website's "On this computer"), or from the browser's own speech service (the website's "Browser speech"). */
  const V = R.Voice; const WEB = !!window.ROHI_WEB;
  const SR = SITE ? window.SpeechRecognition || window.webkitSpeechRecognition || null : null;
  // which engine listens: dictation (Claude link) · whisper (desktop; website, on this computer) · browser (website)
  const vEng = () => (!SITE ? (WEB ? 'dictation' : 'whisper') : LS('vEngine') === 'whisper' || !SR ? 'whisper' : 'browser');
  const voice = { on: false, engine: '', ctx: null, lastKey: '', lastAt: 0, words: [], wordsAt: 0, heard: '', partial: '', msg: '' };
  if (LS('vAuto') == null) LS('vAuto', true);
  // Claude's dictation (web link) hears one language at a time and has no Nepali: Nepali preaching goes through its
  // Hindi dictation, which writes the same Devanagari letters. So the link offers नेपाली and English, Nepali first.
  // The browser's speech also hears one language at a time; only Whisper offers "Nepali + English".
  const oneLang = () => vEng() !== 'whisper';
  const vLang = () => { const l = LS('vLang') || ''; return oneLang() && !l ? 'ne' : l; };
  const LANG_NAME = { ne: 'Nepali', en: 'English', '': 'Nepali + English' };
  const vBoth = $('vLang').querySelector('option[value=""]');
  if (SITE && !SR) $('vEngine').options[0].textContent = 'Browser speech · not in this browser';
  const vSetState = (txt, cls) => { $('vState').textContent = txt; $('vDot').className = 'vdot ' + (cls || ''); };
  function vLast(html) { $('vLast').innerHTML = html; }
  function renderVoice() {
    const on = voice.on; $('vBtn').classList.toggle('on', on); $('vBtn').setAttribute('aria-pressed', String(on)); $('vBtn').title = on ? 'Stop listening' : voice.noDict || 'Voice: listen for Bible verses (Nepali and English) and show them';
    $('vBtn').querySelector('span').textContent = on ? ' Stop' : ' Voice';
    $('pVoice').hidden = !on; $('pVoice').classList.toggle('on', on);
    const eng = vEng();
    $('vEngRow').hidden = !SITE; if (SITE) { $('vEngine').value = eng; $('vEngine').options[0].disabled = !SR; }
    if (oneLang()) vBoth.remove(); else if (!vBoth.parentNode) $('vLang').prepend(vBoth);
    $('vLang').value = vLang(); $('vAuto').checked = !!LS('vAuto');
    $('vMicRow').hidden = $('vModelRow').hidden = eng !== 'whisper';
    $('vModel').value = LS('vModel') || 'small';
    $('vHint').textContent = eng === 'dictation'
      ? 'On this link Voice uses Claude’s dictation (Chrome or Edge on a computer or Android phone, or the Claude desktop app). It hears one language at a time, so choose the preacher’s language. Claude has no Nepali dictation yet, so नेपाली listens with its Hindi dictation, which writes Nepali words in Devanagari. The ROHI app for Mac and Windows hears Nepali and English together.'
      : eng === 'browser'
      ? 'Browser speech turns the preacher’s words into text with the browser’s own online speech service (Google’s in Chrome, Microsoft’s in Edge), so it needs the internet and hears one language at a time: choose the preacher’s language. Safari may hear English only. “On this computer” works in any up-to-date browser, sends no sound anywhere and hears Nepali and English together; its speech model downloads once (Standard about 240 MB, Fast about 80 MB).'
      : SITE
      ? 'If the preacher speaks one language, choose it: “Nepali + English” listens twice when it is not sure, so it is slower. Nepali verses it is not sure of come as “Did you mean” buttons. The speech model downloads once into this browser from Hugging Face (Standard about 240 MB, Fast about 80 MB); after that nothing you say leaves this computer. A recent laptop or desktop works best.'
      : 'If the preacher speaks one language, choose it: “Nepali + English” listens twice when it is not sure, so it is slower. Nepali verses it is not sure of come as “Did you mean” buttons. The speech model is downloaded once (Standard about 240 MB, Fast about 80 MB), then works without internet; nothing you say leaves this computer.';
  }
  const showBar = (opts) => { $('vBar').hidden = false; if (opts) { $('vOpts').hidden = false; $('vSetBtn').setAttribute('aria-expanded', 'true'); } };
  $('vSetBtn').onclick = () => { const open = $('vBar').hidden || $('vOpts').hidden; $('vBar').hidden = false; $('vOpts').hidden = !open; $('vSetBtn').setAttribute('aria-expanded', String(open)); if (open && vEng() === 'whisper') vFillMics(); renderVoice(); };
  $('vClose').onclick = () => { if (voice.on) voiceStop(); $('vBar').hidden = true; };
  $('pVoice').onclick = () => voiceStop();
  $('vAuto').onchange = (ev) => LS('vAuto', ev.target.checked);
  $('vLang').onchange = (ev) => { LS('vLang', ev.target.value); if (voice.on && voice.engine === 'dictation') { dictStop(); dictStart(); } if (voice.on && voice.engine === 'browser') srRestart(); renderVoice(); };
  $('vEngine').onchange = (ev) => { const pick = ev.target.value, was = voice.on; if (was) voiceStop(true); LS('vEngine', pick); renderVoice(); if (was) voiceStart(); else if (vEng() === 'whisper') vFillMics(); };
  $('vModel').onchange = (ev) => { LS('vModel', ev.target.value); if (voice.on && voice.engine === 'whisper') wLoad(); };
  $('vMic').onchange = (ev) => { LS('vMic', ev.target.value); if (voice.on && voice.engine === 'whisper') { micStop(); micStart(); } };
  $('vBtn').onclick = () => { if (voice.on) voiceStop(); else voiceStart(); };

  // what was heard: show it, read references from it, or look for the verse being quoted
  function heardText() { const t = (voice.heard + (voice.partial ? ' ' + voice.partial : '')).trim(); $('vHeard').innerHTML = t ? '“' + e(t.length > 140 ? '…' + t.slice(-140) : t) + '”' : '<span class="mute">Say a verse, like “John 3:16” or “यूहन्ना अध्याय तीन पद सोह्र”.</span>'; }
  async function onHeard(text) {
    text = String(text || '').trim(); if (!text) return;
    voice.heard = (voice.heard + ' ' + text).trim().slice(-400); voice.partial = ''; heardText();
    const now = Date.now();
    if (now - voice.wordsAt > 15000) voice.words = []; voice.wordsAt = now;
    voice.words.push(...text.split(/\s+/)); voice.words = voice.words.slice(-30);
    const refs = V.parse(text, voice.ctx, now);
    const sure = refs.filter((r) => r.kind === 'verse' && !r.fuzzy);
    if (sure.length) { voice.words = []; return voiceShow(sure[sure.length - 1]); }
    const chap = refs.filter((r) => r.kind !== 'verse' && !r.fuzzy).pop();
    const guess = refs.filter((r) => r.fuzzy);
    // quoted words (the Bible versions are indexed in the background the first time, a second or two)
    const ids = activeVers(); let data = null; try { data = await Promise.all(ids.map(loadV)); } catch {}
    const m = data ? (ids.forEach((id, i) => V.ready(id) || V.prepare(id, data[i])), V.match(voice.words.join(' '), ids.map((id, i) => ({ id, data: data[i] })), { wait: false })) : [];
    if (m[0] && m[0].sure) { voice.words = []; return voiceShow({ b: m[0].b, c: m[0].c, v1: m[0].v, v2: m[0].v, quoted: true }); }
    if (guess.length) return suggest(guess.map((r) => ({ b: r.b, c: r.c, v: r.v1, v2: r.v2 })), 'Did you mean');
    if (chap) return openChapter(chap);
    if (m[0] && m[0].inOrder >= 4) suggest(m.map((x) => ({ b: x.b, c: x.c, v: x.v, v2: x.v })), 'Quoting');
  }
  const refLabel = (b, c, v1, v2) => `${B.NP[b]} ${B.A2D(c + (v1 ? ':' + v1 + (v2 && v2 !== v1 ? '–' + v2 : '') : ''))} · ${B.EN[b]} ${c}${v1 ? ':' + v1 + (v2 && v2 !== v1 ? '–' + v2 : '') : ''}`;
  function suggest(list, label) {
    const seen = new Set(); list = list.filter((x) => { const k = x.b + ':' + x.c + ':' + x.v; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3);
    $('vSug').hidden = !list.length;
    $('vSug').innerHTML = `<span class="mute">${e(label)}?</span> ` + list.map((x) => `<button class="sm" data-vs="${x.b},${x.c},${x.v || 0},${x.v2 || x.v || 0}">${e(refLabel(x.b, x.c, x.v, x.v2))}</button>`).join('');
  }
  $('vSug').onclick = (ev) => { const b = ev.target.closest('[data-vs]'); if (!b) return; const [k, c, v1, v2] = b.dataset.vs.split(',').map(Number); $('vSug').hidden = true; if (v1) voiceShow({ b: k, c, v1, v2, picked: true }); else openChapter({ b: k, c }); };
  async function bookData() { const ids = activeVers(); return (await loadV(ids[0])) || null; }
  async function openChapter(r) {
    let A; try { A = await bookData(); } catch { return; }
    if (!A[r.b] || !A[r.b][r.c - 1]) return;
    voice.ctx = { b: r.b, c: r.c, v: 0, at: Date.now() };
    bs().bk = r.b; bs().bc = r.c; ui.bSel = new Set(); ui.bHit = 0; ui.bView = 'verses'; dirty(); renderBible().then(() => { $('bVerses').scrollTop = 0; });
    vLast(`📖 Opened <b>${e(refLabel(r.b, r.c))}</b> <span class="mute">· say a verse to show it</span>`);
  }
  async function voiceShow(r) {
    let A; try { A = await bookData(); } catch { return; }
    const ch = A[r.b] && A[r.b][r.c - 1];
    if (!ch) { vLast(`<span class="warn">Heard ${e(B.EN[r.b])} ${r.c}${r.v1 ? ':' + r.v1 : ''}, but ${e(B.EN[r.b])} has ${(A[r.b] || []).length} chapters.</span>`); return; }
    if (r.v1 > ch.length) { vLast(`<span class="warn">Heard ${e(B.EN[r.b])} ${r.c}:${r.v1}, but that chapter has ${ch.length} verses.</span>`); return; }
    const v1 = r.v1, v2 = Math.min(Math.max(r.v2 || v1, v1), ch.length, v1 + 11);
    const key = `${r.b}:${r.c}:${v1}-${v2}`, now = Date.now();
    voice.ctx = { b: r.b, c: r.c, v: v2, at: now };
    if (!r.picked && key === voice.lastKey && now - voice.lastAt < 20000) return; // the preacher said it again
    voice.lastKey = key; voice.lastAt = now; $('vSug').hidden = true;
    bs().bk = r.b; bs().bc = r.c; ui.bSel = new Set(); for (let v = v1; v <= v2; v++) ui.bSel.add(v); ui.bHit = v1; ui.bView = 'verses'; dirty();
    const label = `<b>${e(refLabel(r.b, r.c, v1, v2))}</b>${r.quoted ? ' <span class="mute">(quoted)</span>' : ''}`;
    if (LS('vAuto')) { await makeScripture(true, true); vLast(`✓ ${label} <span class="ok">on screen</span>`); }
    else { renderBible(); vLast(`✓ ${label} <span class="mute">picked · press Show now</span>`); }
  }

  // ---- Claude's dictation (web link) ----
  let dict; // undefined while looking (Claude can take a minute to answer), null when this view does not offer it
  let dictAsked = false; // Voice was clicked before the answer came: say what happened once it does
  if (WEB && !SITE) (async () => {
    for (let i = 0; i < 300 && !(window.claude && typeof window.claude.use === 'function'); i++) await new Promise((r) => setTimeout(r, 100));
    try { dict = window.claude && typeof window.claude.use === 'function' ? (await window.claude.use('dictation')) || null : null; } catch { dict = null; }
    if (dictAsked && !voice.on) { dictAsked = false; showBar(); if (dict) vSetState('Ready · click 🎤 Voice to start listening.', ''); else vSetState(dictWhy(), 'off'); }
    if (!dict) { voice.noDict = dictWhy(); renderVoice(); return; }
    dict.onPartial(({ text }) => { voice.partial = text || ''; heardText(); });
    dict.onFinal(({ text }) => onHeard(text));
    dict.onState(({ state, reason }) => {
      if (voice.engine !== 'dictation') return;
      if (state === 'listening') { voice.on = true; voice.dictHeard = true; vSetState('Listening · ' + LANG_NAME[vLang()], 'on'); }
      else if (state === 'starting') vSetState('Starting…', 'wait');
      else if (state === 'finishing') vSetState('Finishing…', 'wait');
      else dictEnd(reason);
      renderVoice();
    });
  })();
  const DICT_END = {
    stopped: 'Voice is off', viewer_stopped: 'Voice is off',
    hidden: 'Paused while ROHI was hidden · click 🎤 Voice to listen again',
    time_limit: 'Listening stops after an hour · click 🎤 Voice to carry on',
    not_granted: 'Dictation is switched off for this page. Allow it in the page’s Permissions menu, then click 🎤 Voice.',
    dismissed: 'Click 🎤 Voice again and choose Allow.',
    unavailable: 'Claude’s dictation is not available for this account here. The ROHI app for Mac and Windows has its own Voice.',
    rate_limited: 'Dictation is busy · try again in a moment.',
    upstream_error: 'The microphone or speech service stopped · click 🎤 Voice to try again.',
  };
  // why listening ended (from onState or from start()'s rejection: the same words either way)
  function dictEnd(code) {
    voice.on = false; const lang = voice.dictLang;
    // the language was refused before anything was heard: offer the other one
    if (code === 'unavailable' && lang === 'ne' && !voice.dictHeard) { LS('vLang', 'en'); vSetState('Claude’s dictation here does not offer Hindi, which ROHI uses to hear Nepali on the link. Language is now English · click 🎤 Voice again. The ROHI app for Mac and Windows hears Nepali on the computer.', 'off'); }
    else if (code === 'unavailable' && lang === 'en' && !voice.dictHeard) { LS('vLang', 'ne'); vSetState('Claude’s dictation here does not offer English. Language is now नेपाली · click 🎤 Voice again.', 'off'); }
    else if (code === 'no_gesture') vSetState('Click 🎤 Voice to start listening.', 'off');
    else vSetState(DICT_END[code] || DICT_END.upstream_error, code === 'stopped' || code === 'viewer_stopped' ? '' : 'off');
    renderVoice();
  }
  function dictStart() { // straight from the click: nothing awaited before start()
    voice.engine = 'dictation'; const lang = vLang(); voice.dictLang = lang; voice.dictHeard = false;
    const tag = lang === 'ne' ? 'hi' : lang; // Nepali through Claude's Hindi dictation (see vLang)
    dict.start(tag ? { language: tag } : undefined).catch((err) => { const code = (err && err.code) || 'upstream_error'; if (code !== 'stopped') dictEnd(code); });
  }
  // why this view has no dictation, in words the operator can act on (the browser tells part of it; Claude does not say)
  const DICT_LANGS = new Set('am cs da de el en es fr he hi id it ja ko nl no nb nn pl pt ru sv sw th tr uk zh iw in'.split(' '));
  function dictWhy() {
    const ua = navigator.userAgent || '', tail = ' The ROHI app for Mac and Windows has its own Voice.';
    const bl = String(navigator.language || 'en').toLowerCase().split('-')[0];
    let langName = bl; try { langName = new Intl.DisplayNames(['en'], { type: 'language' }).of(bl) || bl; } catch {}
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Voice on the link does not work on iPhone or iPad. Open the link in Chrome or Edge on a computer, or in Chrome on an Android phone.' + tail;
    if (/Claude(Nest|Gov)?\//i.test(ua)) return 'This Claude app does not give its dictation to this page. Use the main window of the latest Claude desktop app, or open the link in Chrome or Edge.' + tail;
    if (/; wv\)|FBAN|FBAV|FB_IAB|Instagram|Viber|WhatsApp|Line\/|MicroMessenger|TikTok|Snapchat/.test(ua)) return 'This link is open inside another app (like Messenger, Viber or WhatsApp), where Voice cannot listen. Open the link in Chrome (menu ⋮ → Open in Chrome), then click 🎤 Voice.' + tail;
    if (/Firefox\//.test(ua) || (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua))) return 'This browser cannot give Claude’s dictation to pages. Open the link in Chrome or Edge.' + tail;
    if (!DICT_LANGS.has(bl)) return `Claude’s dictation does not start while the browser’s language is ${langName}. Put English at the top of the browser’s languages (Chrome: Settings → Languages; on Android, the phone’s language), reload this page, then click 🎤 Voice. Nepali preaching is still heard: choose नेपाली in ▾.` + tail;
    return 'Claude did not offer its dictation to this page here. It works in Chrome or Edge on a computer or Android phone, or the Claude desktop app’s main window, for people signed in to Claude in the same organisation as the page’s owner.' + tail;
  }
  function dictStop() { try { dict && dict.stop().catch(() => {}); } catch {} }

  // ---- the browser's own speech (website): Chrome and Edge send the sound to their online speech service ----
  // It stops by itself after a pause or a minute, so while Voice is on it is started again, waiting longer each
  // time it stops at once (another tab using it, no internet).
  let sr = null, srWant = false, srTries = 0, srNet = 0, srTimer = 0;
  function srHalt(msg) { srStop(); voice.on = false; vSetState(msg, 'off'); renderVoice(); }
  function srWhy(err, lang) {
    if (err === 'not-allowed') return 'The browser may not use the microphone here. Click the icon left of the address (🔒 or ⓘ), allow the microphone, then click 🎤 Voice.';
    if (err === 'service-not-allowed') return 'This browser does not give its speech service to websites. Choose “On this computer” in ▾ (it works in any up-to-date browser), or open ROHI in Chrome or Edge.';
    if (err === 'audio-capture') return 'No microphone found. Plug in a microphone (or the sound desk’s USB audio), then click 🎤 Voice.';
    if (err === 'language-not-supported') return `This browser’s speech does not hear ${LANG_NAME[lang]}. ` + (lang === 'ne' ? 'Choose “On this computer” in ▾, which hears Nepali in any up-to-date browser, or choose English.' : 'Choose “On this computer” in ▾.');
    return '';
  }
  function srStart() { voice.engine = 'browser'; voice.on = true; srWant = true; srTries = srNet = 0; renderVoice(); vSetState('Starting…', 'wait'); srOpen(); }
  function srOpen() {
    clearTimeout(srTimer); if (!srWant) return;
    const lang = vLang(), r = new SR(); sr = r; r.at = Date.now();
    r.lang = lang === 'en' ? 'en-US' : 'ne-NP'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    r.onstart = () => { if (sr === r && voice.on) vSetState('Listening · ' + LANG_NAME[lang], 'on'); };
    r.onresult = (ev) => {
      if (sr !== r) return; srTries = srNet = 0; let part = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) { const x = ev.results[i], t = (x[0] && x[0].transcript) || ''; if (x.isFinal) onHeard(t); else part += t; }
      voice.partial = part.trim(); heardText();
    };
    r.onerror = (ev) => { if (sr === r) r.err = ev.error || 'error'; };
    r.onend = () => {
      if (sr !== r) return; sr = null; voice.partial = ''; heardText();
      if (!srWant) return;
      const why = srWhy(r.err, lang); if (why) return srHalt(why);
      if (r.err === 'network' && ++srNet >= 3) return srHalt('Browser speech needs the internet, and its speech service cannot be reached. Check the connection, or choose “On this computer” in ▾, which works without internet once its model is downloaded.');
      const quick = Date.now() - r.at < 1500 && r.err !== 'no-speech';
      srTries = quick ? srTries + 1 : 0;
      if (srTries >= 3) vSetState('The browser’s speech keeps stopping (another tab may be using it) · still trying…', 'wait');
      srTimer = setTimeout(srOpen, r.err === 'network' ? 1000 * srNet : quick ? Math.min(5000, 200 * 2 ** srTries) : 50);
    };
    try { r.start(); } catch { sr = null; srTries++; srTimer = setTimeout(srOpen, Math.min(5000, 200 * 2 ** srTries)); }
  }
  function srStop() { srWant = false; clearTimeout(srTimer); const r = sr; sr = null; voice.partial = ''; try { r && r.abort(); } catch {} }
  function srRestart() { const r = sr; sr = null; try { r && r.abort(); } catch {} srTries = 0; clearTimeout(srTimer); srTimer = setTimeout(srOpen, 300); }

  // ---- Whisper on this computer (desktop app) ----
  let worker = null, wState = '', mic = null, queue = [], busy = false, seq = 0;
  const MB = (n) => Math.round(n / 1048576);
  const SPEECH_FROM = SITE ? 'https://huggingface.co/' : ''; // the website has no server of its own for the model
  function wLoad() {
    if (!worker) {
      worker = new Worker('voice-worker.js', { type: 'module' });
      worker.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.t === 'progress' && voice.on) { const all = Math.max(m.total, (LS('vModel') === 'base' ? 78 : 240) * 1048576); vSetState(m.loaded > 4194304 ? (SITE ? `Downloading the speech model (first time only in this browser) · ${MB(m.loaded)} of ${MB(all)} MB` : `Getting the speech model ready (first time only, then it works offline) · ${MB(m.loaded)} of ${MB(all)} MB`) : 'Getting the speech model ready…', 'wait'); }
        else if (m.t === 'ready') { wState = 'ready'; if (voice.on) vSetState('Listening · ' + LANG_NAME[vLang()], 'on'); wNext(); }
        else if (m.t === 'text') { busy = false; if (voice.on && wState === 'ready') vSetState('Listening · ' + LANG_NAME[vLang()], 'on'); if (voice.on) wText(m.text); else job = null; wNext(); }
        else if (m.t === 'error') { busy = false; if (m.id == null) { wState = 'error'; voice.on && vSetState('The speech model could not start: ' + m.message + ' · check the internet connection for the first download, then click 🎤 Voice again.', 'off'); voiceStop(true); } else { job = null; wNext(); } }
      };
      worker.onerror = (ev) => { wState = 'error'; vSetState('The speech engine stopped: ' + (ev.message || 'error'), 'off'); voiceStop(true); };
    }
    wState = 'loading'; worker.postMessage({ t: 'load', model: LS('vModel') || 'small', remote: SPEECH_FROM });
  }
  // "Nepali + English": Whisper first picks the language itself; it can take Nepali for English, so when that finds
  // no verse the phrase is heard again as Nepali, and the version with a verse in it wins
  let job = null;
  function wNext() {
    if (busy || wState !== 'ready' || !queue.length) return;
    busy = true; job = queue.shift(); if (!job.lang) job.lang = vLang() || 'auto';
    if (voice.on) vSetState('Working out the words…', 'busy');
    worker.postMessage({ t: 'hear', id: ++seq, audio: job.audio, lang: job.lang === 'auto' ? '' : job.lang, model: LS('vModel') || 'small', remote: SPEECH_FROM });
  }
  // how sure a phrase is to hold a verse: 3 a reference or a quote it is sure of, 2 a guessed reference, 1 a possible quote, 0 none
  function verseScore(text) {
    const refs = V.parse(text, voice.ctx);
    if (refs.some((r) => r.kind === 'verse' && !r.fuzzy)) return 3;
    const vs = activeVers().filter((id) => bcache[id] && V.ready(id)).map((id) => ({ id, data: bcache[id] }));
    const m = vs.length ? V.match(text, vs, { wait: false }) : [];
    if (m[0] && m[0].sure) return 3; if (refs.length) return 2; return m[0] && m[0].inOrder >= 4 ? 1 : 0;
  }
  function wText(text) {
    const j = job; job = null; if (!j) return onHeard(text);
    if (j.lang === 'auto' && !R.isDev(text)) { const sc = verseScore(text); if (sc < 3) { queue.unshift({ audio: j.audio, lang: 'ne', first: text, firstScore: sc }); return; } }
    if (j.first != null && verseScore(text) < Math.max(1, j.firstScore)) return onHeard(j.first);
    onHeard(text);
  }
  async function micStart() {
    try {
      mic = await R.VoiceMic.start({
        deviceId: LS('vMic') || '',
        onPhrase: (x) => { if (!voice.on) return; queue.push({ audio: x }); while (queue.length > 2) queue.shift(); wNext(); },
        onLevel: (lv, sp) => { $('vLevel').style.width = Math.round(lv * 100) + '%'; $('vLevel').classList.toggle('sp', sp); },
        onEnded: () => { if (voice.on) { vSetState('The microphone was disconnected · click 🎤 Voice to listen again.', 'off'); voiceStop(true); } },
      });
      return true;
    } catch (err) {
      const n = err && err.name;
      if (n === 'NotFoundError' || n === 'OverconstrainedError') { if (LS('vMic')) { LS('vMic', ''); return micStart(); } vSetState('No microphone found. Plug in a microphone (or the sound desk’s USB audio), then click 🎤 Voice.', 'off'); }
      else if (n === 'NotAllowedError' || n === 'SecurityError') micHelp();
      else vSetState('Could not open the microphone: ' + ((err && err.message) || n), 'off');
      return false;
    }
  }
  function micStop() { if (mic) { mic.stop(); mic = null; } $('vLevel').style.width = '0'; }
  function micHelp() {
    vSetState('ROHI may not use the microphone.', 'off');
    const url = MAC ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone' : N && N.platform === 'win32' ? 'ms-settings:privacy-microphone' : '';
    dialog(`<h3>Allow the microphone</h3><p>Voice needs the microphone to hear the verses the preacher reads.</p>
      ${MAC ? '<p>Open <b>System Settings → Privacy &amp; Security → Microphone</b> and switch on <b>ROHI Worship</b>. Then quit ROHI and open it again.</p>' : N && N.platform === 'win32' ? '<p>Open <b>Settings → Privacy &amp; security → Microphone</b>, switch on <b>Microphone access</b> and <b>Let desktop apps access your microphone</b>.</p>' : '<p>Allow the microphone for this page in the browser, then click 🎤 Voice again.</p>'}
      <div class="row">${url ? '<button class="pri" id="micOpen">Open Microphone settings</button>' : ''}<button id="micClose">Close</button></div>`, (box) => {
      const o = box.querySelector('#micOpen'); if (o) o.onclick = () => N.openExternal(url);
      box.querySelector('#micClose').onclick = closeDlg;
    });
  }
  async function vFillMics() {
    const list = await R.VoiceMic.devices(); const cur = LS('vMic') || '';
    $('vMic').innerHTML = '<option value="">Computer’s microphone</option>' + list.filter((d) => d.id && d.id !== 'default' && d.id !== 'communications').map((d, i) => `<option value="${e(d.id)}" ${d.id === cur ? 'selected' : ''}>${e(d.label || 'Microphone ' + (i + 1))}</option>`).join('');
  }
  async function whisperStart() {
    voice.engine = 'whisper'; voice.on = true; renderVoice(); vSetState('Starting…', 'wait');
    if (N && N.micAccess) { const st = await N.micAccess(); if (st === 'denied' || st === 'restricted') { voice.on = false; renderVoice(); micHelp(); return; } }
    if (!voice.on) return;
    if (wState !== 'ready' && wState !== 'loading') wLoad();
    if (!(await micStart())) { voice.on = false; renderVoice(); return; }
    if (!voice.on) { micStop(); return; }
    if (wState === 'ready') vSetState('Listening · ' + LANG_NAME[vLang()], 'on');
    vFillMics();
  }

  function voiceStart() {
    showBar(); voice.heard = voice.partial = ''; heardText(); $('vSug').hidden = true;
    // build the word index for quoted verses in the background
    activeVers().forEach((id) => loadV(id).then((d) => V.prepare(id, d)).catch(() => {}));
    if (vEng() === 'browser') return srStart();
    if (vEng() === 'dictation') {
      if (dict) return dictStart();
      voice.on = false; renderVoice();
      if (dict === undefined) { dictAsked = true; vSetState('Checking whether Claude’s dictation can listen here… (the first time this can take up to a minute; this line changes when it is ready)', 'wait'); }
      else vSetState(dictWhy(), 'off');
      return;
    }
    whisperStart();
  }
  function voiceStop(keepMsg) {
    const was = voice.on; voice.on = false; queue = [];
    if (voice.engine === 'dictation') dictStop();
    if (voice.engine === 'browser') srStop();
    micStop(); if (was && !keepMsg) vSetState('Voice is off', '');
    renderVoice();
  }
  renderVoice(); heardText();
  window.__rohiVoice = { onHeard, state: () => ({ ...voice, wState, queue: queue.length, busy }) };
  // import a licensed translation
  function parseBibleFile(name, text) {
    const books = Array.from({ length: 66 }, () => []); let n = 0;
    const put = (b, c, v, t) => { if (b < 0 || b > 65 || c < 1 || v < 1 || !t) return; const ch = books[b]; while (ch.length < c) ch.push([]); const vv = ch[c - 1]; while (vv.length < v) vv.push(''); vv[v - 1] = t.trim(); n++; };
    if (/\.json$/i.test(name)) { const j = JSON.parse(text); const arr = Array.isArray(j) ? j : j.books; if (!Array.isArray(arr) || arr.length !== 66) throw new Error('The JSON file must be a list of 66 books, each a list of chapters of verses.'); arr.forEach((bk, b) => (bk || []).forEach((ch, c) => (ch || []).forEach((t, v) => put(b, c + 1, v + 1, String(t || ''))))); return { books, n }; }
    for (const line of text.replace(/\r/g, '').split('\n')) {
      if (!line.trim()) continue; let m;
      if ((m = line.match(/^\s*(\d{1,2})\s*[|\t,;]\s*(\d+)\s*[|\t,;]\s*(\d+)\s*[|\t,;]\s*(.+)$/))) { put(+m[1] - 1, +m[2], +m[3], m[4].replace(/^"|"$/g, '')); continue; }
      if ((m = line.match(/^\s*(.+?)\s+(\d+)\s*:\s*(\d+)\s*[\t ]\s*(.+)$/))) { put(B.findBook(m[1]), +m[2], +m[3], m[4]); }
    }
    if (!n) throw new Error('No verses found. Use lines like “GEN 1:1 text”, “Genesis 1:1<tab>text” or “1|1|1|text”, or a JSON list of 66 books.');
    return { books, n };
  }
  $('bImport').onclick = async () => {
    await loadVersionList(); const imp = versions.filter((v) => v.imported);
    dialog(`<h2>Import a licensed Bible translation</h2><p class="small mute" style="margin:0">Add a translation your church has permission to use. Accepted: plain text with one verse per line (“GEN 1:1 text”, “Genesis 1:1⇥text”, “1|1|1|text”) or a JSON list of 66 books. The file stays on this computer.</p>
      <div class="row"><button id="biFile">Choose file…</button><span class="small mute" id="biInfo">No file chosen</span></div>
      <div class="g2"><div><label>Name</label><input id="biName" placeholder="e.g. नेपाली पवित्र बाइबल"></div><div><label>Short name</label><input id="biAb" maxlength="10" placeholder="e.g. NNRV"></div></div>
      <div><label>Licence or permission (required)</label><input id="biLic" placeholder="e.g. © Publisher. Used with permission, licence no. …"></div>
      <div class="row"><button class="pri" id="biOk" disabled>Import</button><span class="sp"></span><button id="biX">Close</button></div>
      ${imp.length ? `<div><b>Imported translations</b>${imp.map((v) => `<div class="row" style="margin-top:6px"><span class="sp">${e(v.ab)} · ${e(v.name)}</span><button class="sm danger" data-del="${e(v.id)}">Remove</button></div>`).join('')}</div>` : ''}`, (d) => {
      let parsed = null; $('biX').onclick = closeDlg;
      $('biFile').onclick = () => { $('fileBible').value = ''; $('fileBible').click(); };
      $('fileBible').onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; try { parsed = parseBibleFile(f.name, await f.text()); $('biInfo').textContent = f.name + ' · ' + parsed.n.toLocaleString() + ' verses'; if (!$('biName').value) $('biName').value = f.name.replace(/\.[^.]+$/, ''); } catch (err) { parsed = null; $('biInfo').textContent = err.message; } check(); };
      const check = () => ($('biOk').disabled = !(parsed && $('biAb').value.trim() && $('biLic').value.trim()));
      $('biAb').oninput = check; $('biLic').oninput = check;
      $('biOk').onclick = async () => { $('biOk').disabled = true; const r = await fetch('/api/bibles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('biName').value.trim(), ab: $('biAb').value.trim(), lic: $('biLic').value.trim(), books: parsed.books }) }); const j = await r.json(); if (!r.ok) { $('biInfo').textContent = j.error; check(); return; } await loadVersionList(); bs().vers[1] = bs().vers[1] || j.id; dirty(); closeDlg(); setLTab('bible'); toast('Imported ' + $('biAb').value.trim()); };
      d.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { await fetch('/api/bibles?id=' + encodeURIComponent(b.dataset.del), { method: 'DELETE' }); delete bcache[b.dataset.del]; bs().vers = bs().vers.map((x) => (x === b.dataset.del ? '' : x)); if (!bs().vers[0]) bs().vers[0] = 'npiulb'; dirty(); closeDlg(); await loadVersionList(); renderBible(); toast('Translation removed'); }));
    });
  };

  /* ================= media & backgrounds ================= */
  let mediaFiles = [];
  const stillStops = [];
  async function loadMedia() { try { mediaFiles = await (await fetch('/api/media')).json(); } catch { mediaFiles = []; } }
  function renderMedia() {
    if (ui.lt !== 'media') return; const bg = S().bg; const pal = bg.type === 'motion' ? bg.pal : (LS('pal') || 'purple');
    $('pals').innerHTML = R.PALETTES.map((p) => `<button class="sw ${p === pal ? 'on' : ''}" data-p="${p}" title="${p}" style="background:linear-gradient(135deg,${R.PAL[p][1]},${R.PAL[p][3]})"></button>`).join('');
    stillStops.splice(0).forEach((f) => f());
    $('motions').innerHTML = Object.entries(R.MOTIONS).map(([id, m]) => `<div class="mt ${bg.type === 'motion' && bg.id === id ? 'on' : ''}" data-m="${id}" tabindex="0"><canvas></canvas><span>${e(m.name)}</span></div>`).join('');
    // a thumbnail moves only while it can be seen (all of them at once would keep a laptop busy)
    const running = new Map();
    const io = new IntersectionObserver((list) => list.forEach((en) => {
      const t = en.target;
      if (en.isIntersecting && !running.has(t)) running.set(t, R.runMotion(t.querySelector('canvas'), t.dataset.m, pal, { fps: 12, scale: 0.6 }));
      else if (!en.isIntersecting && running.has(t)) { running.get(t)(); running.delete(t); }
    }), { root: $('t-media') });
    $('motions').querySelectorAll('.mt').forEach((t) => io.observe(t));
    stillStops.push(() => { io.disconnect(); running.forEach((stop) => stop()); running.clear(); });
    window.__rohiThumbs = () => running.size;
    $('grads').innerHTML = Object.keys(R.GRADS).map((id) => `<div class="mt ${bg.type === 'gradient' && bg.id === id ? 'on' : ''}" data-g="${id}" tabindex="0" style="background:${R.GRADS[id]}"><span>${id[0].toUpperCase() + id.slice(1)}</span></div>`).join('');
    $('mediaGrid').innerHTML = mediaFiles.map((f) => { const u = R.mediaURL(f.name); const on = (bg.type === 'image' || bg.type === 'video') && bg.name === f.name; return `<div class="mt ${on ? 'on' : ''}" data-f="${e(f.name)}" tabindex="0" title="${e(f.name)}">${R.isVideo(f.name) ? `<video src="${u}#t=1" muted preload="metadata"></video>` : `<img src="${u}" alt="">`}<span>${e(f.name)}</span><button class="x" data-x title="Delete file">×</button><button class="add" data-svc title="Save in the Library">+ Library</button></div>`; }).join('') || '<div class="empty" style="grid-column:1/-1">No photos or videos yet.</div>';
  }
  const setBg = (bg) => { S().bg = bg; ui.clearBg = false; dirty(); renderMedia(); renderCenter(); pushLive(); };
  $('pals').onclick = (ev) => { const b = ev.target.closest('[data-p]'); if (!b) return; LS('pal', b.dataset.p); const bg = S().bg; if (bg.type === 'motion') setBg({ ...bg, pal: b.dataset.p }); else renderMedia(); };
  $('motions').onclick = (ev) => { const t = ev.target.closest('[data-m]'); if (t) setBg({ type: 'motion', id: t.dataset.m, pal: S().bg.type === 'motion' ? S().bg.pal : LS('pal') || 'purple' }); };
  $('grads').onclick = (ev) => { const t = ev.target.closest('[data-g]'); if (t) setBg({ type: 'gradient', id: t.dataset.g }); };
  $('solidSet').onclick = () => setBg({ type: 'color', color: $('solid').value });
  $('mediaGrid').onclick = async (ev) => {
    const t = ev.target.closest('[data-f]'); if (!t) return; const name = t.dataset.f;
    if (ev.target.closest('[data-x]')) {
      dialog(`<h2>Delete ${e(name)}?</h2><p class="mute" style="margin:0">The file is removed from this computer and from any service item that uses it.</p><div class="row"><button class="danger" id="mdOk">Delete</button><span class="sp"></span><button class="pri" id="mdX">Keep</button></div>`, () => {
        $('mdX').onclick = closeDlg;
        $('mdOk').onclick = async () => { await fetch('/api/media?name=' + encodeURIComponent(name), { method: 'DELETE' }); const bg = S().bg; if (bg.name === name) S().bg = { type: 'motion', id: 'aurora', pal: 'purple' }; lib.items.filter((x) => x.kind === 'media' && x.media.name === name).forEach((x) => { lib.items.splice(lib.items.indexOf(x), 1); removeItemEverywhere(x.id); if (ui.live?.id === x.id) ui.live = null; }); dirty(); closeDlg(); await loadMedia(); renderAll(); toast('Deleted ' + name); };
      });
      return;
    }
    if (ev.target.closest('[data-svc]')) { const it = { id: R.uid(), kind: 'media', title: name.replace(/\.[^.]+$/, ''), media: { name, mute: false, loop: false } }; lib.items.push(it); dirty(); toast('Saved ' + it.title + ' in Library → Pictures & videos'); return; }
    setBg({ type: R.isVideo(name) ? 'video' : 'image', name });
  };
  for (const g of ['motions', 'grads', 'mediaGrid']) $(g).addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.classList.contains('mt')) ev.target.click(); });
  $('mediaImport').onclick = () => $('fileMedia').click();
  $('fileMedia').onchange = async (ev) => {
    const files = [...ev.target.files]; ev.target.value = ''; let ok = 0;
    for (const [i, f] of files.entries()) {
      toast(`Importing ${i + 1} of ${files.length}: ${f.name}`);
      const r = await fetch('/api/media?name=' + encodeURIComponent(f.name), { method: 'POST', body: f }); if (r.ok) ok++; else toast((await r.json()).error || 'Could not import ' + f.name);
    }
    await loadMedia(); setLTab('media'); if (ok) toast('Imported ' + ok + ' file' + (ok > 1 ? 's' : ''));
  };

  /* ================= right: look ================= */
  function renderLook() {
    const th = S().theme;
    $('langs').querySelectorAll('[data-l]').forEach((b) => b.classList.toggle('on', !!th.langs[b.dataset.l]));
    $('thFont').value = th.font; $('thPos').value = th.pos; $('thScale').value = th.scale; $('thScaleV').textContent = Math.round(th.scale * 100) + '%';
    const glow = th.lstyle === 'glow'; $('thLStyle').value = glow ? 'glow' : 'plain'; $('thLineIn').checked = th.lineIn !== false; $('thLNote').classList.toggle('hide', !glow);
    $('thColor').disabled = glow; $('thColor').title = glow ? 'Gradient glow uses its own colours' : '';
    $('thColor').value = th.color; $('thShadow').checked = th.shadow !== false; $('thUpper').checked = !!th.upper; $('thDim').value = th.dim; $('thDimV').textContent = Math.round(th.dim * 100) + '%';
    $('thLogo').value = th.logoText || ''; $('thLogoSub').value = th.logoSub || '';
    const lu = R.logoURL(th.logoImg); $('thLogoPrev').style.backgroundImage = lu ? `url('${lu}')` : ''; $('thLogoPrev').textContent = lu ? '' : 'ROHI mark'; $('logoClear').disabled = !lu;
    $('thLogoPrev').classList.toggle('wide', !!(lu && th.logoFull)); $('thLogoFull').checked = !!(lu && th.logoFull); $('thLogoFull').disabled = !lu; $('logoRohi').disabled = th.logoImg === ROHI_PIC && !!th.logoFull;
    $('thLogo').placeholder = lu && th.logoFull ? 'Text over the picture (optional)' : 'Text under the logo (optional)';
  }
  const lookChanged = () => { dirty(); renderLook(); if (!ui.edit) renderGrid(item(ui.sel), slides(item(ui.sel))); pushLive(); };
  $('langs').onclick = (ev) => { const b = ev.target.closest('[data-l]'); if (!b) return; const L = S().theme.langs; L[b.dataset.l] = L[b.dataset.l] ? 0 : 1; if (!L.np && !L.ro && !L.en) L[b.dataset.l] = 1; lookChanged(); };
  $('thLStyle').onchange = (ev) => { S().theme.lstyle = ev.target.value; lookChanged(); };
  $('thLineIn').onchange = (ev) => { S().theme.lineIn = ev.target.checked; lookChanged(); };
  $('thFont').onchange = (ev) => { S().theme.font = ev.target.value; lookChanged(); };
  $('thPos').onchange = (ev) => { S().theme.pos = ev.target.value; lookChanged(); };
  $('thScale').oninput = (ev) => { S().theme.scale = +ev.target.value; lookChanged(); };
  $('thColor').oninput = (ev) => { S().theme.color = ev.target.value; lookChanged(); };
  $('thShadow').onchange = (ev) => { S().theme.shadow = ev.target.checked; lookChanged(); };
  $('thUpper').onchange = (ev) => { S().theme.upper = ev.target.checked; lookChanged(); };
  $('thDim').oninput = (ev) => { S().theme.dim = +ev.target.value; lookChanged(); };
  $('thLogo').oninput = (ev) => { S().theme.logoText = ev.target.value; dirty(); pushLive(); };
  $('thLogoSub').oninput = (ev) => { S().theme.logoSub = ev.target.value; dirty(); pushLive(); };
  $('logoPick').onclick = () => $('fileLogo').click();
  $('thLogoFull').onchange = (ev) => { S().theme.logoFull = ev.target.checked; dirty(); renderLook(); pushLive(); };
  $('logoRohi').onclick = () => { const th = S().theme, was = [th.logoImg, th.logoFull]; th.logoImg = ROHI_PIC; th.logoFull = true; dirty(); renderLook(); pushLive(); if (!ui.logo) act.logo(true); toast('Using the ROHI picture', () => { th.logoImg = was[0]; th.logoFull = was[1]; renderLook(); pushLive(); }); };
  $('logoClear').onclick = () => { const was = S().theme.logoImg; S().theme.logoImg = ''; dirty(); renderLook(); pushLive(); toast('Logo image removed', () => { S().theme.logoImg = was; renderLook(); pushLive(); }); };
  $('fileLogo').onchange = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    let body = f, ext = (f.name.split('.').pop() || 'png').toLowerCase(), wide = false;
    try { // a wide picture (like a church banner) fills the screen and keeps up to 1920 px; a logo keeps 800 px. Both stay light for backups
      const bm = await createImageBitmap(f); wide = bm.width / bm.height >= 1.3; const max = wide ? 1920 : 800; const k = Math.min(1, max / Math.max(bm.width, bm.height));
      if (k < 1 || f.size > (wide ? 900000 : 400000)) {
        const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
        const enc = (type, q) => new Promise((res) => c.toBlob(res, type, q));
        const outs = [await enc('image/png'), await enc('image/webp', 0.9)]; if (f.type === 'image/jpeg') outs.push(await enc('image/jpeg', 0.88));
        const best = outs.filter(Boolean).sort((x, y) => x.size - y.size)[0];
        if (best && best.size < f.size) { body = best; ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }[best.type] || 'png'; }
      }
    } catch {}
    const name = 'logo-' + Date.now() + '.' + ext;
    const r = await fetch('/api/media?name=' + encodeURIComponent(name), { method: 'POST', body });
    if (!r.ok) { toast((await r.json().catch(() => ({}))).error || 'Could not use that image'); return; }
    S().theme.logoImg = name; S().theme.logoFull = wide; dirty(); await loadMedia(); renderLook(); pushLive(); if (!ui.logo) act.logo(true); toast(wide ? 'Picture updated. It fills the screen.' : 'Logo updated');
  };
  $('trType').value = S().transition.type; $('trMs').value = S().transition.ms; $('per').value = S().per;
  $('trType').onchange = (ev) => { S().transition.type = ev.target.value; dirty(); pushLive(); };
  $('trMs').onchange = (ev) => { S().transition.ms = +ev.target.value; dirty(); pushLive(); };
  $('per').onchange = (ev) => { S().per = +ev.target.value; if (ui.live) { const n = slides(item(ui.live.id)).length; ui.live.i = Math.min(ui.live.i, n - 1); } dirty(); renderCenter(); renderPlan(); pushLive(); };

  /* ================= right: timers ================= */
  const tc = () => S().timerCfg;
  const parseDur = (t) => { const m = String(t).trim().match(/^(\d+)(?::(\d{1,2}))?$/); return m ? +m[1] * 60 + (+m[2] || 0) : null; };
  function renderTimer() {
    const t = ui.timer; $('tMode').value = t.mode; $('tLabel').value = t.label || '';
    $('tDurRow').classList.toggle('hide', t.mode !== 'countdown'); $('tUntilRow').classList.toggle('hide', t.mode !== 'until'); $('tLimRow').classList.toggle('hide', t.mode !== 'stopwatch');
    if (document.activeElement !== $('tDur')) $('tDur').value = R.mmss(t.dur * 1000);
    $('tUntil').value = t.target; $('tLim').value = Math.round((t.limit || 0) / 60); $('tAud').checked = !!t.audience;
    $('tStart').disabled = t.mode === 'until' || t.running; $('tPause').disabled = !t.running; $('tStart').textContent = (t.mode === 'countdown' && t.remain < t.dur * 1000) || (t.mode === 'stopwatch' && t.elapsed) ? 'Resume' : 'Start';
  }
  function saveTc() { const t = ui.timer; Object.assign(tc(), { mode: t.mode, dur: t.dur, label: t.label, until: t.target, lim: Math.round((t.limit || 0) / 60) }); dirty(); }
  function timerOp(op) {
    const t = ui.timer; const now = Date.now();
    if (op === 'start') { if (t.mode === 'countdown') { t.endAt = now + (t.remain ?? t.dur * 1000); t.running = true; } else if (t.mode === 'stopwatch') { t.startAt = now - (t.elapsed || 0); t.running = true; } }
    if (op === 'pause' && t.running) { if (t.mode === 'countdown') t.remain = t.endAt - now; else if (t.mode === 'stopwatch') t.elapsed = now - t.startAt; t.running = false; }
    if (op === 'reset') { t.running = false; t.remain = t.dur * 1000; t.elapsed = 0; }
    renderTimer(); pushLive();
  }
  $('tStart').onclick = () => timerOp('start'); $('tPause').onclick = () => timerOp('pause'); $('tReset').onclick = () => timerOp('reset');
  $('tMode').onchange = (ev) => { ui.timer.mode = ev.target.value; timerOp('reset'); saveTc(); };
  $('tLabel').oninput = (ev) => { ui.timer.label = ev.target.value; saveTc(); pushLive(); };
  $('tDur').onchange = (ev) => { const s = parseDur(ev.target.value); if (s == null) { toast('Use minutes:seconds, e.g. 5:00'); renderTimer(); return; } ui.timer.dur = s; if (!ui.timer.running) ui.timer.remain = s * 1000; saveTc(); renderTimer(); pushLive(); };
  $('tDurRow').onclick = (ev) => { const b = ev.target.closest('[data-d]'); if (!b) return; ui.timer.dur = +b.dataset.d; ui.timer.running = false; ui.timer.remain = ui.timer.dur * 1000; saveTc(); renderTimer(); pushLive(); };
  $('tUntil').onchange = (ev) => { ui.timer.target = ev.target.value || '10:00'; saveTc(); pushLive(); };
  $('tLim').onchange = (ev) => { ui.timer.limit = Math.max(0, +ev.target.value || 0) * 60; saveTc(); pushLive(); };
  $('tAud').onchange = (ev) => { ui.timer.audience = ev.target.checked; if (ev.target.checked && ui.timer.mode === 'stopwatch') { toast('The audience countdown works with Countdown timers'); } pushLive(); };
  setInterval(() => { const v = R.timerValue(ui.timer, Date.now()); const el = $('tVal'); el.textContent = v ? v.text : '0:00'; el.classList.toggle('over', !!v?.over); el.classList.toggle('warn', !!v && !v.over && ui.timer.mode !== 'stopwatch' && v.ms < 60000 && (ui.timer.running || ui.timer.mode === 'until')); }, 250);

  /* ================= right: lower thirds ================= */
  let ltT;
  function showLt(x) { const st = S(); ui.lt3 = { on: true, id: x.id, title: x.title, sub: x.sub }; clearTimeout(ltT); if (+st.ltAuto > 0) ltT = setTimeout(() => { ui.lt3 = { on: false }; pushLive(); renderLt(); }, st.ltAuto * 1000); pushLive(); renderLt(); }
  function renderLt() {
    if (ui.rt !== 'lt') return; const st = S();
    $('ltList').innerHTML = lib.lowerThirds.map((x) => `<div class="ltrow ${ui.lt3.on && ui.lt3.id === x.id ? 'on' : ''}" data-id="${e(x.id)}"><div class="stack" style="gap:4px"><input data-k="title" value="${e(x.title)}" placeholder="Name or title"><input data-k="sub" value="${e(x.sub)}" placeholder="Subtitle"></div><div class="stack" style="gap:4px"><button class="sm ${ui.lt3.on && ui.lt3.id === x.id ? 'pri' : ''}" data-show>${ui.lt3.on && ui.lt3.id === x.id ? 'Hide' : 'Show'}</button><button class="sm danger" data-del>Delete</button></div></div>`).join('') || '<div class="empty">No lower thirds yet.</div>';
    $('ltStyle').value = st.ltStyle; $('ltAuto').value = String(st.ltAuto); $('ltAud').checked = st.ltAud !== false; $('ltStream').checked = st.ltStream !== false;
  }
  $('ltAdd').onclick = () => { const x = { id: R.uid(), title: '', sub: '' }; lib.lowerThirds.push(x); dirty(); renderLt(); $('ltList').querySelector(`[data-id="${x.id}"] input`).focus(); };
  $('ltList').addEventListener('input', (ev) => { const row = ev.target.closest('.ltrow'); const x = lib.lowerThirds.find((l) => l.id === row.dataset.id); x[ev.target.dataset.k] = ev.target.value; dirty(); if (ui.lt3.on && ui.lt3.id === x.id) { ui.lt3.title = x.title; ui.lt3.sub = x.sub; pushLive(); } });
  $('ltList').addEventListener('click', (ev) => {
    const row = ev.target.closest('.ltrow'); if (!row) return; const x = lib.lowerThirds.find((l) => l.id === row.dataset.id);
    if (ev.target.closest('[data-show]')) { if (ui.lt3.on && ui.lt3.id === x.id) act.clearLt(); else if (!x.title.trim()) toast('Type a name first'); else showLt(x); }
    if (ev.target.closest('[data-del]')) { const i = lib.lowerThirds.indexOf(x); lib.lowerThirds.splice(i, 1); if (ui.lt3.id === x.id) act.clearLt(); dirty(); renderLt(); toast('Lower third deleted', () => lib.lowerThirds.splice(i, 0, x)); }
  });
  $('ltStyle').onchange = (ev) => { S().ltStyle = ev.target.value; dirty(); pushLive(); };
  $('ltAuto').onchange = (ev) => { S().ltAuto = +ev.target.value; dirty(); };
  $('ltAud').onchange = (ev) => { S().ltAud = ev.target.checked; dirty(); pushLive(); };
  $('ltStream').onchange = (ev) => { S().ltStream = ev.target.checked; dirty(); pushLive(); };

  /* ================= right: stage message & stage display ================= */
  function renderMsg() {
    const c = S().stageCfg; $('stNext').checked = c.next !== false; $('stClock').checked = c.clock !== false; $('stTimer').checked = c.timer !== false; $('stScale').value = c.scale || 1;
    $('msgShow').textContent = ui.msg.on ? 'Update' : 'Show'; $('msgHide').disabled = !ui.msg.on;
    if (!stPrev) { stPrev = new R.Stage($('stPrev'), 'stage', { thumb: true }); $('stPrev').style.aspectRatio = '16/9'; $('stPrev').style.borderRadius = '8px'; }
    stPrev.update(liveState());
  }
  $('msgShow').onclick = () => { const t = $('msgT').value.trim(); if (!t) { toast('Type a message first'); return; } ui.msg = { on: true, text: t }; renderMsg(); pushLive(); };
  $('msgHide').onclick = () => { ui.msg = { ...ui.msg, on: false }; renderMsg(); pushLive(); };
  $('msgQuick').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; $('msgT').value = b.textContent; $('msgShow').click(); };
  const stageCfg = (k) => (ev) => { S().stageCfg[k] = ev.target.type === 'checkbox' ? ev.target.checked : +ev.target.value; dirty(); pushLive(); };
  $('stNext').onchange = stageCfg('next'); $('stClock').onchange = stageCfg('clock'); $('stTimer').onchange = stageCfg('timer'); $('stScale').oninput = stageCfg('scale');

  /* ================= right: screens ================= */
  let info = { port: location.port, addresses: [] };
  async function loadInfo() { try { info = await (await fetch('/api/info')).json(); } catch {} }
  const ROLES = [['audience', 'Audience', 'Lyrics, scripture and media for the congregation'], ['stage', 'Stage display', 'Current and next lyrics, clock, timer and messages for the band'], ['stream', 'Livestream window', 'For window capture; OBS users can use the address below instead']];
  // the Claude link: this same link with #audience (or #stage, #stream), opened in a second window of this browser, is the projector screen
  const PROJ_LINK = FRAMED && !SITE && /^https:\/\//.test(window.ROHI_WEB_LINK || '') ? window.ROHI_WEB_LINK : '';
  const projURL = (r) => PROJ_LINK + '#' + r;
  const MACW = MAC || (!N && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)); // a Mac, in the app or a browser
  const WEB_SCREEN_HELP = PROJ_LINK ? `<b style="color:var(--ink)">Slides on the projector, controls on this laptop:</b><ol style="margin:6px 0 8px;padding-left:20px;color:var(--ink)">
    <li>Connect the projector and make it a separate screen: on a Mac open <b>System Settings → Displays</b>, click the projector and set <b>Use as: Extended display</b>; on Windows press <b>Windows key + P</b> → <b>Extend</b>.</li>
    <li>Click <b>Open projector window</b> on Audience below. It opens in a new tab: drag that tab out of the browser window and onto the projector. If nothing opens, click <b>Copy link</b>, open a new window of this browser (<b>⌘N</b> on a Mac, <b>Ctrl+N</b> on Windows), paste the link into the address bar and press <b>Return</b>.</li>
    <li>Click the projector window for full screen (or press <b>Ctrl+⌘+F</b> on a Mac, <b>F11</b> on Windows).</li>
    <li>Run the service from this window. Audience shows <b>● On</b> while the projector window follows.</li></ol>
    Use the same browser (Safari or Chrome) for both windows. One screen only, or the projector shows the same picture as the laptop? Click <b>Show full screen here</b>; <b>Esc</b> comes back to these controls.` : `<b style="color:var(--ink)">${SITE ? 'ROHI is shown inside another page here, which cannot open a second window.' : 'This web link runs inside Claude’s page, which cannot open a second window.'}</b><br><br><b style="color:var(--ink)">To show slides on a projector or TV from here:</b><br>1. Connect it and make it show the same picture as this laptop: on Windows press <b>Windows key + P</b> → <b>Duplicate</b>; on a Mac open <b>System Settings → Displays</b>, click the projector and set <b>Use as: Mirror</b>.<br>2. Click <b>Show full screen here</b> on Audience below. Press <b>Esc</b> to come back to these controls.<br><br><b style="color:var(--ink)">For a separate projector screen</b> while you keep the controls on the laptop, use the ROHI Windows or Mac app.`;
  // a page that should open in its own window: try it, and explain when the browser or Claude's page refuses
  function openTab(url) {
    let w = null; if (!FRAMED) try { w = window.open(url, '_blank'); } catch {}
    if (w) { try { w.opener = null; } catch {} return; }
    if (!FRAMED) { // a browser tab that refused: its pop-up blocker
      const role = /screen\.html\?role=(\w+)/.exec(url)?.[1] || '';
      dialog(`<h2>The browser blocked the new window</h2><div class="small" style="line-height:1.6">Allow pop-ups for this site (the browser shows a blocked-window icon at the end of the address bar: click it and choose <b>Always allow</b>), then click the button again.${role ? '<br><br>Or show it on this screen: click <b>Show full screen here</b>, and press <b>Esc</b> to come back to these controls.' : ''}</div><div class="row">${role ? '<button class="pri" id="otHere">Show full screen here</button>' : ''}<span class="sp"></span><button id="otX">Close</button></div>`, () => {
        $('otX').onclick = closeDlg; if (role) $('otHere').onclick = () => { closeDlg(); presentHere(role); };
      });
      return;
    }
    dialog(`<h2>A second window can’t open here</h2><div class="small" style="line-height:1.6">${WEB_SCREEN_HELP}</div><div class="row"><button class="pri" id="otHere">Show full screen here</button><span class="sp"></span><button id="otX">Close</button></div>`, () => { $('otX').onclick = closeDlg; $('otHere').onclick = () => { closeDlg(); presentHere('audience'); }; });
  }
  // links never replace the app: a link meant for a new tab opens one, or explains why it can't
  document.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('a[target=_blank]:not([data-out]),[data-tab]'); if (!a) return; // projector links (data-out) go to Claude's viewer
    ev.preventDefault(); ev.stopPropagation(); openTab(a.dataset.tab || a.getAttribute('href'));
  }, true);
  async function renderScreens() {
    if (N) { ui.displays = await N.displays(); ui.screens = await N.screens(); }
    $('dispList').innerHTML = N ? ui.displays.map((d) => `<div>${d.index}. ${e(d.label)} · ${d.bounds.width}×${d.bounds.height}${d.primary ? ' · main' : ''}${d.operator ? ' · this window' : ''}</div>`).join('') + ('<div style="margin-top:6px;color:var(--ink)">' + (MAC ? 'macOS' : 'Windows') + ' reports <b>' + ui.displays.length + ' display' + (ui.displays.length === 1 ? '' : 's') + '</b>.</div>' + (ui.displays.length < 2 ? (MAC ? '<div style="margin-top:4px;color:var(--ink)">To get Display 2: plug in the projector or TV, open <b>System Settings → Displays</b>, click the projector and set <b>Use as: Extended display</b> (not Mirror). It appears here within a few seconds.</div>' : '<div style="margin-top:4px;color:var(--ink)">To get Display 2: plug in the projector or TV, press <b>Windows key + P</b> and choose <b>Extend</b> (not Duplicate). It appears here within a few seconds.</div>') : '')) : FRAMED ? WEB_SCREEN_HELP : `<b style="color:var(--ink)">To pick which screen shows each output</b>, use the ROHI Windows or Mac app: Screens → choose <b>Display 2</b> (your projector or TV) → <b>Full screen</b>. Browsers do not let a web page choose a display.<br><br><b style="color:var(--ink)">In this browser:</b><br>1. Connect the projector and press <b>Windows key + P</b> → <b>Extend</b>.<br>2. Click <b>Open in a new window</b> below.<br>3. Drag that new window onto the projector screen and press <b>F11</b> for full screen.<br>Or use <b>Show full screen here</b> if the projector shows the same picture as this laptop (Duplicate).`;
    $('identify').disabled = !N; $('identify').style.display = $('dispFind').style.display = N ? '' : 'none'; // the desktop app only
    const scr = ui.screens || {};
    const defDisp = (role) => { const ext = ui.displays.find((d) => !d.operator); const saved = outputs()[role].list[0].disp; return ui.displays.find((d) => d.id === saved)?.id ?? (role === 'audience' && ext ? ext.id : ui.displays[0]?.id); };
    $('scrRoles').innerHTML = '<h3>Output screens</h3>' + ROLES.map(([r, t, d]) => { const s = scr[r] || {}; const nw = N ? 0 : (ui.clients.roles || {})[r] || 0; return `<div class="scr-role" data-r="${r}"><div class="row"><b>${t}</b><span class="sp"></span><span class="st ${s.open || nw ? 'on' : ''}">${s.open ? '● On' + (s.fullscreen ? ' · full screen' : ' · window') : nw ? '● On · ' + (nw === 1 ? 'a window follows' : nw + ' windows follow') : 'Off'}</span></div><div class="small mute">${d}</div>
      ${N ? `<div class="row nw"><select data-disp aria-label="${t} display">${ui.displays.map((x) => `<option value="${x.id}" ${x.id === defDisp(r) ? 'selected' : ''}>Display ${x.index}${x.label && !/^Display \d/.test(x.label) ? ' · ' + e(x.label) : ''}${x.operator ? ' (this one)' : ''}</option>`).join('')}</select><button class="sm pri" data-open="fullscreen">Full screen</button><button class="sm" data-open="window">Window</button><button class="sm danger" data-close ${s.open ? '' : 'disabled'}>Off</button></div>` : `<div class="row pj"><button class="sm pri" data-here>Show full screen here</button>${FRAMED ? (PROJ_LINK ? `<a class="sm pjlink" data-out href="${e(projURL(r))}" target="_blank" rel="noopener">Open projector window</a><button class="sm" data-copy="${r}">Copy link</button>` : '') : `<button class="sm" data-tab="screen.html?role=${r}${r === 'stream' ? '&window=1' : ''}">Open in a new window</button>`}</div>`}</div>`; }).join('');
    const st = S().stream; $('sLayout').value = st.layout; $('sBg').value = st.bg;
    $('obsUrl').textContent = info.web ? 'OBS needs the ROHI desktop app. It gives a browser source at http://127.0.0.1:4848/screen.html?role=stream' : `http://127.0.0.1:${info.port}/screen.html?role=stream`;
    $('obsCopy').disabled = $('obsOpen').disabled = !!info.web;
    if (!streamPrev) { streamPrev = new R.Stage($('streamPrev'), 'stream', { thumb: true }); Object.assign($('streamPrev').style, { aspectRatio: '16/9', borderRadius: '8px', backgroundImage: 'repeating-conic-gradient(#2a2f40 0 25%,#1d2130 0 50%)', backgroundSize: '20px 20px' }); }
    streamPrev.update(liveState()); renderPills();
  }
  $('scrRoles').addEventListener('click', async (ev) => {
    const row = ev.target.closest('[data-r]'); if (!row) return; const r = row.dataset.r;
    if (ev.target.closest('[data-here]')) { presentHere(r); return; }
    if (ev.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(projURL(r)); toast('Link copied. Open a new window of this browser (' + (/Mac/.test(navigator.platform) ? '⌘N' : 'Ctrl+N') + '), paste it into the address bar and press Return.', null, 9000); } catch { dialog(`<h2>Copy this link</h2><div class="small" style="line-height:1.6">Select it, copy it, then paste it into a new window of this browser.</div><div class="cpurl cplink" style="user-select:all">${e(projURL(r))}</div><div class="row"><span class="sp"></span><button id="pjX">Close</button></div>`, () => { $('pjX').onclick = closeDlg; }); } return; }
    if (!N) return;
    const o = ev.target.closest('[data-open]');
    if (o) { const id = +row.querySelector('[data-disp]').value; const g = outputs()[r]; Object.assign(g.list[0], { disp: id, target: o.dataset.open === 'window' ? 'window' : 'full' }); g.on = true; dirty(); ui.screens = await N.openScreen(r, id, o.dataset.open); pushLive(); renderScreens(); toast(row.querySelector('b').textContent + ' is on'); }
    if (ev.target.closest('[data-close]')) { ui.screens = await N.closeScreen(r); const g = outputs()[r]; if (!g.list.some((x) => ui.screens?._s?.[x.id])) { g.on = false; dirty(); } renderScreens(); renderPills(); }
  });
  $('identify').onclick = () => N && N.identify();
  $('dispFind').onclick = async () => { await renderScreens(); toast(N ? 'Found ' + ui.displays.length + ' display' + (ui.displays.length === 1 ? '' : 's') : 'Choosing a display needs the ROHI Windows app'); };
  // keep the display list current while the Screens tab is open (projectors are often plugged in after the app starts)
  let dispSig = '';
  setInterval(async () => { if (!N || ui.rt !== 'screens') return; const d = await N.displays(); const sig = d.map((x) => x.id + ':' + x.bounds.width + 'x' + x.bounds.height).join(); if (sig !== dispSig) { const first = !dispSig; dispSig = sig; if (!first) { renderScreens(); toast('Displays changed: ' + d.length + ' found'); } } }, 2500);
  $('sLayout').onchange = (ev) => { S().stream.layout = ev.target.value; dirty(); pushLive(); };
  $('sBg').onchange = (ev) => { S().stream.bg = ev.target.value; dirty(); pushLive(); };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Copy failed: select the address and copy it'); } };
  $('obsCopy').onclick = () => copy($('obsUrl').textContent);
  $('obsOpen').onclick = () => (N ? N.openExternal($('obsUrl').textContent) : window.open($('obsUrl').textContent, '_blank'));
  if (N) { N.on('screens', (s) => { ui.screens = s; renderPills(); if (ui.rt === 'screens') renderScreens(); ssRefresh(); }); N.on('displays', (d) => { ui.displays = d; ssRefresh(); if (ui.rt === 'screens') renderScreens(); }); }

  /* full-screen output inside this window (browser use, or a single screen) */
  let present = null;
  /* Screen Setup window (Screens tab → Screen Setup…, or ⌘D / Ctrl+D in the desktop app) */
  const dispOf = (x) => (x && x.disp != null ? ui.displays.find((d) => d.id === x.disp) || null : null);
  const px = (d) => [Math.round(d.bounds.width * (d.scale || 1)), Math.round(d.bounds.height * (d.scale || 1))];
  const scrLive = (sid) => (N ? !!ui.screens?._s?.[sid]?.open : ((ui.clients.sids || {})[sid] || 0) > 0);
  function scrSub(x) {
    if (!N) return x.web === 'here' ? 'This screen' : 'Projector window';
    const d = dispOf(x); if (!d) return x.disp != null ? 'Display not connected' : 'No display chosen';
    const [w, h] = px(d); return `${w} × ${h} · Display ${d.index}`;
  }
  // desktop app: open or close this screen's window to match its settings
  async function applyScreen(x) {
    if (!N) return; const g = outputs()[x.id.split('-')[0]]; const d = dispOf(x);
    if (g.on && d) ui.screens = await N.openScreen(x.id, d.id, x.target === 'window' ? 'window' : 'fullscreen');
    else if (ui.screens?._s?.[x.id]) ui.screens = await N.closeScreen(x.id);
  }
  async function toggleGroup(r, on) {
    const g = outputs()[r]; g.on = on; dirty();
    if (N && on) { // a screen with no display yet gets the projector (any display but the one with these controls)
      const ext = ui.displays.find((d) => !d.operator);
      for (const x of g.list) if (!dispOf(x) && ext) x.disp = ext.id;
      if (!g.list.some((x) => dispOf(x))) toast(`Choose a display for ${ROLE_NAME[r]}: click its screen, then Output. ${MAC ? 'On a Mac, set the projector to Use as: Extended display in System Settings → Displays.' : 'Press Windows key + P → Extend to add the projector.'}`, null, 9000);
    }
    if (N) for (const x of g.list) await applyScreen(x);
    pushLive(); renderSS(); if (ui.rt === 'screens') renderScreens(); renderPills();
  }
  function addScreen(r) {
    const g = outputs()[r]; let n = 2; while (g.list.some((x) => x.id === r + '-' + n)) n++; if (n > 9) return;
    const x = newScreen(r, n); g.list.push(x); outputs(); dirty(); ss.sel = x.id; ss.tab = 'out';
    if (N) { const used = new Set(g.list.map((y) => y.disp)); const free = ui.displays.find((d) => !d.operator && !used.has(d.id)); if (free) x.disp = free.id; applyScreen(x).then(() => { renderSS(); renderPills(); }); }
    pushLive(); renderSS();
  }
  async function removeScreen(sid) {
    const x = scrById(sid); if (!x || !/-/.test(sid)) return; const r = sid.split('-')[0]; const g = outputs()[r];
    if (N && ui.screens?._s?.[sid]) ui.screens = await N.closeScreen(sid);
    g.list = g.list.filter((y) => y.id !== sid); dirty(); ss.sel = r; pushLive(); renderSS(); renderPills();
  }
  let identT = 0;
  function setIdent(on) {
    ui.ident = !!on; clearTimeout(identT); if (on) identT = setTimeout(() => setIdent(false), 30000);
    if (N) N.identify(!!on); pushLive(); const t = $('ssIdent'); if (t) t.checked = ui.ident;
  }
  function setTest(tp) { ui.tp = tp; pushLive(); ssSide(); }
  function openSS(sid) {
    if (sid && scrById(sid)) ss.sel = sid; ss.open = true; ss.tpOpen = false;
    $('ss').classList.add('on'); renderSS(); if (N) N.displays().then((d) => { ui.displays = d; if (ss.open) renderSS(); });
  }
  function closeSS() {
    if (!ss.open) return; ss.open = false; $('ss').classList.remove('on'); if (ss.pv) { ss.pv.destroy(); ss.pv = null; }
    if (ui.ident) setIdent(false); if (ui.tp) setTest(null); // identify and test patterns are only for setting up
    if (ui.rt === 'screens') renderScreens();
  }
  function ssSideHTML() {
    const o = outputs();
    return OUT_ROLES.map(([g, t]) => `<div class="ss-g"><div class="ss-gh"><label class="tgl" title="${t}: on or off"><input type="checkbox" data-on="${g}" ${o[g].on ? 'checked' : ''} aria-label="${t} on"><span></span></label><b>${t}</b><button class="ic sm" data-add="${g}" title="Add a screen to ${t}" aria-label="Add a screen to ${t}" ${o[g].list.length >= 8 ? 'disabled' : ''}>+</button></div>`
      + o[g].list.map((x) => `<button class="ss-s ${x.id === ss.sel ? 'sel' : ''}" data-sid="${x.id}"><span class="dot ${scrLive(x.id) ? 'on' : ''}" title="${scrLive(x.id) ? 'Showing' : 'Not showing'}"></span><span class="ss-st"><b>${e(x.name || 'Screen')}</b><small>${e(scrSub(x))}</small></span>${ui.tp && (ui.tp.sid === 'all' || ui.tp.sid === x.id) ? '<span class="ss-tag">test</span>' : ''}</button>`).join('') + '</div>').join('');
  }
  function ssSide() { if (ss.open && $('ssGroups')) $('ssGroups').innerHTML = ssSideHTML(); }
  function ssRefresh() { // a status changed: redraw, but leave a field being typed in alone
    if (!ss.open) return; const f = document.activeElement;
    if (!(f && $('ss').contains(f) && f.matches('input,select'))) { renderSS(); return; }
    ssSide(); const x = scrById(ss.sel); const st = $('ssStat'); if (x && st) st.innerHTML = ssStatus(x);
  }
  function ssStatus(x) {
    const r = x.id.split('-')[0]; const g = outputs()[r];
    if (N) { const s = ui.screens?._s?.[x.id]; const d = dispOf(x); return s?.open ? `<span class="okc">● On</span> · ${s.fullscreen ? 'full screen' : 'in a window'} on Display ${ui.displays.find((y) => y.id === s.displayId)?.index ?? '?'}` : !g.on ? `Off · switch ${ROLE_NAME[r]} on at the left` : !d ? 'Off · choose a display' : 'Off'; }
    if (!g.on) return `Off · ${ROLE_NAME[r]} is switched off, so its windows show black`;
    if (x.web === 'here') return 'Shows on this screen when you click Show full screen here';
    const n = (ui.clients.sids || {})[x.id] || 0; return n ? `<span class="okc">● On</span> · ${n === 1 ? 'a window follows' : n + ' windows follow'}` : 'No projector window open yet';
  }
  function ssBodyHTML(x) {
    const r = x.id.split('-')[0];
    const delay = `<div class="ss-delay"><label for="ssDelay">Video delay</label><input id="ssDelay" type="number" min="0" max="60" step="1" data-k="delay" value="${+x.delay || 0}"><span>frames</span><span class="small mute">Holds this screen back (60 frames = 1 second) to line up with a delayed video feed or LED wall.</span></div>`;
    if (ss.tab === 'color') {
      const a = { b: 100, c: 100, s: 100, ...(x.adj || {}) };
      return [['b', 'Brightness', 20, 200], ['c', 'Contrast', 20, 200], ['s', 'Saturation', 0, 200]].map(([k, t, lo, hi]) => `<div class="ss-sl"><label for="ssA${k}">${t}</label><input id="ssA${k}" type="range" min="${lo}" max="${hi}" step="1" data-adj="${k}" value="${+a[k]}"><output id="ssO${k}">${+a[k]}%</output></div>`).join('')
        + '<div class="row"><button class="sm" data-act="adj0">Reset colour</button></div><div class="small mute">Match two projectors side by side, or calm a very bright LED screen. <b>Screen colour</b> (top right) fills this screen with one colour, to see exactly where the picture lands.</div>';
    }
    if (ss.tab === 'pin') {
      const p = R.cleanPin(x.pin) || [[0, 0], [1, 0], [1, 1], [0, 1]];
      return '<div class="small mute">When the projector is not square to the wall, drag the four corners in the picture above until the slides fit the screen exactly. Use the arrow boxes for small steps.</div><div class="ss-pins">'
        + ['Top left', 'Top right', 'Bottom right', 'Bottom left'].map((t, i) => `<div><label>${t}</label><div class="row nw"><span class="small mute">X</span><input type="number" step="0.5" data-pin="${i}.0" value="${+(p[i][0] * 100).toFixed(1)}" aria-label="${t} across, percent"><span class="small mute">Y</span><input type="number" step="0.5" data-pin="${i}.1" value="${+(p[i][1] * 100).toFixed(1)}" aria-label="${t} down, percent"><span class="small mute">%</span></div></div>`).join('')
        + `</div><div class="row"><button class="sm" data-act="pin0">Reset corners</button><button class="sm" data-act="pingrid">${ui.tp && ui.tp.kind === 'grid' && ui.tp.sid === x.id ? 'Hide the grid' : 'Show the alignment grid on this screen'}</button></div>`;
    }
    if (ss.tab === 'key') {
      return `<div><label for="ssKey">Key</label><select id="ssKey" data-k="key">${Object.entries(R.KEYS).map(([k, t]) => `<option value="${k}" ${x.key === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="small mute">A key shows only the words, so a video mixer (ATEM, vMix, OBS) can lay them over the camera picture. Use green or blue with a chroma keyer. <b>Key signal</b> is white words on black for a mixer's luma key; send the slides on another screen as the fill.</div>`;
    }
    // Output
    if (N) {
      const d = dispOf(x); const ds = ui.displays;
      const opts = `<option value="">None</option>` + ds.map((y) => { const [w, h] = px(y); return `<option value="${y.id}" ${x.disp === y.id ? 'selected' : ''}>Display ${y.index} · ${e(y.label)} · ${w} × ${h}${y.operator ? ' · the ROHI controls are here' : ''}</option>`; }).join('') + (x.disp != null && !d ? `<option value="${x.disp}" selected>A display that is not connected now</option>` : '');
      const info = d ? (() => { const [w, h] = px(d); return `<dl class="ss-info"><dt>Name</dt><dd>${e(d.label)}${d.primary ? ' · main display' : ''}</dd><dt>Size</dt><dd>${w} × ${h}${d.scale && d.scale !== 1 ? ` (${d.bounds.width} × ${d.bounds.height} points)` : ''}</dd>${d.hz ? `<dt>Refresh</dt><dd>${d.hz} Hz</dd>` : ''}${d.depth ? `<dt>Colour</dt><dd>${d.depth}-bit</dd>` : ''}<dt>Status</dt><dd id="ssStat">${ssStatus(x)}</dd></dl>`; })()
        : `<dl class="ss-info"><dt>Status</dt><dd id="ssStat">${ssStatus(x)}</dd></dl><div class="small mute">${ds.length < 2 ? (MAC ? 'Only one display is connected. Plug in the projector or TV, then in <b>System Settings → Displays</b> set it to <b>Use as: Extended display</b>. It appears here within a few seconds.' : 'Only one display is connected. Plug in the projector or TV and press <b>Windows key + P → Extend</b>. It appears here within a few seconds.') : 'Choose the display this screen shows on.'}</div>`;
      return `<div class="g2"><div><label for="ssDisp">Output</label><select id="ssDisp" data-k="disp">${opts}</select></div><div><label for="ssTarget">Output target</label><select id="ssTarget" data-k="target"><option value="full" ${x.target !== 'window' ? 'selected' : ''}>Full screen</option><option value="window" ${x.target === 'window' ? 'selected' : ''}>Window</option></select></div></div>${info}`
        + `<div class="row"><button class="sm pri" data-act="open" ${d ? '' : 'disabled'}>${scrLive(x.id) ? 'Open again' : 'Show now'}</button><button class="sm" data-act="close" ${scrLive(x.id) ? '' : 'disabled'}>Close</button>${/-/.test(x.id) ? '<span class="sp"></span><button class="sm danger" data-act="remove">Remove this screen</button>' : ''}</div>` + delay;
    }
    const tabLink = PROJ_LINK ? `<a class="sm pjlink" data-out href="${e(projURL(x.id))}" target="_blank" rel="noopener">Open projector window</a><button class="sm" data-act="copy">Copy link</button>` : FRAMED ? '' : `<button class="sm" data-tab="screen.html?role=${r}&sid=${x.id}${r === 'stream' ? '&window=1' : ''}">Open in a new window</button>`;
    return `<div class="g2"><div><label for="ssWeb">Output</label><select id="ssWeb" data-k="web"><option value="tab" ${x.web !== 'here' ? 'selected' : ''}>Projector window (a new ${FRAMED ? 'tab' : 'window'} of this browser)</option><option value="here" ${x.web === 'here' ? 'selected' : ''}>This screen (full screen here)</option></select></div><div><label>Output target</label><div class="ss-fixed">Full screen: click the window, or press ${MACW ? 'Ctrl + ⌘ + F' : 'F11'}</div></div></div>`
      + `<dl class="ss-info"><dt>Size</dt><dd>The size of the window it shows in</dd><dt>Status</dt><dd id="ssStat">${ssStatus(x)}</dd></dl>`
      + `<div class="row">${x.web === 'here' ? '<button class="sm pri" data-act="here">Show full screen here</button>' : tabLink}${/-/.test(x.id) ? '<span class="sp"></span><button class="sm danger" data-act="remove">Remove this screen</button>' : ''}</div>`
      + (x.web === 'here' ? '' : `<div class="small mute">${FRAMED ? 'Drag the new tab out of the browser window and onto the projector. ' : ''}Both windows must be in the same browser on this computer.</div>`) + delay;
  }
  function pvAspect(x) { const d = N ? dispOf(x) : null; if (d) { const [w, h] = px(d); return w / h; } return 16 / 9; }
  function renderSS() {
    if (!ss.open) return; const x = scrById(ss.sel) || outputs().audience.list[0]; ss.sel = x.id; const r = x.id.split('-')[0];
    const d = N ? dispOf(x) : null; const sz = d ? px(d).join(' × ') : N ? 'No display chosen' : 'Projector window';
    const ar = pvAspect(x); const H = 190; const W = Math.round(H * ar);
    const p = R.cleanPin(x.pin) || [[0, 0], [1, 0], [1, 1], [0, 1]];
    if (ss.pv) { ss.pv.destroy(); ss.pv = null; }
    $('ssBody').innerHTML = `<div class="ss-main"><aside class="ss-side"><div class="ss-groups" id="ssGroups">${ssSideHTML()}</div>
      <div class="ss-foot"><label class="row nw ss-idl"><span>Identify Screens</span><span class="sp"></span><span class="tgl"><input type="checkbox" id="ssIdent" ${ui.ident ? 'checked' : ''} aria-label="Identify Screens"><span></span></span></label>
      <button id="ssTpBtn" aria-expanded="${ss.tpOpen}">Test Patterns…</button>${ss.tpOpen ? ssTpHTML() : ''}</div></aside>
      <section class="ss-det"><div class="ss-hd"><div class="ss-hn"><input class="ss-name" data-k="name" maxlength="40" value="${e(x.name || '')}" aria-label="Screen name"><div class="small mute">${e(ROLE_NAME[r])} · ${e(sz)}</div></div><span class="sp"></span>
        <label class="row nw ss-col"><input type="checkbox" data-k="colorOn" ${x.colorOn ? 'checked' : ''}> Screen colour</label><input type="color" class="ss-sw" data-k="color" value="${/^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '#1f6feb'}" aria-label="Screen colour"></div>
        <div class="ss-pv"><div class="ss-pvbox" id="ssBox" style="width:${W}px;max-width:100%;aspect-ratio:${ar.toFixed(4)}"><div class="ss-pvo" id="ssPv"></div>${ss.tab === 'pin' ? p.map(([a, b], i) => `<span class="ss-h" data-c="${i}" style="left:${(a * 100).toFixed(2)}%;top:${(b * 100).toFixed(2)}%" title="Drag this corner"></span>`).join('') : ''}</div><div class="ss-pvl">${e(d ? d.label : N ? 'No display' : x.web === 'here' ? 'This screen' : 'Projector window')}</div></div>
        <nav class="tabs ss-tabs">${[['out', 'Output'], ['color', 'Colour'], ['pin', 'Corner pin'], ['key', 'Key']].map(([k, t]) => `<button data-sst="${k}" class="${ss.tab === k ? 'on' : ''}">${t}</button>`).join('')}</nav>
        <div class="ss-tab">${ssBodyHTML(x)}</div></section></div>`;
    ss.pv = new R.Output($('ssPv'), r, { thumb: true, sid: x.id, title: ROLE_NAME[r] }); ss.pv.update(liveState());
  }
  function ssTpHTML() {
    const cur = ui.tp || { kind: 'grid', sid: 'all' };
    return `<div class="ss-tp" id="ssTp"><b>Test patterns</b><div><label for="ssTpK">Pattern</label><select id="ssTpK">${Object.entries(R.TESTS).map(([k, t]) => `<option value="${k}" ${cur.kind === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label for="ssTpS">Show on</label><select id="ssTpS"><option value="all">Every screen</option>${OUT_ROLES.flatMap(([r, t]) => outputs()[r].list.map((x) => `<option value="${x.id}" ${cur.sid === x.id ? 'selected' : ''}>${t} · ${e(x.name)}</option>`)).join('')}</select></div>
      <div class="row"><button class="sm pri" id="ssTpGo">Show</button><button class="sm" id="ssTpStop" ${ui.tp ? '' : 'disabled'}>Stop</button><span class="sp"></span><button class="sm" id="ssTpX">Close</button></div><div class="small mute">The pattern replaces the slides on those screens until you click Stop or close Screen Setup.</div></div>`;
  }
  function ssSet(k, v) { // one setting of the selected screen changed
    const x = scrById(ss.sel); if (!x) return; x[k] = v; dirty(); pushLive();
    if (N && (k === 'disp' || k === 'target')) applyScreen(x).then(() => { renderSS(); renderPills(); });
  }
  $('ss').addEventListener('click', async (ev) => {
    const t = ev.target; const x = scrById(ss.sel);
    if (t === $('ss') || t.closest('#ssX')) { closeSS(); return; }
    const sb = t.closest('[data-sid]'); if (sb) { ss.sel = sb.dataset.sid; ss.tpOpen = false; renderSS(); return; }
    const add = t.closest('[data-add]'); if (add) { addScreen(add.dataset.add); return; }
    const tb = t.closest('[data-sst]'); if (tb) { ss.tab = tb.dataset.sst; renderSS(); return; }
    if (t.closest('#ssTpBtn')) { ss.tpOpen = !ss.tpOpen; renderSS(); return; }
    if (t.closest('#ssTpX')) { ss.tpOpen = false; renderSS(); return; }
    if (t.closest('#ssTpGo')) { setTest({ kind: $('ssTpK').value, sid: $('ssTpS').value }); renderSS(); return; }
    if (t.closest('#ssTpStop')) { setTest(null); renderSS(); return; }
    const a = t.closest('[data-act]'); if (!a || !x) return;
    const k = a.dataset.act;
    if (k === 'open' && N) { const g = outputs()[x.id.split('-')[0]]; if (!g.on) { g.on = true; dirty(); } await applyScreen(x); pushLive(); renderSS(); renderPills(); }
    if (k === 'close' && N) { ui.screens = await N.closeScreen(x.id); renderSS(); renderPills(); }
    if (k === 'remove') removeScreen(x.id);
    if (k === 'here') { const sid = x.id; closeSS(); presentHere(sid.split('-')[0], sid); }
    if (k === 'copy') { try { await navigator.clipboard.writeText(projURL(x.id)); toast('Link copied. Open a new window of this browser (' + (MACW ? '⌘N' : 'Ctrl+N') + '), paste it into the address bar and press Return.', null, 9000); } catch { toast('Copy failed. The link is: ' + projURL(x.id), null, 12000); } }
    if (k === 'adj0') { x.adj = { b: 100, c: 100, s: 100 }; dirty(); pushLive(); renderSS(); }
    if (k === 'pin0') { x.pin = null; dirty(); pushLive(); renderSS(); }
    if (k === 'pingrid') { setTest(ui.tp && ui.tp.kind === 'grid' && ui.tp.sid === x.id ? null : { kind: 'grid', sid: x.id }); renderSS(); }
  });
  $('ss').addEventListener('input', (ev) => {
    const t = ev.target; const x = scrById(ss.sel); if (!x) return;
    if (t.dataset.adj) { x.adj = { b: 100, c: 100, s: 100, ...(x.adj || {}), [t.dataset.adj]: +t.value }; $('ssO' + t.dataset.adj).textContent = t.value + '%'; dirty(); pushLive(); return; }
    if (t.dataset.pin) { const [i, j] = t.dataset.pin.split('.').map(Number); const v = clampN(t.value, -50, 150, null); if (v == null) return; const p = R.cleanPin(x.pin) || [[0, 0], [1, 0], [1, 1], [0, 1]]; p[i][j] = v / 100; x.pin = p; dirty(); pushLive(); placeHandles(); return; }
    if (t.dataset.k === 'name') { x.name = t.value.slice(0, 40); dirty(); pushLive(); const sb = $('ssGroups').querySelector(`[data-sid="${x.id}"] b`); if (sb) sb.textContent = x.name || 'Screen'; return; }
    if (t.dataset.k === 'color') { x.color = t.value; if (!x.colorOn) { x.colorOn = true; const c = $('ssBody').querySelector('[data-k=colorOn]'); if (c) c.checked = true; } dirty(); pushLive(); }
  });
  $('ss').addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.on) { toggleGroup(t.dataset.on, t.checked); return; }
    if (t.id === 'ssIdent') { setIdent(t.checked); return; }
    const k = t.dataset.k; if (!k || k === 'name' || k === 'color') return;
    if (k === 'colorOn') return ssSet('colorOn', t.checked);
    if (k === 'disp') { ssSet('disp', t.value === '' ? null : +t.value); renderSS(); return; }
    if (k === 'target') { ssSet('target', t.value === 'window' ? 'window' : 'full'); return; }
    if (k === 'web') { ssSet('web', t.value === 'here' ? 'here' : 'tab'); renderSS(); return; }
    if (k === 'key') { ssSet('key', R.KEYS[t.value] ? t.value : 'off'); return; }
    if (k === 'delay') { const v = Math.round(clampN(t.value, 0, 60, 0)); t.value = v; ssSet('delay', v); }
  });
  // corner pin: drag the corners of the preview
  function placeHandles() { const x = scrById(ss.sel); const p = R.cleanPin(x && x.pin) || [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const h of $('ssBody').querySelectorAll('.ss-h')) { const [a, b] = p[+h.dataset.c]; h.style.left = (a * 100).toFixed(2) + '%'; h.style.top = (b * 100).toFixed(2) + '%'; } }
  $('ss').addEventListener('pointerdown', (ev) => {
    const h = ev.target.closest('.ss-h'); if (!h) return; ev.preventDefault(); const i = +h.dataset.c; const box = $('ssBox').getBoundingClientRect(); const x = scrById(ss.sel); if (!x) return;
    try { h.setPointerCapture(ev.pointerId); } catch {}
    const move = (e2) => {
      const p = R.cleanPin(x.pin) || [[0, 0], [1, 0], [1, 1], [0, 1]];
      p[i] = [Math.max(-0.5, Math.min(1.5, (e2.clientX - box.left) / box.width)), Math.max(-0.5, Math.min(1.5, (e2.clientY - box.top) / box.height))].map((v) => Math.round(v * 1000) / 1000);
      x.pin = p; dirty(); pushLive(); placeHandles();
      for (const j of [0, 1]) { const f = $('ssBody').querySelector(`[data-pin="${i}.${j}"]`); if (f) f.value = +(p[i][j] * 100).toFixed(1); }
    };
    const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
    h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
  $('ssOpen').onclick = () => openSS();
  // nothing on the output: no live slide, logo, black, lower third, message or timer
  const nothingShown = () => !ui.live && !ui.logo && !ui.black && !ui.lt3.on && !ui.msg.on && !(ui.timer && ui.timer.audience);
  function presentHere(role, sid) {
    closePresent(); if (nothingShown()) step(1); // open on words, not an empty background
    const ov = document.createElement('div'); ov.className = 'present';
    ov.innerHTML = '<div class="pst"></div><div class="phint">Click or → for next · ← back · B black · Esc to return</div>'; document.body.appendChild(ov);
    const st = new R.Output(ov.querySelector('.pst'), role, { window: true, sid: sid || role, title: ROLE_NAME[role] }); present = { ov, st }; st.update(liveState());
    ov.addEventListener('dblclick', closePresent); ov.addEventListener('click', (ev) => { if (!ev.target.closest('.phint')) step(1); });
    reqFs(ov).catch(() => {});
    setTimeout(() => ov.classList.add('quiet'), 3500);
  }
  function closePresent() { if (!present) return; const p = present; present = null; p.st.destroy(); p.ov.remove(); if (fsEl()) exitFs(); }
  onFs(() => { if (!fsEl() && present) closePresent(); });

  /* ================= right: remote ================= */
  const remoteCountText = () => `${ui.clients.remote} phone${ui.clients.remote === 1 ? '' : 's'} connected · ${ui.clients.screen} screen${ui.clients.screen === 1 ? '' : 's'} connected`;
  // The address phones use: the best one the server found, unless the user picked another. Re-read every few
  // seconds while the Remote tab or the Connect a phone window is open, so the code appears once Wi-Fi connects.
  let rHost = '';
  const THIS = MAC ? 'this Mac' : 'this computer';
  const pickHost = (addrs) => { if (!addrs.some((a) => a.address === rHost)) rHost = addrs.length ? addrs[0].address : ''; return rHost; };
  const remoteURL = (host) => (host ? `http://${host}:${info.port}/remote.html?pin=${info.pin}` : '');
  function fillAddr(sel, addrs) {
    const k = addrs.map((a) => a.address + '/' + a.label).join(',');
    if (sel.dataset.k !== k) { sel.dataset.k = k; sel.innerHTML = addrs.length ? addrs.map((a) => `<option value="${e(a.address)}">${e(a.address)} · ${e(a.label || a.name)}${a.best ? ' (best)' : ''}</option>`).join('') : '<option value="">No network found</option>'; }
    if (sel.value !== rHost) sel.value = rHost;
  }
  function drawQR(el, url) {
    if (el.dataset.u === url) return; el.dataset.u = url;
    try { if (url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } else el.innerHTML = ''; } catch { el.textContent = ''; }
  }
  async function renderRemote() {
    await loadInfo(); const addrs = info.addresses || [];
    if (info.web) { renderWebRemote(); return; }
    const host = pickHost(addrs); fillAddr($('rAddr'), addrs); const url = remoteURL(host);
    $('rUrl').textContent = url || `Connect ${THIS} to Wi-Fi or a network to use phone remotes.`; $('rPin').textContent = info.pin || '';
    $('rStage').textContent = host ? `http://${host}:${info.port}/screen.html?role=stage` : '–';
    $('rCount').textContent = remoteCountText(); $('qr').style.display = url ? '' : 'none';
    drawQR($('qr'), url);
  }
  $('rAddr').onchange = () => { rHost = $('rAddr').value; renderRemote(); };
  $('rCopy').onclick = () => copy($('rUrl').textContent);
  $('rNewPin').onclick = async () => { await fetch('/api/pin', { method: 'POST' }); await renderRemote(); if (cpOpen()) cpRefresh(); toast('New PIN ' + info.pin + '. Phones must reconnect.'); };
  $('rConnect').onclick = () => connectPhone();
  setInterval(() => { if (ui.rt === 'remote' && !document.hidden && !info.web && !cpOpen()) renderRemote(); }, 4000);

  /* "Connect a phone": a big QR, the address to type, live status, and help when the phone cannot open it */
  let cpTimer = null, fw = null;
  const cpOpen = () => !!$('cpQr') && $('dlg').classList.contains('on');
  function cpStatus() {
    const n = ui.clients.remote;
    for (const id of ['cpStat', 'wStat']) { const el = $(id); if (!el) continue; el.className = 'cpstat' + (n ? ' ok' : ''); el.textContent = n ? `✓ ${n} phone${n === 1 ? '' : 's'} connected` : 'Waiting for a phone…'; }
  }
  async function cpRefresh() {
    if (!cpOpen()) { clearInterval(cpTimer); cpTimer = null; return; }
    if (info.web) { renderWebConnect(); return; }
    await loadInfo(); if (!cpOpen()) return;
    const addrs = info.addresses || []; const host = pickHost(addrs); const url = remoteURL(host);
    $('cpHas').classList.toggle('hide', !host); $('cpNone').classList.toggle('hide', !!host);
    $('cpAddrRow').classList.toggle('hide', addrs.length < 2); fillAddr($('cpAddr'), addrs);
    $('cpUrl').innerHTML = host ? `<span>http://</span>${e(host)}:${e(String(info.port))}` : ''; $('cpPin').textContent = info.pin || '';
    drawQR($('cpQr'), url); cpStatus();
    if (fw && (fw.blocked || fw.blockAll || (fw.platform === 'win' && !fw.rule))) cpFirewall(); // see when the user fixes it
  }
  async function cpFirewall(op) {
    if (!N || !N.firewall) return;
    try { fw = await N.firewall(op || 'status'); } catch { fw = null; }
    const box = $('cpFw'); if (!box || !fw || !fw.known) { box && (box.innerHTML = ''); return; }
    if (fw.platform === 'mac') {
      if (!fw.on) { box.innerHTML = ''; return; }
      const bad = fw.blockAll || fw.blocked;
      box.className = 'cpfw' + (bad ? ' bad' : '');
      box.innerHTML = bad
        ? `<b>macOS Firewall is keeping phones out.</b> ${fw.blockAll ? 'It is set to block all incoming connections.' : 'It is blocking ROHI Worship.'}<ol><li>Click <b>Open Firewall settings</b>.</li><li>Click <b>Options…</b></li><li>${fw.blockAll ? 'Turn off <b>Block all incoming connections</b>.' : 'Find <b>ROHI Worship</b> and set it to <b>Allow incoming connections</b>.'}</li><li>Click <b>OK</b>, then scan the code again.</li></ol><button class="pri" id="cpFwGo">Open Firewall settings</button>`
        : `✓ macOS Firewall is on and lets ROHI Worship accept phones. If a box asks <b>“accept incoming network connections?”</b>, choose <b>Allow</b>.`;
    } else if (fw.platform === 'win') {
      box.className = 'cpfw' + (fw.rule ? '' : ' bad');
      box.innerHTML = fw.rule ? '✓ Windows Firewall lets phones in.' : `<b>Windows Firewall can keep phones out.</b> Click the button, then choose <b>Yes</b> when Windows asks.<div class="row" style="margin-top:8px"><button class="pri" id="cpFwGo">Allow phones through Windows Firewall</button></div>`;
    } else box.innerHTML = '';
    const go = $('cpFwGo');
    if (go) go.onclick = async () => {
      go.disabled = true; go.textContent = fw.platform === 'win' ? 'Waiting for Windows…' : 'Opening…';
      await cpFirewall('allow');
      if (fw && fw.platform === 'win') toast(fw.rule ? 'Phones can now get through Windows Firewall' : 'Windows Firewall was not changed');
    };
  }
  function connectPhone() {
    if (info.web) { webConnect(); return; }
    dialog(`<h2>Connect a phone</h2>
      <div id="cpHas" class="cp">
        <div class="qr big" id="cpQr"></div>
        <div class="cpr">
          <ol class="cpsteps"><li>Join the phone to the <b>same Wi-Fi</b> as ${THIS}.</li><li>Point the phone’s camera at the code and tap the link.</li><li>Or type this in the phone’s browser:</li></ol>
          <div class="cpurl" id="cpUrl"></div>
          <div class="cppin">PIN <b id="cpPin"></b></div>
          <div class="cpstat" id="cpStat" role="status"></div>
        </div>
      </div>
      <div id="cpNone" class="cpfw bad hide"><b>${MAC ? 'This Mac' : 'This computer'} isn’t on Wi-Fi or a network.</b> Join the same Wi-Fi as the phone. No Wi-Fi? Turn on the phone’s <b>Personal Hotspot</b> (iPhone) or <b>Hotspot</b> (Android) and join it from ${THIS}. The code appears here as soon as it connects.</div>
      <div id="cpAddrRow"><label for="cpAddr">If the phone can’t open it, try another address</label><select id="cpAddr"></select></div>
      <div id="cpFw"></div>
      <details class="cphelp"><summary>Phone can’t open the page?</summary><ul>
        <li>Check the phone and ${THIS} are on the <b>same Wi-Fi</b>, and not a Guest network.</li>
        <li>On the phone, turn off <b>mobile data</b> and any <b>VPN</b> for a moment, then scan again.</li>
        <li>Try another address from the list above.</li>
        <li>Some church Wi-Fi stops devices from reaching each other. Turn on the phone’s <b>Personal Hotspot</b>, join it from ${THIS}, and scan the new code.</li>
        <li>${MAC ? 'If macOS asked <b>“accept incoming network connections?”</b>, choose <b>Allow</b>. Firewall help appears above when the firewall is in the way.' : 'If Windows asked to allow ROHI Worship on networks, choose <b>Allow</b>. Use the Windows Firewall button above if it shows.'}</li>
        <li>The phone page asks for a PIN when you type the address: enter the PIN shown here.</li>
      </ul></details>
      <div class="row"><button id="cpCopy">Copy address</button><span class="sp"></span><button class="pri" id="cpX">Done</button></div>`, () => {
      $('cpX').onclick = closeDlg;
      $('cpCopy').onclick = () => copy(remoteURL(rHost));
      $('cpAddr').onchange = () => { rHost = $('cpAddr').value; cpRefresh(); if (ui.rt === 'remote') renderRemote(); };
      $('cpX').focus();
    });
    fw = null; cpRefresh(); cpFirewall();
    clearInterval(cpTimer); cpTimer = setInterval(cpRefresh, 4000);
  }

  /* Claude link: the owner's phone opens the same link and becomes the remote (shared/web-shim.js, Claude's room) */
  const WEB_LINK = /^https:\/\//.test(window.ROHI_WEB_LINK || '') ? window.ROHI_WEB_LINK : '';
  const roomInfo = () => window.ROHI_ROOM_INFO || { state: 'off' };
  function webRemoteBody(px) {
    const ri = roomInfo();
    if (ri.state === 'on') return `<div class="cp">
        ${WEB_LINK ? `<div class="qr${px === 'cp' ? ' big' : ''}" id="${px}Qr"></div>` : ''}
        <div class="cpr"><ol class="cpsteps">
          <li>On the phone, sign in to Claude with <b>the same account</b> as this computer.</li>
          <li>${WEB_LINK ? 'Scan this code with the phone’s camera, or open the link:' : 'Open this same link on the phone.'}</li>
          <li>Tap <b>Use this phone as the remote</b>.</li></ol>
          ${WEB_LINK ? `<div class="cpurl cplink">${e(WEB_LINK)}</div>` : ''}
          <div class="cpstat" id="${px}Stat" role="status"></div></div></div>
        <div class="small mute">The phone can use mobile data or any Wi-Fi: both only need the internet. Only the owner of this link can control it from a phone.</div>
        <div class="row"><button id="${px}Use">Use this device as the remote</button>${WEB_LINK ? `<button id="${px}Copy">Copy link</button>` : ''}</div>`;
    if (SITE) return `<div class="small" style="line-height:1.6">Phone remotes work with the <b>ROHI app</b> for Windows and Mac: phones join it over Wi-Fi.<br><br>On this website, another window of this browser can be the remote: <button class="sm" data-tab="remote.html">open the remote in a new window</button>.<br><br>Without a phone, use <b>Next</b> and <b>Prev</b>, or the arrow keys.</div>`;
    if (ri.state === 'wait') return '<div class="small mute">Checking whether a phone can connect…</div>';
    return `<div class="small" style="line-height:1.6">A phone remote works when this page is open in <b>your own Claude account</b>, on the computer and on the phone (sign in to claude.ai or the Claude app, then open the link). It is not available on this view.<br><br>Or use the <b>ROHI app</b> for Windows or Mac: phones join it over Wi-Fi.${FRAMED ? '' : ' In this browser you can also <button class="sm" data-tab="remote.html">open the remote in a new window</button>.'}<br><br>Without a phone, use <b>Next</b> and <b>Prev</b>, or the arrow keys.</div>`;
  }
  function mountWebRemote(px) {
    if (WEB_LINK && $(px + 'Qr')) { $(px + 'Qr').dataset.u = ''; drawQR($(px + 'Qr'), WEB_LINK); }
    if ($(px + 'Use')) $(px + 'Use').onclick = () => { location.href = 'remote.html'; };
    if ($(px + 'Copy')) $(px + 'Copy').onclick = () => copy(WEB_LINK);
    cpStatus();
  }
  let webShown = '';
  function renderWebRemote() {
    $('rApp').classList.add('hide'); $('rWeb').classList.remove('hide');
    const k = JSON.stringify([roomInfo().state]); if (webShown === k && $('rWeb').childElementCount) { cpStatus(); return; }
    webShown = k; $('rWeb').innerHTML = webRemoteBody('w'); mountWebRemote('w');
  }
  const webDlgOpen = () => !!$('cpWeb') && $('dlg').classList.contains('on');
  function renderWebConnect() { if (!webDlgOpen()) return; $('cpWeb').innerHTML = webRemoteBody('cp'); mountWebRemote('cp'); }
  function webConnect() {
    dialog(`<h2>Connect a phone</h2><div id="cpWeb" class="stack" style="gap:12px"></div><div class="row"><span class="sp"></span><button class="pri" id="cpX">Done</button></div>`, () => { $('cpX').onclick = closeDlg; });
    renderWebConnect(); $('cpX').focus();
  }
  // a phone that opens the link while the computer has it open is offered the remote
  let bannerOff = false;
  function roomBanner() {
    const ri = roomInfo(); const show = !!window.ROHI_WEB && phone() && ri.state === 'on' && ri.ops > 0 && !bannerOff;
    let b = $('roomBan');
    if (!show) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('div'); b.id = 'roomBan'; b.className = 'roomban'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>ROHI is open on another screen.</span><button class="pri" id="roomUse">Use this phone as the remote</button><button id="roomX" aria-label="Not now">×</button>';
    document.body.appendChild(b);
    $('roomUse').onclick = () => { location.href = 'remote.html'; };
    $('roomX').onclick = () => { bannerOff = true; roomBanner(); };
  }
  if (window.ROHI_WEB) {
    addEventListener('rohi-room', () => { if (ui.rt === 'remote') renderWebRemote(); renderWebConnect(); roomBanner(); });
    addEventListener('resize', roomBanner);
  }

  /* ================= keyboard & menu ================= */
  function shortcuts() {
    dialog(`<h2>Keyboard shortcuts</h2><div class="kb">
      <kbd>→ · Space · Page Down</kbd><span>Next slide (continues into the next service item; works with presentation clickers)</span>
      <kbd>← · Page Up</kbd><span>Previous slide</span>
      <kbd>↓ / ↑</kbd><span>Select the next / previous service item</span>
      <kbd>1 – 9</kbd><span>Show slide 1–9 of the selected item</span>
      <kbd>B</kbd><span>Black screen</span>
      <kbd>F1</kbd><span>Clear all</span><kbd>F2</kbd><span>Clear text</span><kbd>F3</kbd><span>Clear background</span><kbd>F4</kbd><span>Hide lower third</span><kbd>F5</kbd><span>Logo</span>
      <kbd>Ctrl+F</kbd><span>Search songs</span><kbd>Ctrl+K</kbd><span>Go to a Bible reference</span><kbd>Ctrl+E</kbd><span>Edit the selected item</span>
      <kbd>Ctrl+N</kbd><span>New song</span><kbd>Ctrl+Shift+N</kbd><span>New playlist</span><kbd>Ctrl+D</kbd><span>Screen setup</span><kbd>Ctrl+I</kbd><span>Import media</span><kbd>Ctrl+/</kbd><span>This list</span>
    </div><div class="row"><span class="sp"></span><button class="pri" id="kbX">Close</button></div>`, () => ($('kbX').onclick = closeDlg));
  }
  $('helpBtn').onclick = shortcuts;
  $('libBackup').onclick = () => exportLib(); $('libRestore').onclick = restoreLib; $('libShare').onclick = () => shareDlg();
  onMerged = async (quiet) => {
    if (ui.live && !item(ui.live.id)) ui.live = null; if (!item(ui.sel)) ui.sel = plan().items[0] || lib.songs[0]?.id;
    await Promise.all([loadMedia(), loadVersionList()]);
    renderLeft(); if (!ui.edit) renderCenter(); renderRight(); renderClears(); pushLive();
    if (!quiet) toast('Updated with changes from the other computer');
  };
  /* share the library between computers through a cloud-synced folder */
  async function shareDlg() {
    if (!N) { dialog(`<h2>Same songs on two computers</h2><p class="mute" style="margin:0">Sharing a library folder needs the ROHI app on Windows or Mac. In this browser, move songs with <b>Library → Backup</b> and <b>Restore</b>.</p><div class="row"><span class="sp"></span><button class="pri" id="shX">Close</button></div>`, () => ($('shX').onclick = closeDlg)); return; }
    const st = await (await fetch('/api/shared')).json();
    dialog(`<h2>Same songs on Windows and Mac</h2>
      <p class="mute" style="margin:0">Keep the library in a folder that <b>Google Drive, OneDrive, Dropbox or iCloud Drive</b> copies between your computers. Both computers then use the same songs, plans, settings, logo and photos, and each one picks up the other's changes within seconds of the cloud copying them.</p>
      <div class="box" style="margin:0"><b>${st.dir ? '✓ Shared folder' : 'Library is only on this computer'}</b><div class="url" style="margin-top:6px">${e(st.dir || st.local)}</div></div>
      <ol class="small" style="margin:0;padding-left:18px;line-height:1.6"><li>Install Google Drive, OneDrive, Dropbox or iCloud Drive on <b>both</b> computers and sign in with the <b>same account</b>.</li><li>On this computer, click <b>Choose shared folder</b> and pick a folder inside it, for example <i>Google Drive › My Drive</i>.</li><li>On the other computer, open ROHI → Library → <b>Share</b> and choose the <b>same folder</b>. It finds the library and uses it.</li></ol>
      <div class="small mute">Tip: wait until the cloud app shows everything is synced before the service starts. Daily backups stay on each computer.</div>
      <div class="row"><button class="pri" id="shPick">${st.dir ? 'Choose another folder…' : 'Choose shared folder…'}</button>${st.dir ? '<button id="shOpen">Open folder</button><button class="danger" id="shStop">Stop sharing</button>' : ''}<span class="sp"></span><button id="shX">Close</button></div>`, () => {
      $('shX').onclick = closeDlg;
      if ($('shOpen')) $('shOpen').onclick = () => N.openPath(st.dir);
      if ($('shStop')) $('shStop').onclick = async () => { await saveNow(); await fetch('/api/shared', { method: 'POST', body: '{}' }); closeDlg(); await reloadLib(); toast('Sharing stopped. A copy of the library stays on this computer.'); };
      $('shPick').onclick = async () => {
        const dir = await N.pickFolder('Choose a folder inside Google Drive, OneDrive, Dropbox or iCloud Drive'); if (!dir) return;
        const pr = await (await fetch('/api/shared?probe=' + encodeURIComponent(dir))).json();
        const go = async (mode) => { saveEl.textContent = 'Moving library…'; clearTimeout(saveT); await saveNow(); const r = await fetch('/api/shared', { method: 'POST', body: JSON.stringify({ dir, mode }) }); const j = await r.json(); if (!r.ok) { toast(j.error || 'Could not use that folder'); return; } closeDlg(); await reloadLib(); toast('The library is now shared: ' + j.dir); };
        if (!pr.hasLibrary) { dialog(`<h2>Move the library into this folder?</h2><p class="mute" style="margin:0">Your ${lib.songs.length} songs, ${lib.plans.length} service plans, settings, logo and photos are copied to:</p><div class="url">${e(pr.dir)}</div><div class="row"><button class="pri" id="shGo">Share my library</button><span class="sp"></span><button id="shNo">Cancel</button></div>`, () => { $('shNo').onclick = shareDlg; $('shGo').onclick = () => go('mine'); }); return; }
        dialog(`<h2>This folder already has a library</h2><p class="mute" style="margin:0">It has <b>${pr.songs} songs</b>, probably from your other computer. This computer has ${lib.songs.length} songs.</p><div class="url">${e(pr.dir)}</div>
          <div class="stack" style="gap:8px"><button class="pri" id="shUse">Use the shared library (recommended)</button><div class="small mute" style="margin-top:-4px">This computer's current library is kept as a backup in its data folder.</div><button id="shMine">Replace it with this computer's library</button></div><div class="row"><span class="sp"></span><button id="shNo">Cancel</button></div>`, () => { $('shNo').onclick = shareDlg; $('shUse').onclick = () => go('use'); $('shMine').onclick = () => go('mine'); });
      };
    });
  }
  async function reloadLib() { const r = await fetch('/api/library'); libMtime = +r.headers.get('X-Lib-Mtime') || 0; const d = await r.json(); if (d && Array.isArray(d.songs)) { lib = d; baseJSON = JSON.stringify(d); ensureDefaults(); } await onMerged(true); }
  const toDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  // the backup carries an uploaded logo image inside it, so restoring brings the logo back
  async function backupData() {
    const d = JSON.parse(JSON.stringify(lib)); const li = d.settings.theme.logoImg;
    if (li && !/^brand\//.test(li)) { try { const r = await fetch(R.mediaURL(li)); if (r.ok) d._logo = { name: li, data: await toDataURL(await r.blob()) }; } catch {} }
    return d;
  }
  async function exportLib() {
    const d = await backupData(); const note = d._logo ? ' The logo image is included.' : '';
    if (window.ROHI_WEB) { dialog(`<h2>Library backup</h2><p class="small mute" style="margin:0">Copy this text and keep it somewhere safe, for example in a note or a .json file.${note} To load it, use Library → Restore here or in the desktop app.</p><textarea id="exT" rows="12" readonly></textarea><div class="row"><button class="pri" id="exC">Copy</button><span class="sp"></span><button id="exX">Close</button></div>`, () => { $('exT').value = JSON.stringify(d); $('exX').onclick = closeDlg; $('exC').onclick = () => copy($('exT').value); }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })); a.download = 'ROHI-backup-' + R.ymd(new Date()) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup saved.' + note);
  }
  const parseBackup = (t) => { try { const d = JSON.parse(t); return Array.isArray(d.songs) && Array.isArray(d.plans) ? d : null; } catch { return null; } };
  function confirmRestore(d, from) {
    dialog(`<h2>Restore from ${e(from)}?</h2><p class="mute" style="margin:0">This replaces the current library (${lib.songs.length} songs, ${lib.plans.length} plans) with the backup (${d.songs.length} songs, ${d.plans.length} plans)${d._logo ? ' and its logo' : ''}. ${window.ROHI_WEB ? 'Make a backup first if you may want the current library again.' : 'A copy of today’s library is kept in the data folder.'}</p><div class="row"><button class="danger" id="rsOk">Replace library</button><span class="sp"></span><button class="pri" id="rsX">Cancel</button></div>`, () => {
      $('rsX').onclick = closeDlg;
      $('rsOk').onclick = async () => {
        $('rsOk').disabled = true; const logo = d._logo; delete d._logo; let logoOk = true;
        if (logo && logo.name && /^data:image\//.test(logo.data || '')) {
          try { const [h, b64] = logo.data.split(','); const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const blob = new Blob([u8], { type: h.slice(5).split(';')[0] }); const r = await fetch('/api/media?name=' + encodeURIComponent(logo.name), { method: 'POST', body: blob }); logoOk = r.ok; } catch { logoOk = false; }
        }
        lib = d; ensureDefaults(); if (!logoOk) { lib.settings.theme.logoImg = ROHI_PIC; lib.settings.theme.logoFull = true; }
        ui.live = null; ui.sel = plan().items[0] || lib.songs[0]?.id; saveNow(); closeDlg(); await loadMedia(); renderAll(); renderLook(); toast(logoOk ? 'Library restored' : 'Library restored; the logo image could not be loaded, so the ROHI picture is used');
      };
    });
  }
  $('fileRestore').onchange = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    const d = parseBackup(await f.text()); if (!d) { toast('That file is not a ROHI backup'); return; } confirmRestore(d, f.name);
  };
  function restoreLib() {
    if (!window.ROHI_WEB) { $('fileRestore').click(); return; }
    dialog(`<h2>Restore a backup</h2><p class="small mute" style="margin:0">Paste the backup text, or choose a saved .json file.</p><textarea id="rsT" rows="10" placeholder="Paste the backup here"></textarea><div class="small" id="rsE" style="color:var(--live)"></div><div class="row"><button class="pri" id="rsGo">Restore</button><button id="rsFile">Choose file…</button><span class="sp"></span><button id="rsC">Cancel</button></div>`, () => {
      $('rsC').onclick = closeDlg; $('rsFile').onclick = () => $('fileRestore').click();
      $('rsGo').onclick = () => { const d = parseBackup($('rsT').value.trim()); if (!d) { $('rsE').textContent = 'That text is not a ROHI backup. Copy all of it, from the first { to the last }.'; return; } confirmRestore(d, 'pasted backup'); };
    });
  }
  const menu = {
    'new-song': newSong, 'new-plan': newPlan, 'import-songs': () => $('fileTxt').click(), 'import-service': () => { setLTab('plan'); $('fileSvc').click(); }, 'import-bible': () => { setLTab('bible'); $('bImport').click(); }, 'import-media': () => $('fileMedia').click(),
    export: exportLib, restore: restoreLib, share: () => shareDlg(), find: () => { setLTab('lib'); $('libQ').focus(); $('libQ').select(); },
    next: () => step(1), prev: () => step(-1), 'clear-all': act.clearAll, 'clear-text': () => act.clearText(), 'clear-bg': act.clearBg, 'clear-lt': act.clearLt, logo: () => act.logo(), black: () => act.black(),
    screens: () => openSS(), shortcuts, remote: () => connectPhone(),
  };
  if (N) N.on('menu', (a) => menu[a] && menu[a]());
  document.addEventListener('keydown', (ev) => {
    if ($('dlg').classList.contains('on')) return;
    if (ss.open) { if (ev.key === 'Escape') { ev.preventDefault(); if (ss.tpOpen) { ss.tpOpen = false; renderSS(); } else closeSS(); } return; }
    if (present && ev.key === 'Escape') { closePresent(); return; }
    const typing = ev.target.matches('input,textarea,select,[contenteditable]');
    const k = ev.key, mod = ev.ctrlKey || ev.metaKey;
    if (mod && k.toLowerCase() === 'e') { ev.preventDefault(); toggleEdit(); return; }
    if (mod && k.toLowerCase() === 'k') { ev.preventDefault(); setLTab('bible'); $('bRef').focus(); $('bRef').select(); return; }
    if (!N) { // in a browser the desktop menu is not there, so handle its shortcuts here
      const map = { F1: 'clear-all', F2: 'clear-text', F3: 'clear-bg', F4: 'clear-lt', F5: 'logo' };
      if (map[k]) { ev.preventDefault(); menu[map[k]](); return; }
      if (mod && k.toLowerCase() === 'f') { ev.preventDefault(); menu.find(); return; }
      if (mod && k === '/') { ev.preventDefault(); shortcuts(); return; }
      if (mod && ev.shiftKey && k.toLowerCase() === 'n') { ev.preventDefault(); newPlan(); return; }
      if (mod && k.toLowerCase() === 'n') { ev.preventDefault(); newSong(); return; }
    }
    if (typing || mod || ev.altKey) return;
    if (['ArrowRight', 'PageDown', ' '].includes(k)) { ev.preventDefault(); step(1); }
    else if (['ArrowLeft', 'PageUp'].includes(k)) { ev.preventDefault(); step(-1); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { ev.preventDefault(); const p = plan().items; const i = p.indexOf(ui.sel); const j = Math.max(0, Math.min(p.length - 1, (i < 0 ? -1 : i) + (k === 'ArrowDown' ? 1 : -1))); if (p[j]) selectItem(p[j]); }
    else if (k === 'b' || k === 'B') act.black();
    else if (/^[1-9]$/.test(k)) { const i = +k - 1; if (slides(item(ui.sel))[i]) goLive(ui.sel, i); }
    else if (k === '?') shortcuts();
  });

  /* ================= start ================= */
  function renderAll() { renderLeft(); renderCenter(); renderRight(); renderClears(); renderPills(); pushLive(); }
  await Promise.all([loadVersionList(), loadMedia(), loadInfo()]);
  if (N) { ui.screens = await N.screens(); ui.displays = await N.displays(); }
  // desktop app: outputs left on last time come back on their displays (never over the display with these controls)
  if (N) {
    let n = 0;
    for (const [r] of OUT_ROLES) { const g = outputs()[r]; if (!g.on) continue; for (const x of g.list) { const d = dispOf(x); if (d && !d.operator && !ui.screens?._s?.[x.id]) { ui.screens = await N.openScreen(x.id, d.id, x.target === 'window' ? 'window' : 'fullscreen'); n++; } } }
    if (n) { renderPills(); setTimeout(() => toast(`${n === 1 ? 'One screen is' : n + ' screens are'} on again, as you left them (Screens → Screen Setup).`, null, 7000), 1500); }
  }
  setView(['left', 'mid', 'right'].includes(LS('view')) ? LS('view') : 'mid'); setLTab(ui.lt); setRTab(ui.rt); renderCenter(); renderClears(); renderPills(); pushLive();
  if (ui0.migrated || ui0.logo) dirty();
  if (fresh) toast('Welcome to ROHI. Your Sunday songs are ready in Service → Playlist.');
  else if (ui0.moved || ui0.added || ui0.planned || ui0.sheet) {
    const sh = ui0.sheet, shN = sh ? (sh.n === 1 ? 'One song' : sh.n + ' songs') + ' from the church’s song sheet ' + (sh.n === 1 ? 'is' : 'are') : '';
    toast([ui0.moved ? 'Bible verses, announcements and pictures are now in Library. The Playlist holds your Sunday songs.' : '', ui0.added && !(sh && ui0.added === sh.n) ? ui0.added + ' new Nepali songs were added to your Library.' : '', ui0.planned ? ui0.planned.join(' and ') + (ui0.planned.length === 1 ? ' is' : ' are') + ' now in your Playlist ' + plan().name + '.' : '',
      sh ? (sh.made ? shN + ' in a new Playlist for ' + fmtDate(sh.date) + '.' : shN + ' now in your Playlist ' + sh.name + ' (' + fmtDate(sh.date) + ').') : ''].filter(Boolean).join(' '), null, ui0.planned || sh ? 9000 : undefined); dirty(); }
  window.__rohi = { lib: () => lib, ui, step, goLive, save: () => saveNow() };

})();
