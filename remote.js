{
  const $ = (id) => document.getElementById(id); const e = ROHI.esc;
  let pin = new URLSearchParams(location.search).get('pin') || localStorage.getItem('rohi-remote-pin') || '';
  let conn = null, S = null, off = 0;
  const cmd = (c) => conn && conn.send({ t: 'cmd', c });
  function start() {
    $('login').classList.remove('on'); $('app').hidden = false;
    conn = ROHI.connect('remote', (m) => { if (m.t === 'state') { S = m.s; off = (m.ts || Date.now()) - Date.now(); render(); if (window.ROHI_WEB) hint(); } }, (st, why) => {
      $('dot').classList.toggle('on', st === 'open');
      if (st === 'open') localStorage.setItem('rohi-remote-pin', pin);
      if (st === 'denied' && window.ROHI_WEB) { owner = false; hint(); return; }
      if (st === 'denied') { localStorage.removeItem('rohi-remote-pin'); $('app').hidden = true; $('login').classList.add('on'); $('lerr').textContent = why === 'PIN changed' ? 'The PIN was changed. Enter the new one.' : why === 'Too many tries' ? 'Too many wrong tries. Wait a few minutes, then try again.' : 'That PIN did not work.'; }
    }, pin);
  }
  $('lf').addEventListener('submit', (ev) => { ev.preventDefault(); pin = $('pin').value.trim(); conn && conn.close(); start(); });
  $('out').onclick = () => { localStorage.removeItem('rohi-remote-pin'); conn && conn.close(); $('app').hidden = true; $('login').classList.add('on'); };
  $('prev').onclick = () => cmd({ a: 'step', d: -1 }); $('next').onclick = () => cmd({ a: 'step', d: 1 });
  $('black').onclick = () => cmd({ a: 'black', v: !(S && S.black) }); $('clear').onclick = () => cmd({ a: 'clear', v: !(S && S.clear) });
  $('logo').onclick = () => cmd({ a: 'logo', v: !(S && S.logo) }); $('all').onclick = () => cmd({ a: 'clearAll' });
  $('tStart').onclick = () => cmd({ a: 'timer', op: 'start' }); $('tPause').onclick = () => cmd({ a: 'timer', op: 'pause' }); $('tReset').onclick = () => cmd({ a: 'timer', op: 'reset' });
  $('msend').onclick = () => { const t = $('mtxt').value.trim(); if (t) cmd({ a: 'msg', text: t, on: true }); };
  $('mtxt').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('msend').click(); });
  $('mhide').onclick = () => cmd({ a: 'msg', on: false });
  $('slides').onclick = (ev) => { const b = ev.target.closest('[data-i]'); if (b && S && S.rc && S.rc.cur) cmd({ a: 'go', id: S.rc.cur.id, i: +b.dataset.i }); };
  // picking a Playlist item opens its slides
  $('items').onclick = (ev) => { const b = ev.target.closest('[data-id]'); if (b) { cmd({ a: 'select', id: b.dataset.id }); tab('slides'); } };
  // tabs: Slides, Playlist, Lower thirds, Timer and message; the last one chosen is kept on this phone
  const TABS = ['slides', 'plan', 'lt', 'more'];
  function tab(t) {
    if (!TABS.includes(t)) t = 'slides';
    for (const x of TABS) { $('p-' + x).hidden = x !== t; $('tb-' + x).setAttribute('aria-selected', String(x === t)); }
    try { localStorage.setItem('rohi-remote-tab', t); } catch {}
    $('main').scrollTop = 0; if (t === 'slides') showLive(true);
  }
  $('tabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) tab(b.dataset.t); };
  let liveKey = '';
  function showLive(force) {
    const b = $('slides').querySelector('.lv'); const k = b ? b.dataset.i + '|' + $('curT').textContent : '';
    if (b && !$('p-slides').hidden && (force || k !== liveKey)) b.scrollIntoView({ block: 'nearest' });
    liveKey = k;
  }
  tab((() => { try { return localStorage.getItem('rohi-remote-tab'); } catch { return ''; } })());
  $('lts').onclick = (ev) => { const b = ev.target.closest('[data-lt]'); if (b) cmd({ a: 'lt', id: b.dataset.lt }); };
  function render() {
    if (!S) return; const rc = S.rc || {};
    const sl = S.slide;
    $('lab').textContent = [S.itemTitle, sl && sl.label].filter(Boolean).join(' · ') || 'Nothing live';
    $('txt').innerHTML = S.black ? '<span style="color:var(--mute)">Screen is black</span>' : sl ? (sl.kind === 'bible' ? `<div class="ref">${e(ROHI.refText(sl))}</div>` : '') + e(ROHI.slideText(sl, (S.theme || {}).langs)).replace(/ \/ /g, '<br>') : '<span style="color:var(--mute)">Nothing live</span>';
    $('txt').style.fontFamily = ROHI.isDev($('txt').textContent) ? '"Noto Sans Devanagari",Inter,sans-serif' : '';
    $('nx').textContent = S.next ? 'Next: ' + S.next.label + ' · ' + ROHI.slideText(S.next, (S.theme || {}).langs) : S.nextItemTitle ? 'Next item: ' + S.nextItemTitle : '';
    $('black').classList.toggle('on', !!S.black); $('clear').classList.toggle('on', !!S.clear); $('logo').classList.toggle('on', !!S.logo);
    const cur = rc.cur; $('curT').textContent = cur ? cur.title : 'Slides';
    $('slides').innerHTML = cur ? cur.slides.map(([l, t], i) => `<button data-i="${i}" class="${rc.live && rc.live.id === cur.id && rc.live.i === i ? 'lv' : ''}"><small>${i + 1}</small><span>${e(l)} · ${e(t)}</span></button>`).join('') : '';
    $('planT').textContent = rc.plan ? rc.plan.name : 'Playlist';
    $('items').innerHTML = (rc.plan ? rc.plan.items : []).map((x, i) => `<button data-id="${e(x.id)}" class="${cur && cur.id === x.id ? 'sel' : ''} ${rc.live && rc.live.id === x.id ? 'lv' : ''}"><small>${i + 1}</small><span>${e(x.title)}</span></button>`).join('');
    $('lts').innerHTML = (rc.lts || []).map((x) => `<button data-lt="${e(x.id)}" class="${S.lt && S.lt.on && S.lt.id === x.id ? 'sel' : ''}"><span>${e(x.title)}${x.sub ? ' · ' + e(x.sub) : ''}</span></button>`).join('') + (S.lt && S.lt.on ? '<button data-lt="">Hide lower third</button>' : '');
    $('mtxt').placeholder = S.msg && S.msg.on ? 'Showing: ' + S.msg.text : 'e.g. Repeat chorus';
    $('slidesE').textContent = cur ? 'This item has no slides.' : 'No song chosen yet. Choose one in Playlist.'; $('slidesE').hidden = !!(cur && cur.slides.length);
    $('itemsE').hidden = !!(rc.plan && rc.plan.items.length); $('ltsE').hidden = !!(rc.lts && rc.lts.length);
    $('ltDot').hidden = !(S.lt && S.lt.on); $('moreDot').hidden = !((S.msg && S.msg.on) || (S.timer && S.timer.running));
    showLive(false);
  }
  setInterval(() => { const v = S && ROHI.timerValue(S.timer, Date.now() + off); $('tm').textContent = v ? (S.timer.label ? S.timer.label + ' ' : '') + v.text : 'No timer'; }, 250);
  // Claude link: this page is the owner's phone following the computer through Claude's room (shared/web-shim.js)
  let owner = true; const t0 = Date.now();
  function hint() {
    if (!window.ROHI_WEB) return; const ri = window.ROHI_ROOM_INFO || { state: 'wait' }; let t = '';
    if (window.ROHI_SITE) t = !S && Date.now() - t0 > 2500 ? 'Open ROHI in another tab or window of this browser: this remote follows it. A phone remote needs the ROHI app for Windows or Mac (phones join it over Wi-Fi).' : '';
    else if (!owner) t = 'Only the owner of this link can control it from a phone. Sign in to Claude with the account that made it.';
    else if (!S && Date.now() - t0 > 2500) t = ri.state === 'off' ? 'This phone can’t reach the computer from this view. Open the link in the Claude app or at claude.ai, signed in with the account that made it, on the computer and on the phone.'
      : ri.state === 'wait' ? 'Connecting…' : ri.ops ? 'Connecting to the computer…' : 'Open ROHI on the computer with this same link, signed in to Claude with the same account. This phone follows it as soon as it is open.';
    $('note').textContent = t; $('note').hidden = !t;
  }
  if (window.ROHI_WEB) {
    $('out').textContent = 'Full app'; $('out').onclick = () => { conn && conn.close(); location.href = 'index.html'; };
    addEventListener('rohi-room', hint); setInterval(hint, 1000);
  }
  if (pin || window.ROHI_WEB || location.hostname === '127.0.0.1' || location.hostname === 'localhost') start(); else $('login').classList.add('on');
}
