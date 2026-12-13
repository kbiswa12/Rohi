{
  const q = new URLSearchParams(location.search);
  const role = ['audience', 'stage', 'stream'].includes(q.get('role')) ? q.get('role') : 'audience';
  document.title = 'ROHI · ' + ({ audience: 'Audience', stage: 'Stage Display', stream: 'Livestream' })[role];
  // one screen of Screen Setup (audience, audience-2 …): its own colour, corner pin, key and delay; none for a plain browser source
  const sid = ROHI.SCREEN_ID.test(q.get('sid') || '') && q.get('sid').split('-')[0] === role ? q.get('sid') : '';
  const stage = new ROHI.Output(document.getElementById('s'), role, { window: q.get('window') === '1', sid, title: ({ audience: 'Audience', stage: 'Stage display', stream: 'Livestream' })[role] });
  if (role === 'stream' && q.get('window') !== '1') { document.documentElement.classList.add('transparent'); document.body.classList.add('transparent'); }
  stage.update({ logo: role === 'audience', bg: { type: 'gradient', id: 'midnight' }, stream: { bg: 'transparent', layout: 'lower' } });
  const st = document.getElementById('st');
  let pin = q.get('pin') || sessionStorage.getItem('rohi-pin') || '';
  let conn;
  function go() {
    conn = ROHI.connect(window.ROHI_WEB_CONNECT ? 'screen:' + (sid || role) : 'screen', (m) => { // the web edition says which output this tab is
      if (m.t === 'state') { stage.off = (m.ts || Date.now()) - Date.now(); stage.update(m.s); }
    }, (s, why) => {
      st.classList.toggle('on', s !== 'open'); st.textContent = s === 'open' ? '' : s === 'denied' ? 'PIN needed' : 'Reconnecting to ROHI…';
      if (s === 'denied') { document.getElementById('pin').classList.add('on'); document.getElementById('pe').textContent = why === 'Too many tries' ? 'Too many wrong tries. Wait a few minutes, then try again.' : why === 'PIN changed' ? 'The PIN was changed. Enter the new one.' : pin ? 'That PIN did not work.' : ''; }
      if (s === 'open' && pin) sessionStorage.setItem('rohi-pin', pin);
    }, pin);
  }
  document.getElementById('pf').addEventListener('submit', (e) => { e.preventDefault(); pin = document.getElementById('pv').value.trim(); document.getElementById('pin').classList.remove('on'); conn && conn.close(); go(); });
  go();
}
