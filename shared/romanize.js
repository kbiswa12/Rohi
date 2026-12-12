/* ROHI Worship: Nepali (Devanagari) → Romanized Nepali, the way churches write it for singing.
   style: { aa: 'aa'|'a', chh: 'ch'|'chh', wa: 'b'|'w'|'v', long: 'i'|'ee' } */
(function () {
  'use strict';
  const R = (window.ROHI = window.ROHI || {});
  R.ROMAN_DEFAULT = { aa: 'aa', chh: 'ch', wa: 'b', long: 'i' };
  const CONS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'w', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
    'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y', 'ऱ': 'r', 'ळ': 'l',
  };
  const NUKTA = { 'क': 'क़', 'ख': 'ख़', 'ग': 'ग़', 'ज': 'ज़', 'ड': 'ड़', 'ढ': 'ढ़', 'फ': 'फ़', 'य': 'य़' };
  const VOW = { 'अ': 'a', 'आ': 'AA', 'इ': 'i', 'ई': 'II', 'उ': 'u', 'ऊ': 'UU', 'ऋ': 'ri', 'ॠ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऍ': 'e', 'ऑ': 'o', 'ऎ': 'e', 'ऒ': 'o' };
  const MAT = { 'ा': 'AA', 'ि': 'i', 'ी': 'II', 'ु': 'u', 'ू': 'UU', 'ृ': 'ri', 'ॄ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॅ': 'e', 'ॉ': 'o', 'ॆ': 'e', 'ॊ': 'o', 'ॢ': 'li' };
  const LABIAL = new Set(['प', 'फ', 'ब', 'भ', 'म']);
  const I_SOUNDS = new Set(['ि', 'ी']);
  // endings that join a word but are their own syllables: the word before them still loses its last "a" (जीवनको → jiwanko)
  const SUFFIX = ['द्वारा', 'भन्दा', 'देखि', 'सम्म', 'हरूले', 'हरूको', 'हरूमा', 'हरू', 'लाई', 'बाट', 'सँग', 'संग', 'तिर', 'को', 'का', 'की', 'कै', 'मा', 'मै', 'ले'];
  const isCons = (c) => c in CONS;

  function units(w) {
    const out = [];
    for (let i = 0; i < w.length; i++) {
      let c = w[i];
      if (c === '‌' || c === '‍') continue;
      if (isCons(c)) {
        if (w[i + 1] === '़' && NUKTA[c]) { c = NUKTA[c]; i++; }
        const u = { t: 'C', ch: c, v: null, hal: false, nas: '' };
        let j = i + 1; while (w[j] === '‌' || w[j] === '‍') j++;
        if (w[j] === '्') { u.hal = true; i = j; } else if (w[j] in MAT) { u.v = w[j]; i = j; }
        out.push(u);
      } else if (c in VOW) out.push({ t: 'V', ch: c, nas: '' });
      else if (c === 'ं' || c === 'ँ') { const p = out.at(-1); if (p) p.nas = c; }
      else if (c === 'ः') { const p = out.at(-1); if (p) p.vis = true; }
      else if (c >= '०' && c <= '९') out.push({ t: 'D', ch: String(c.charCodeAt(0) - 0x966) });
      else if (c === 'ॐ') out.push({ t: 'D', ch: 'om' });
      // ऽ and stray signs are skipped
    }
    return out;
  }
  // Nepali drops the last inherent "a" (नाम naam) but keeps it in one-letter words (म ma), after a joined letter (धर्म dharma),
  // on the verb ending छ (गाउँछ gaauncha) and after इ/ई + य (प्रिय priya)
  function keepFinalA(us) {
    const L = us.at(-1); if (!L || L.t !== 'C' || L.v || L.hal) return true;
    if (us.length === 1) return true;
    const P = us.at(-2);
    if (P.t === 'C' && P.hal) return true;
    if (L.ch === 'छ') return true;
    if (L.ch === 'य' && ((P.t === 'C' && I_SOUNDS.has(P.v)) || (P.t === 'V' && (P.ch === 'इ' || P.ch === 'ई')))) return true;
    if (L.nas) return true;
    // negative verbs keep it: छैन chhaina, होइन hoina, गर्दैन gardaina
    if (L.ch === 'न' && ((P.t === 'C' && P.v === 'ै') || (P.t === 'V' && (P.ch === 'इ' || P.ch === 'ए' || P.ch === 'ऐ')))) return true;
    return false;
  }
  function emit(us, st) {
    let s = ''; const keep = keepFinalA(us);
    const vw = (x) => x.replace('AA', st.aa === 'a' ? 'a' : 'aa').replace('II', st.long === 'ee' ? 'ee' : 'i').replace('UU', st.long === 'ee' ? 'oo' : 'u');
    us.forEach((u, k) => {
      const prev = us[k - 1], next = us[k + 1];
      if (u.t === 'D') { s += u.ch; return; }
      if (u.t === 'V') {
        if (u.ch === 'ए' && prev && /[aeiou]$/.test(s)) s += 'y';
        s += vw(VOW[u.ch]);
      } else {
        let c = CONS[u.ch];
        if (u.ch === 'व') c = st.wa === 'b' ? (prev && prev.t === 'C' && prev.hal ? 'w' : 'b') : st.wa;
        if (u.ch === 'छ') c = st.chh === 'chh' ? 'chh' : 'ch';
        if (u.ch === 'ज' && u.hal && next && next.ch === 'ञ') c = 'g';
        if (u.ch === 'ञ' && prev && prev.ch === 'ज' && prev.hal) c = 'y';
        s += c;
        if (u.hal) { /* no vowel */ } else if (u.v) s += vw(MAT[u.v]);
        else if (next && next.t === 'V' && next.ch === 'अ') { /* एकअर्का ekarkaa */ }
        else if (k < us.length - 1 || keep) s += 'a';
      }
      if (u.nas === 'ँ' && !next && u.t === 'C' && !u.v && !u.hal) { /* डराउँदिनँ daraaundina */ }
      else if (u.nas) s += u.nas === 'ं' && next && next.t === 'C' && LABIAL.has(next.ch) ? 'm' : 'n';
      if (u.vis) s += 'h';
    });
    return s;
  }
  const NAMES = /^(येशू|येसु|ख्रीष्ट|ख्रिष्ट|इम्मानुएल|नेपाल|मरियम|दाऊद|बेथलेहेम|यरूशलेम|इस्राएल|पावल|पत्रुस|मोशा|अब्राहाम)/;
  function word(w, st) {
    const r = word0(w, st); return NAMES.test(w) ? r.charAt(0).toUpperCase() + r.slice(1) : r;
  }
  function word0(w, st) {
    for (const x of SUFFIX) {
      if (w.length > x.length && w.endsWith(x)) {
        const stem = w.slice(0, -x.length);
        if (/[्‌‍]$/.test(stem) || !units(stem).length) continue;
        return emit(units(stem), st) + emit(units(x), st);
      }
    }
    return emit(units(w), st);
  }
  R.romanizeLine = (line, style) => {
    const st = { ...R.ROMAN_DEFAULT, ...(style || {}) };
    let t = String(line || '').replace(/\s*[।॥]+[\s।॥]*$/, '');
    t = t.replace(/[ऀ-ॣ०-ॿ‌‍]+/g, (w) => (/[ऀ-ॿ]/.test(w) ? word(w, st) : w));
    t = t.replace(/\s*[।॥]+\s*/g, '. ').replace(/\s+([,.!?;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
    return t.replace(/^([^A-Za-z]*)([a-z])/, (m, a, b) => a + b.toUpperCase());
  };
  R.romanize = (text, style) => String(text || '').split('\n').map((l) => R.romanizeLine(l, style)).join('\n');
  R.romanizeTitle = (text, style) => R.romanizeLine(text, style).replace(/(^|[\s(“"'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
})();
