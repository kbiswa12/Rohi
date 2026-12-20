/* ROHI Worship shared engine: data helpers, Bible references, slide building,
   motion backgrounds and the Stage renderer used by every screen and preview. */
(function (G) {
  'use strict';
  const R = {};
  R.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  R.uid = () => Math.random().toString(36).slice(2, 10);
  R.norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').replace(/([a-z])\1+/g, '$1').trim();
  R.ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  R.nextSunday = (from) => { const d = from ? new Date(from + 'T12:00:00') : new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || (from ? 7 : 0))); return R.ymd(d); };
  R.isDev = (s) => /[ऀ-ॿ]/.test(s || '');
  R.mmss = (ms) => { const neg = ms < 0; ms = Math.abs(ms); const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (neg ? '+' : '') + (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  /* ---------- Bible books & references ---------- */
  const B = {};
  B.EN = 'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Songs|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation'.split('|');
  B.NP = 'उत्पत्ति|प्रस्थान|लेवी|गन्ती|व्यवस्था|यहोशू|न्यायकर्ता|रूथ|१ शमूएल|२ शमूएल|१ राजा|२ राजा|१ इतिहास|२ इतिहास|एज्रा|नहेम्याह|एस्तर|अय्यूब|भजनसंग्रह|हितोपदेश|उपदेशक|श्रेष्ठगीत|यशैया|यर्मिया|विलाप|इजकिएल|दानियल|होशे|योएल|आमोस|ओबदिया|योना|मीका|नहूम|हबकूक|सपन्याह|हाग्गै|जकरिया|मलाकी|मत्ती|मर्कूस|लूका|यूहन्ना|प्रेरित|रोमी|१ कोरिन्थी|२ कोरिन्थी|गलाती|एफिसी|फिलिप्पी|कलस्सी|१ थेसलोनिकी|२ थेसलोनिकी|१ तिमोथी|२ तिमोथी|तीतस|फिलेमोन|हिब्रू|याकूब|१ पत्रुस|२ पत्रुस|१ यूहन्ना|२ यूहन्ना|३ यूहन्ना|यहूदा|प्रकाश'.split('|');
  B.CODE = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
  B.ALIAS = 'gen ge gn utpatti|exo ex exod prasthan|lev lv lebi|num nu ganti|deu dt deut byabastha vyavastha|jos josh yahoshu|jdg judg nyayakarta|rut ru ruth|1sa 1sam 1shamuel|2sa 2sam 2shamuel|1ki 1kgs 1raja|2ki 2kgs 2raja|1ch 1chr 1itihas|2ch 2chr 2itihas|ezr ezra|neh nahemyah|est esth ester|job jb ayyub|ps psa psalm pss bhajan bhajansangraha|pro prov pr hitopadesh|ecc eccl qoh updeshak|sng sos song songofsolomon shreshthageet|isa is yashaiya|jer yarmiya|lam bilap vilap|ezk eze ezek ijakiel|dan dn daniyal|hos hoshe|jol jl joel yoel|amo am amos|oba ob obad obadiya|jon jnh jonah yona|mic mika|nam nah nahum|hab habakkuk|zep zeph sapanyah|hag haggai|zec zech jakariya|mal malaki|mat mt matt matti|mrk mk mar mark markus|luk lk luke luka|jhn jn joh john yuhanna|act ac acts prerit|rom ro romi|1co 1cor 1korinthi|2co 2cor 2korinthi|gal galati|eph ephisi ephesi|php phil philippi|col kalassi|1th 1thess 1thessaloniki|2th 2thess 2thessaloniki|1ti 1tim 1timothi|2ti 2tim 2timothi|tit titas|phm philem philemon|heb hibru|jas jam jms yakub|1pe 1pet 1patrus|2pe 2pet 2patrus|1jn 1jo 1john 1yuhanna|2jn 2jo 2john 2yuhanna|3jn 3jo 3john 3yuhanna|jud jude yahuda|rev re rv prakash'.split('|').map((x) => x.split(' '));
  B.D2A = (t) => String(t).replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  B.A2D = (t) => String(t).replace(/[0-9]/g, (d) => '०१२३४५६७८९'[d]);
  const bkey = (t) => B.D2A(t).toLowerCase().replace(/[\s.‌‍]/g, '');
  B.findBook = (t) => {
    const k = bkey(t); if (!k) return -1;
    for (let i = 0; i < 66; i++) if (bkey(B.EN[i]) === k || bkey(B.NP[i]) === k || B.CODE[i].toLowerCase() === k || B.ALIAS[i].includes(k)) return i;
    for (let i = 0; i < 66; i++) if (k.length >= 2 && (bkey(B.EN[i]).startsWith(k) || bkey(B.NP[i]).startsWith(k) || B.ALIAS[i].some((a) => a.length > 3 && a.startsWith(k)))) return i;
    return -1;
  };
  B.parseRef = (t) => {
    const m = B.D2A(t).trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/);
    if (!m) { const b = B.findBook(t); return b >= 0 ? { b, c: 1, v1: 0, v2: 0 } : null; }
    const b = B.findBook(m[1]); if (b < 0) return null;
    return { b, c: +m[2], v1: m[3] ? +m[3] : 0, v2: m[4] ? +m[4] : m[3] ? +m[3] : 0 };
  };
  B.range = (arr) => { const out = []; let a = arr[0], p = arr[0]; for (const v of arr.slice(1).concat(NaN)) { if (v === p + 1) { p = v; continue; } out.push(a === p ? '' + a : a + '–' + p); a = p = v; } return out.join(', '); };
  B.BUILTIN = [
    { id: 'npiulb', ab: 'NULB', lang: 'ne', name: 'नेपाली · Unlocked Literal Bible', lic: 'Nepali Unlocked Literal Bible © 2019 Door43 World Missions Community, CC BY-SA 4.0' },
    { id: 'kjv', ab: 'KJV', lang: 'en', name: 'English · King James Version', lic: 'King James Version (Cambridge Paragraph text), public domain' },
    { id: 'web', ab: 'WEB', lang: 'en', name: 'English · World English Bible', lic: 'World English Bible, public domain' },
    { id: 'hinirv', ab: 'IRV', lang: 'hi', name: 'हिन्दी · Indian Revised Version', lic: 'Hindi Indian Revised Version © 2017–2019 Bridge Connectivity Solutions, CC BY-SA 4.0' },
    { id: 'hincv', ab: 'HCV', lang: 'hi', name: 'हिन्दी · Biblica® Open Hindi Contemporary Version', lic: 'Biblica® Open Hindi Contemporary Version © 1978, 2009, 2016, 2019 Biblica, Inc., CC BY-SA 4.0' },
  ];
  R.Bible = B;

  /* ---------- slides ---------- */
  R.CATS = { bhajan: 'Nepali Bhajan', nepali_praise: 'Nepali Praise & Worship', english_worship: 'English Worship', hindi: 'Hindi Christian', custom: 'Custom' };
  R.slidesFor = (it, per) => {
    if (!it) return [];
    if (it.kind === 'bible') return (it.verses || []).map((v, i) => ({ key: 'v' + i, label: v.n, kind: 'bible', texts: v.t, vers: it.vers || [], ref: v.n, refNp: v.np }));
    if (it.kind === 'text') return (it.pages || []).map((p, i) => ({ key: 'p' + i, label: p.title || 'Page ' + (i + 1), kind: 'text', title: p.title, body: p.body, auto: it.auto || 0 }));
    if (it.kind === 'media') return [{ key: 'm', label: it.title || it.media?.name, kind: 'media', media: it.media }];
    const out = []; per = it.per || per || 2;
    (it.arr || []).forEach((sid, ai) => {
      const sec = (it.sections || []).find((x) => x.id === sid); if (!sec) return;
      const n = Math.max(1, Math.ceil(sec.lines.length / per));
      for (let c = 0; c < n; c++) {
        const key = sid + ':' + per + ':' + c; const lock = it.locks && it.locks[key];
        out.push({ key, ai, label: sec.label + (n > 1 ? ' ' + (c + 1) + '/' + n : '') + (sec.rep > 1 ? ' ×' + sec.rep : ''), kind: 'lyrics', lines: lock ? lock.lines : sec.lines.slice(c * per, c * per + per), locked: !!lock, type: sec.type });
      }
    });
    return out;
  };
  R.refText = (sl) => { if (!sl) return ''; const np = sl.refNp && (sl.texts || []).some((x) => x && R.isDev(x)); return [np ? sl.refNp : '', sl.ref || sl.label || ''].filter(Boolean).join(' · '); };
  R.slideText = (sl, langs) => {
    if (!sl) return '';
    if (sl.kind === 'bible') return (sl.texts || []).filter(Boolean)[0] || '';
    if (sl.kind === 'text') return [sl.title, sl.body].filter(Boolean).join(' · ');
    if (sl.kind === 'media') return sl.label || '';
    return (sl.lines || []).map((l) => (langs && langs.np && l.np) ? l.np : (l.ro || l.np || l.en)).join(' / ');
  };

  /* content markup for audience / stream */
  R.contentHTML = (sl, th, compact) => {
    if (!sl || sl.kind === 'media') return '';
    const e = R.esc; th = th || {}; const sc = (th.scale || 1) * (compact ? 0.62 : 1);
    const up = th.upper ? ' up' : '';
    if (sl.kind === 'bible') {
      const t = (sl.texts || []).filter(Boolean); const chars = t.reduce((a, x, i) => a + x.length * (i ? 0.7 : 1), 0);
      const fs = Math.min(5.6, 70 / Math.sqrt(Math.max(1, chars))) * sc;
      return `<div class="c-bible" data-fs0="${fs.toFixed(3)}" style="--fs:${fs.toFixed(3)}cqw">${t.map((x, i) => `<p class="b${i}${R.isDev(x) ? ' dev' : ''}">${e(x)}</p>`).join('')}<p class="ref">${e(R.refText(sl))}${sl.vers && sl.vers.length ? ' · ' + e(sl.vers.join(' / ')) : ''}</p></div>`;
    }
    if (sl.kind === 'text') {
      const len = (sl.title || '').length + (sl.body || '').length;
      const fs = Math.min(5.2, 64 / Math.sqrt(Math.max(1, len))) * sc;
      return `<div class="c-text${up}" style="--fs:${fs.toFixed(2)}cqw">${sl.title ? `<h1>${e(sl.title)}</h1>` : ''}${sl.body ? `<p>${e(sl.body).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
    }
    const L = th.langs || { np: 1, ro: 1, en: 0 };
    const pick = (l) => { const p = ['np', 'ro', 'en'].filter((k) => L[k] && l[k]); return p.length ? p : ['np', 'ro', 'en'].filter((k) => l[k]).slice(0, 1); };
    const rows = (sl.lines || []).reduce((a, l) => a + Math.max(1, pick(l).length), 0);
    const fs = Math.min(7, 26 / Math.max(1, rows)) * sc;
    const gl = th.lstyle === 'glow' ? ' lg-glow' : ''; // Look → Lyric style: Gradient glow
    return `<div class="c-lyr${up}${gl}" data-fs0="${fs.toFixed(3)}" style="--fs:${fs.toFixed(3)}cqw">${(sl.lines || []).map((l) => {
      const parts = pick(l);
      const primary = parts[0];
      return `<div class="ln">${parts.map((k) => `<span class="${k}${k === primary ? ' pri' : ''}">${e(l[k])}</span>`).join('')}</div>`;
    }).join('')}</div>`;
  };

  // Shrink a Bible verse (with its reference) or a song slide with long lines until it fits its box (.cl).
  // Sizes are in cqw, so a fit holds at any size of the same screen shape. Returns false when the box is not laid out yet.
  R.fitBox = (cl) => {
    const el = cl && cl.querySelector('.c-bible, .c-lyr'); const fs0 = el && +el.dataset.fs0; if (!fs0) return false;
    if (el.dataset.shrunk) { el.style.setProperty('--fs', fs0.toFixed(3) + 'cqw'); delete el.dataset.shrunk; }
    const cs = getComputedStyle(cl); const avail = cl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); if (!(avail > 0)) return false;
    let fs = fs0;
    for (let i = 0; i < 8 && el.offsetHeight > avail && fs > 1.2; i++) { fs = Math.max(1.2, fs * Math.min(0.96, Math.sqrt(avail / el.offsetHeight))); el.style.setProperty('--fs', fs.toFixed(3) + 'cqw'); el.dataset.shrunk = 1; }
    return true;
  };

  /* ---------- timers ---------- */
  R.timerValue = (t, now) => {
    if (!t || !t.mode) return null;
    if (t.mode === 'countdown') { const ms = t.running ? t.endAt - now : (t.remain ?? t.dur ?? 0); return { ms, text: R.mmss(Math.max(-359999000, ms)), over: ms < 0 }; }
    if (t.mode === 'until') {
      const [h, m] = String(t.target || '10:00').split(':').map(Number); const d = new Date(now); d.setHours(h || 0, m || 0, 0, 0);
      const ms = d.getTime() - now; return { ms, text: R.mmss(ms), over: ms < 0 };
    }
    if (t.mode === 'stopwatch') { const ms = t.running ? now - t.startAt : (t.elapsed || 0); return { ms, text: R.mmss(ms), over: t.limit ? ms > t.limit * 1000 : false }; }
    return null;
  };

  /* ---------- motion backgrounds (procedural, no video files needed) ---------- */
  const PAL = {
    purple: ['#0B0F1A', '#1E1A4A', '#8B7FD6', '#A78BFA', '#E9E4FF'],
    blue: ['#050B18', '#0B2A52', '#2F80ED', '#56CCF2', '#DDF4FF'],
    gold: ['#140C05', '#3B2208', '#E0A33A', '#FFD27A', '#FFF4DA'],
    green: ['#04120D', '#0B3B2C', '#2FB67C', '#7BE0B0', '#E3FFF1'],
    rose: ['#16060E', '#45122B', '#E0577F', '#FF9BB8', '#FFE6EE'],
    mono: ['#060607', '#1C1C22', '#8C8C99', '#C8C8D2', '#FFFFFF'],
  };
  R.PALETTES = Object.keys(PAL);
  R.PAL = PAL;
  function rnd(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const M = {};
  M.aurora = { name: 'Aurora', init: () => ({}), draw(c, w, h, t, s, p) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      c.beginPath(); const y0 = h * (0.25 + k * 0.13);
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 40) c.lineTo(x, y0 + Math.sin(x / w * 6 + t * (0.25 + k * 0.07) + k) * h * 0.08 + Math.sin(x / w * 13 - t * 0.4) * h * 0.03);
      c.lineTo(w, h); c.closePath();
      const gg = c.createLinearGradient(0, y0 - h * 0.15, 0, h); gg.addColorStop(0, hexA(p[2 + (k % 2)], 0.0)); gg.addColorStop(0.25, hexA(p[2 + (k % 2)], 0.22)); gg.addColorStop(1, hexA(p[1], 0)); c.fillStyle = gg; c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.bokeh = { name: 'Bokeh', init(w, h) { const r = rnd(7); return { d: Array.from({ length: 46 }, () => ({ x: r(), y: r(), r: 0.02 + r() * 0.07, v: 0.004 + r() * 0.012, ph: r() * 6.28, c: r() < 0.5 ? 2 : 3 })) }; }, draw(c, w, h, t, s, p) {
    const g = c.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 0.6, w * 0.9); g.addColorStop(0, p[1]); g.addColorStop(1, p[0]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (const d of s.d) {
      const y = ((d.y - t * d.v) % 1 + 1) % 1, x = d.x + Math.sin(t * 0.3 + d.ph) * 0.02, r = d.r * w * 0.5, a = 0.12 + 0.1 * Math.sin(t * 0.8 + d.ph);
      const gg = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r); gg.addColorStop(0, hexA(p[d.c], a)); gg.addColorStop(0.7, hexA(p[d.c], a * 0.6)); gg.addColorStop(1, hexA(p[d.c], 0));
      c.fillStyle = gg; c.beginPath(); c.arc(x * w, y * h, r, 0, 6.29); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.waves = { name: 'Waves', init: () => ({}), draw(c, w, h, t, s, p) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 5; k++) {
      c.beginPath(); const base = h * (0.55 + k * 0.09);
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 48) c.lineTo(x, base + Math.sin(x / w * (3 + k) + t * (0.35 + k * 0.12) + k * 2) * h * (0.04 + k * 0.006));
      c.lineTo(w, h); c.closePath(); c.fillStyle = hexA(k % 2 ? p[2] : p[3], 0.10 + k * 0.03); c.fill();
    }
  } };
  M.rays = { name: 'Light rays', init: () => ({}), draw(c, w, h, t, s, p) {
    c.fillStyle = p[0]; c.fillRect(0, 0, w, h);
    const cx = w / 2, cy = -h * 0.15; c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI + Math.sin(t * 0.08) * 0.25 + t * 0.02, sp = 0.05 + 0.03 * Math.sin(t * 0.5 + k);
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a - sp) * w * 1.6, cy + Math.sin(a - sp) * w * 1.6); c.lineTo(cx + Math.cos(a + sp) * w * 1.6, cy + Math.sin(a + sp) * w * 1.6); c.closePath();
      const gg = c.createRadialGradient(cx, cy, 0, cx, cy, h * 1.4); gg.addColorStop(0, hexA(p[4], 0.16)); gg.addColorStop(0.5, hexA(p[3], 0.07)); gg.addColorStop(1, hexA(p[2], 0)); c.fillStyle = gg; c.fill();
    }
    const glow = c.createRadialGradient(cx, 0, 0, cx, 0, h * 0.7); glow.addColorStop(0, hexA(p[3], 0.35)); glow.addColorStop(1, hexA(p[1], 0)); c.fillStyle = glow; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  } };
  M.stars = { name: 'Starfield', init() { const r = rnd(11); return { s: Array.from({ length: 260 }, () => ({ x: r(), y: r(), z: 0.3 + r() * 0.7, ph: r() * 6.28 })) }; }, draw(c, w, h, t, s, p) {
    c.fillStyle = p[0]; c.fillRect(0, 0, w, h);
    const n = c.createRadialGradient(w * 0.7, h * 0.35, 0, w * 0.7, h * 0.35, w * 0.6); n.addColorStop(0, hexA(p[2], 0.22)); n.addColorStop(1, hexA(p[1], 0)); c.fillStyle = n; c.fillRect(0, 0, w, h);
    for (const st of s.s) { const x = ((st.x + t * 0.004 * st.z) % 1) * w, a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 * st.z + st.ph)); c.fillStyle = hexA(p[4], a * st.z); c.beginPath(); c.arc(x, st.y * h, Math.max(0.6, st.z * w / 900), 0, 6.29); c.fill(); }
  } };
  M.flow = { name: 'Color flow', init: () => ({}), draw(c, w, h, t, s, p) {
    c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const x = w * (0.5 + 0.38 * Math.sin(t * (0.11 + k * 0.03) + k * 1.7)), y = h * (0.5 + 0.38 * Math.cos(t * (0.09 + k * 0.025) + k)), r = w * (0.35 + 0.1 * Math.sin(t * 0.2 + k));
      const gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, hexA(p[1 + (k % 3)], 0.45)); gg.addColorStop(1, hexA(p[1], 0)); c.fillStyle = gg; c.fillRect(0, 0, w, h);
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.embers = { name: 'Rising light', init() { const r = rnd(5); return { e: Array.from({ length: 90 }, () => ({ x: r(), y: r(), v: 0.02 + r() * 0.05, s: 0.6 + r() * 2.2, ph: r() * 6.28 })) }; }, draw(c, w, h, t, s, p) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (const e of s.e) { const y = (((e.y - t * e.v) % 1) + 1) % 1, x = e.x + Math.sin(t * 0.7 + e.ph) * 0.015, a = Math.min(1, y * 1.6) * 0.8, r = e.s * w / 900;
      const gg = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * 6); gg.addColorStop(0, hexA(p[4], a)); gg.addColorStop(0.3, hexA(p[3], a * 0.5)); gg.addColorStop(1, hexA(p[2], 0)); c.fillStyle = gg; c.fillRect(x * w - r * 6, y * h - r * 6, r * 12, r * 12); }
    c.globalCompositeOperation = 'source-over';
  } };
  /* The scenes below keep the middle of the screen (where the words sit) dark and calm, and put their light near the
     edges, top or bottom. Costly parts are drawn once into a hidden canvas in init(w, h, p). */
  const layer = (w, h) => { const k = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); k.width = w; k.height = h; return k; };
  const mix = (a, b, k) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const ch = (s) => Math.round(((x >> s) & 255) * (1 - k) + ((y >> s) & 255) * k); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
  const vgrad = (c, h, a, b) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const glow = (c, x, y, r, col, a, mid) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(col, a)); if (mid) g.addColorStop(0.35, hexA(mid, a * 0.45)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  // a mountain ridge by midpoint displacement: n + 1 heights from 0 to 1
  function ridge(r, n, rough) {
    const a = new Array(n + 1).fill(0); a[0] = r(); a[n] = r(); let step = n, amp = 1;
    while (step > 1) { const half = step / 2; for (let i = half; i < n; i += step) a[i] = (a[i - half] + a[i + half]) / 2 + (r() - 0.5) * amp; amp *= rough; step = half; }
    let mn = Infinity, mx = -Infinity; for (const v of a) { mn = Math.min(mn, v); mx = Math.max(mx, v); } return a.map((v) => (v - mn) / (mx - mn || 1));
  }
  // a range of hills or mountains: top(u, v) gives the height (share of the screen from the top) at u across, v the ridge noise
  function range(c, w, h, hs, top, fill) { c.beginPath(); c.moveTo(0, h); hs.forEach((v, i) => { const u = i / (hs.length - 1); c.lineTo(u * w, h * top(u, v)); }); c.lineTo(w, h); c.closePath(); c.fillStyle = fill; c.fill(); }
  const bell = (u, m, s) => Math.exp(-(((u - m) / s) ** 2));
  M.himalaya = { name: 'Himalaya sunrise', init(w, h, p) {
    const r = rnd(23), back = layer(w, h), front = layer(w, h), b = back.getContext('2d'), f = front.getContext('2d');
    // two great massifs at the sides, a low valley in the middle where the words sit and the sun rises
    const mass = (u) => 0.25 + 0.75 * Math.max(bell(u, 0.21, 0.12), 0.88 * bell(u, 0.81, 0.1));
    const snow = b.createLinearGradient(0, h * 0.37, 0, h * 0.62); snow.addColorStop(0, mix(p[4], p[1], 0.35)); snow.addColorStop(0.22, mix(p[3], p[1], 0.55)); snow.addColorStop(0.42, mix(p[1], p[0], 0.1)); snow.addColorStop(1, mix(p[1], p[0], 0.3));
    range(b, w, h, ridge(r, 128, 0.6), (u, v) => 0.66 - 0.3 * mass(u) * (0.38 + 0.62 * v), snow);
    const mid = f.createLinearGradient(0, h * 0.6, 0, h * 0.82); mid.addColorStop(0, mix(p[3], p[1], 0.78)); mid.addColorStop(0.2, mix(p[1], p[0], 0.45)); mid.addColorStop(1, mix(p[1], p[0], 0.62));
    range(f, w, h, ridge(r, 64, 0.5), (u, v) => 0.78 - 0.13 * (0.45 + 0.55 * bell(u, 0.6, 0.3)) * (0.5 + 0.5 * v), mid);
    range(f, w, h, ridge(r, 32, 0.45), (u, v) => 0.91 - 0.07 * v, p[0]);
    return { back, front, mist: Array.from({ length: 6 }, () => ({ x: r(), y: 0.6 + r() * 0.1, v: 0.004 + r() * 0.006, s: 0.6 + r() * 0.6 })) };
  }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[0], p[1]); c.fillRect(0, 0, w, h);
    const sy = h * (0.57 - 0.03 * Math.sin(t * 0.05)), br = 0.8 + 0.2 * Math.sin(t * 0.21);
    c.globalCompositeOperation = 'lighter'; glow(c, w * 0.52, sy, h * 0.55, p[3], 0.3 * br, p[2]); glow(c, w * 0.52, sy, h * 0.08, p[4], 0.5 * br); c.globalCompositeOperation = 'source-over';
    c.drawImage(s.back, 0, 0);
    for (const m of s.mist) { const x = (((m.x + t * m.v) % 1.4) - 0.2) * w; c.save(); c.translate(x, m.y * h); c.scale(5, 1); glow(c, 0, 0, w * 0.06 * m.s, p[3], 0.11); c.restore(); }
    c.drawImage(s.front, 0, 0);
  } };
  M.cross = { name: 'Glowing cross', init(w, h, p) {
    // above the words (they sit in the middle), softly glowing
    const k = layer(w, h), g = k.getContext('2d'), cx = w / 2, top = h * 0.045, bar = h * 0.14, len = h * 0.34, bw = Math.max(2, w * 0.007), arm = h * 0.105;
    g.shadowColor = p[3]; g.shadowBlur = w * 0.035; g.fillStyle = hexA(p[4], 0.55);
    for (let i = 0; i < 3; i++) { g.fillRect(cx - bw / 2, top, bw, len); g.fillRect(cx - arm, bar - bw / 2, arm * 2, bw); }
    return { k, cx, bar };
  }, draw(c, w, h, t, s, p) {
    const g = c.createRadialGradient(s.cx, s.bar, 0, s.cx, s.bar, w * 0.75); g.addColorStop(0, p[1]); g.addColorStop(1, p[0]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const br = 0.75 + 0.25 * Math.sin(t * 0.35); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + t * 0.015, sp = 0.035; c.beginPath(); c.moveTo(s.cx, s.bar);
      c.lineTo(s.cx + Math.cos(a - sp) * w, s.bar + Math.sin(a - sp) * w); c.lineTo(s.cx + Math.cos(a + sp) * w, s.bar + Math.sin(a + sp) * w); c.closePath();
      const gg = c.createRadialGradient(s.cx, s.bar, 0, s.cx, s.bar, h * 0.9); gg.addColorStop(0, hexA(p[3], 0.07 * br)); gg.addColorStop(1, hexA(p[2], 0)); c.fillStyle = gg; c.fill();
    }
    glow(c, s.cx, s.bar, h * 0.26, p[3], 0.18 * br, p[2]);
    c.globalAlpha = 0.45 + 0.25 * br; c.drawImage(s.k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  } };
  M.clouds = { name: 'Clouds', init(w, h, p) {
    const r = rnd(31), sw = Math.max(64, Math.round(w * 0.32)), sh = Math.round(sw * 0.5), k = layer(sw, sh), g = k.getContext('2d');
    for (let i = 0; i < 14; i++) { const x = sw * (0.18 + r() * 0.64), y = sh * (0.45 + (r() - 0.5) * 0.35), rr = sh * (0.16 + r() * 0.2); glow(g, x, y, rr, p[4], 0.32); }
    return { k, sw, sh, cl: Array.from({ length: 13 }, () => ({ x: r() * 1.4, y: r() * 0.95, s: 0.5 + r() * 0.9, v: 0.003 + r() * 0.007, a: 0.14 + r() * 0.2 })) };
  }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[1], p[0]); c.fillRect(0, 0, w, h);
    glow(c, w * 0.3, -h * 0.1, h * 0.9, p[2], 0.22);
    for (const k of s.cl) {
      const x = ((k.x + t * k.v) % 1.4 - 0.2) * w, y = k.y * h, cw = w * 0.42 * k.s, ch = cw * 0.5, inMid = y > h * 0.25 && y < h * 0.75;
      c.globalAlpha = k.a * (inMid ? 0.55 : 1); c.drawImage(s.k, x - cw / 2, y - ch / 2, cw, ch);
    }
    c.globalAlpha = 1;
  } };
  // a wing: leading edge from the shoulder out to the tip, then feather tips back along the trailing edge to the body
  function wing(c, sx, sy, tx, ty, ex, ey, n) {
    c.beginPath(); c.moveTo(sx, sy); c.bezierCurveTo(sx - 0.02, sy + (ty - sy) * 0.55, tx + 0.1, ty + 0.03, tx, ty);
    const dx = ex - tx, dy = ey - ty, len = Math.hypot(dx, dy) || 1; let nx = dy / len, ny = -dx / len;
    if (nx * ((tx + ex) / 2 - sx) + ny * ((ty + ey) / 2 - sy) < 0) { nx = -nx; ny = -ny; }
    for (let i = 1; i <= n; i++) { const u0 = (i - 1) / n, u1 = i / n, um = (u0 + u1) / 2; c.quadraticCurveTo(tx + dx * um + nx * 0.05, ty + dy * um + ny * 0.05, tx + dx * u1, ty + dy * u1); }
    c.closePath(); c.fill();
  }
  function dove(c, f, a) { // a dove facing right, about one unit long; f from 0 (wings spread back) to 1 (wings raised)
    const fill = c.fillStyle; c.globalAlpha = a * 0.7;
    wing(c, 0.07, -0.06, -0.24 + 0.18 * f, -0.14 - 0.5 * f, -0.2, -0.04, 4);
    c.globalAlpha = a;
    c.beginPath(); c.moveTo(0.47, -0.045); c.lineTo(0.41, -0.07); c.quadraticCurveTo(0.37, -0.13, 0.31, -0.1); c.quadraticCurveTo(0.22, -0.07, 0.1, -0.06); c.quadraticCurveTo(-0.15, -0.05, -0.3, -0.02);
    c.lineTo(-0.56, -0.09); c.quadraticCurveTo(-0.52, 0, -0.57, 0.09); c.lineTo(-0.3, 0.03); c.quadraticCurveTo(-0.05, 0.09, 0.2, 0.04); c.quadraticCurveTo(0.35, 0.01, 0.41, -0.03); c.closePath(); c.fill();
    wing(c, 0.13, -0.04, -0.38 + 0.34 * f, -0.12 - 0.62 * f, -0.17, 0, 5);
    c.fillStyle = fill; c.globalAlpha = 1;
  }
  const doveAt = (t, w, h) => { const P = 48, u = ((t % P) + P) % P / P; return { x: (-0.15 + u * 1.3) * w, y: h * (0.2 + 0.03 * Math.sin(t * 0.33)) }; };
  M.dove = { name: 'Dove & light', init: () => ({}), draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[1], p[0]); c.fillRect(0, 0, w, h);
    glow(c, w * 0.5, -h * 0.2, h * 1.0, p[2], 0.28);
    const at = doveAt(t, w, h), size = w * 0.15; c.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 12; k++) { const q = doveAt(t - k * 0.3, w, h); if (q.x > at.x) break; glow(c, q.x - size * 0.3, q.y + size * 0.02, size * (0.22 - k * 0.012), p[3], 0.16 * (1 - k / 13)); }
    glow(c, at.x, at.y, size * 1.4, p[3], 0.22, p[2]); c.globalCompositeOperation = 'source-over';
    const fl = 0.5 + 0.5 * Math.sin(t * 1.3);
    c.save(); c.translate(at.x, at.y - fl * size * 0.04); c.scale(size, size); c.fillStyle = p[4]; dove(c, fl, 0.82); c.restore();
  } };
  M.snow = { name: 'Snow of light', init() { const r = rnd(41); return { f: Array.from({ length: 120 }, () => ({ x: r(), y: r(), z: 0.25 + r() * 0.75, ph: r() * 6.28 })) }; }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[1], p[0]); c.fillRect(0, 0, w, h);
    glow(c, w * 0.5, h * 1.15, h * 0.9, p[2], 0.3);
    for (const f of s.f) {
      const y = ((f.y + t * 0.018 * (0.4 + f.z)) % 1) * h, x = (f.x + Math.sin(t * 0.45 + f.ph) * 0.012 * f.z) * w, r = Math.max(0.8, f.z * w / 520), a = 0.25 + 0.5 * f.z;
      if (f.z > 0.78) glow(c, x, y, r * 3.2, p[4], a * 0.7, p[3]); else { c.fillStyle = hexA(p[4], a * 0.7); c.beginPath(); c.arc(x, y, r, 0, 6.29); c.fill(); }
    }
  } };
  M.ribbons = { name: 'Silk ribbons', init() { const r = rnd(53); return { b: Array.from({ length: 5 }, (_, i) => ({ base: 0.66 + i * 0.065, a: 0.03 + r() * 0.04, f: 2 + r() * 2.5, sp: 0.12 + r() * 0.15, ph: r() * 6.28, th: 0.035 + r() * 0.04, c: i % 2 ? 3 : 2 })) }; }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[0], p[1]); c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    const step = w / 48;
    for (const b of s.b) {
      const yA = (x) => h * (b.base + b.a * Math.sin((x / w) * b.f + t * b.sp + b.ph) + 0.015 * Math.sin((x / w) * 7 - t * 0.3 + b.ph));
      const thk = (x) => h * b.th * (0.55 + 0.45 * Math.sin((x / w) * 3 + t * 0.2 + b.ph * 2));
      c.beginPath(); for (let x = 0; x <= w + step; x += step) c.lineTo(x, yA(x)); for (let x = Math.ceil(w / step) * step; x >= -step; x -= step) c.lineTo(x, yA(x) + thk(x)); c.closePath();
      const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, hexA(p[b.c], 0)); g.addColorStop(0.5, hexA(p[b.c], 0.27)); g.addColorStop(1, hexA(p[b.c], 0.06)); c.fillStyle = g; c.fill();
      c.beginPath(); for (let x = 0; x <= w + step; x += step) c.lineTo(x, yA(x)); c.strokeStyle = hexA(p[4], 0.1); c.lineWidth = Math.max(1, w / 1400); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.ripples = { name: 'Ripples', init() { const r = rnd(61); return { d: Array.from({ length: 4 }, (_, i) => ({ x: [0.18, 0.82, 0.35, 0.68][i] + (r() - 0.5) * 0.08, y: 0.74 + r() * 0.18, per: 7 + r() * 3, ph: r() * 10 })) }; }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[0], p[1]); c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter'; glow(c, w * 0.5, h * 1.08, h * 0.75, p[2], 0.3);
    for (const d of s.d) for (let k = 0; k < 3; k++) {
      const u = (((t + d.ph + (k * d.per) / 3) % d.per) + d.per) % d.per / d.per, rr = u * w * 0.42, a = (1 - u) * (1 - u) * 0.32;
      if (rr < 2) continue; c.save(); c.translate(d.x * w, d.y * h); c.scale(1, 0.38);
      c.beginPath(); c.arc(0, 0, rr, 0, 6.29); c.strokeStyle = hexA(p[3], a); c.lineWidth = Math.max(1, w / 700); c.stroke();
      c.beginPath(); c.arc(0, 0, rr * 0.96, 0, 6.29); c.strokeStyle = hexA(p[2], a * 0.5); c.lineWidth = Math.max(2, w / 260); c.stroke(); c.restore();
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.fireflies = { name: 'Fireflies', init() { const r = rnd(71); return { f: Array.from({ length: 70 }, () => { const edge = r() < 0.5; return { x: edge ? (r() < 0.5 ? r() * 0.22 : 0.78 + r() * 0.22) : r(), y: edge ? r() : 0.62 + Math.sqrt(r()) * 0.38, ph: r() * 6.28, sp: 0.4 + r() * 0.6 }; }) }; }, draw(c, w, h, t, s, p) {
    c.fillStyle = vgrad(c, h, p[0], p[1]); c.fillRect(0, 0, w, h);
    glow(c, w * 0.5, h * 1.2, h, p[2], 0.25); c.globalCompositeOperation = 'lighter';
    for (const f of s.f) {
      const a = Math.pow(Math.max(0, Math.sin(t * f.sp * 0.9 + f.ph)), 3); if (a < 0.02) continue;
      const x = (f.x + 0.03 * Math.sin(t * f.sp * 0.5 + f.ph) + 0.015 * Math.sin(t * f.sp * 1.3 + f.ph * 2)) * w, y = (f.y + 0.025 * Math.cos(t * f.sp * 0.4 + f.ph)) * h;
      glow(c, x, y, w * 0.014, p[4], a * 0.85, p[3]);
    }
    c.globalCompositeOperation = 'source-over';
  } };
  M.nebula = { name: 'Nebula', init(w, h, p) {
    const r = rnd(83), S = Math.max(64, Math.round(Math.max(w, h) * 0.45)), k = layer(S, S), g = k.getContext('2d'); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) { const a = r() * 6.28, d = r() * S * 0.28; glow(g, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, S * (0.12 + r() * 0.2), p[1 + (i % 3)], 0.22 + r() * 0.18); }
    return { k, S, st: Array.from({ length: 180 }, () => ({ x: r(), y: r(), z: 0.3 + r() * 0.7, ph: r() * 6.28 })) };
  }, draw(c, w, h, t, s, p) {
    c.fillStyle = p[0]; c.fillRect(0, 0, w, h);
    for (const q of s.st) { const a = (0.25 + 0.6 * Math.abs(Math.sin(t * 0.7 * q.z + q.ph))) * q.z, r = Math.max(1, q.z * w / 1100); c.fillStyle = hexA(p[4], a); c.fillRect(q.x * w, q.y * h, r, r); }
    c.globalCompositeOperation = 'lighter';
    const one = (x, y, sc, rot, a) => { const d = s.S * sc * (w / s.S) * 0.9; c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; c.drawImage(s.k, -d / 2, -d / 2, d, d); c.restore(); };
    one(w * (0.22 + 0.03 * Math.sin(t * 0.03)), h * 0.24, 1.0, t * 0.012, 0.85);
    one(w * (0.8 + 0.03 * Math.cos(t * 0.025)), h * 0.8, 0.8, -t * 0.009 + 2, 0.7);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  } };
  M.hills = { name: 'Sun over hills', init() { const r = rnd(97); return { l: [0.7, 0.8, 0.9].map((base, i) => ({ base, a1: 0.035 - i * 0.006, f1: 2 + r() * 2, p1: r() * 6.28, a2: 0.015, f2: 5 + r() * 4, p2: r() * 6.28 })) }; }, draw(c, w, h, t, s, p) {
    const hy = h * 0.72, sx = w * 0.5, br = 0.75 + 0.25 * Math.sin(t * 0.12);
    const g = c.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, p[0]); g.addColorStop(1, p[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 14; k++) {
      const a = Math.PI + 0.12 + (k / 13) * (Math.PI - 0.24) + Math.sin(t * 0.05 + k) * 0.03, sp = 0.025 + 0.012 * Math.sin(t * 0.3 + k * 1.7);
      c.beginPath(); c.moveTo(sx, hy); c.lineTo(sx + Math.cos(a - sp) * w, hy + Math.sin(a - sp) * w); c.lineTo(sx + Math.cos(a + sp) * w, hy + Math.sin(a + sp) * w); c.closePath();
      const gg = c.createRadialGradient(sx, hy, 0, sx, hy, h * 0.85); gg.addColorStop(0, hexA(p[4], 0.13 * br)); gg.addColorStop(0.4, hexA(p[3], 0.05 * br)); gg.addColorStop(1, hexA(p[2], 0)); c.fillStyle = gg; c.fill();
    }
    glow(c, sx, hy, h * 0.5, p[3], 0.3 * br, p[2]); glow(c, sx, hy, h * 0.07, p[4], 0.6 * br);
    c.globalCompositeOperation = 'source-over';
    const fills = [mix(p[1], p[0], 0.25), mix(p[1], p[0], 0.6), p[0]];
    s.l.forEach((l, i) => { c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + w / 60; x += w / 60) c.lineTo(x, h * (l.base + l.a1 * Math.sin((x / w) * l.f1 + l.p1 + t * 0.004 * (i + 1)) + l.a2 * Math.sin((x / w) * l.f2 + l.p2))); c.lineTo(w, h); c.closePath(); c.fillStyle = fills[i]; c.fill(); });
  } };
  R.MOTIONS = M;
  R.GRADS = { midnight: 'radial-gradient(120% 90% at 50% 110%,#2A2463 0%,#0B0F1A 70%)', dawn: 'linear-gradient(180deg,#1C2B4A 0%,#5B4B8A 60%,#C98A7A 100%)', ocean: 'linear-gradient(160deg,#03111f,#0B3B5C 60%,#1C6E8C)', forest: 'linear-gradient(160deg,#04120d,#0B3B2C 60%,#1F6B4A)', ember: 'linear-gradient(160deg,#140c05,#4A2508 60%,#9A4F12)' };
  R.bgCSS = (bg) => {
    if (!bg) return '#000';
    if (bg.type === 'color') return bg.color || '#000';
    if (bg.type === 'gradient') return R.GRADS[bg.id] || R.GRADS.midnight;
    if (bg.type === 'motion') { const p = PAL[bg.pal] || PAL.purple; return `radial-gradient(110% 90% at 50% 100%,${p[2]}55,${p[1]} 45%,${p[0]})`; }
    if (bg.type === 'none') return '#000';
    return '#000';
  };
  R.mediaURL = (name) => (G.ROHI_WEB_MEDIA ? G.ROHI_WEB_MEDIA(name) : '/media/' + encodeURIComponent(name));
  R.isVideo = (name) => /\.(mp4|webm|mov|m4v)$/i.test(name || '');

  /* animates one canvas with a motion background; returns stop() */
  R.runMotion = (canvas, id, pal, opts = {}) => {
    const m = M[id] || M.aurora, p = PAL[pal] || PAL.purple; const ctx = canvas.getContext('2d');
    let st = null, raf = 0, last = 0, stopped = false; const fps = opts.fps || 60; const scale = opts.scale || 1;
    const t0 = performance.now() - (opts.seek || 37) * 1000;
    const frame = (now) => {
      if (stopped) return;
      if (now - last >= 1000 / fps - 2) {
        last = now;
        const w = Math.max(2, Math.round(canvas.clientWidth * scale)), h = Math.max(2, Math.round(canvas.clientHeight * scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; st = null; }
        if (!st) st = m.init(w, h, p);
        m.draw(ctx, w, h, (now - t0) / 1000, st, p);
      }
      if (!opts.still) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  };

  /* ---------- Stage: renders a screen (audience, stream, stage, or a preview) ---------- */
  R.logoURL = (v) => (!v ? '' : /^brand\//.test(v) ? v : R.mediaURL(v));
  const LOGO = (th) => {
    th = th || {}; const img = R.logoURL(th.logoImg);
    if (img && th.logoFull) return `<div class="logo-full"><img class="lf-bg" src="${R.esc(img)}" alt=""><img class="lf-img" src="${R.esc(img)}" alt="">${th.logoText || th.logoSub ? `<div class="lf-cap">${th.logoText ? `<b>${R.esc(th.logoText)}</b>` : ''}${th.logoSub ? `<i>${R.esc(th.logoSub)}</i>` : ''}</div>` : ''}</div>`;
    if (img) return `<div class="logo-mark has-img"><img src="${R.esc(img)}" alt="">${th.logoText ? `<b>${R.esc(th.logoText)}</b>` : ''}${th.logoSub ? `<i>${R.esc(th.logoSub)}</i>` : ''}</div>`;
    return `<div class="logo-mark"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C4B5FD"/><stop offset="1" stop-color="#7C6FD0"/></linearGradient></defs><path d="M32 4 L58 32 L32 60 L6 32Z" fill="none" stroke="url(#lg)" stroke-width="3.5"/><path d="M32 16v32M20 28h24" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg><b>${R.esc(th.logoText || 'ROHI')}</b><i>${R.esc(th.logoSub || 'One Platform. Every Language. One Purpose.')}</i></div>`;
  };
  R.LOGO = LOGO;

  class Stage {
    constructor(root, role, opts = {}) {
      this.root = root; this.role = role; this.o = opts; this.off = 0; this.s = {};
      root.classList.add('rs', 'rs-' + role); if (opts.thumb) root.classList.add('rs-thumb');
      if (role === 'stage') {
        root.innerHTML = '<div class="st-top"><span class="st-clock"></span><span class="st-item"></span><span class="st-timer"></span></div><div class="st-cur"></div><div class="st-next"></div><div class="st-flags"></div><div class="st-msg"></div>';
      } else {
        root.innerHTML = '<div class="rs-bg"></div><div class="rs-media"></div><div class="rs-dim"></div><div class="rs-content"></div><div class="rs-count"></div><div class="rs-lt"></div><div class="rs-logo"></div><div class="rs-black"></div>';
      }
      this.q = (c) => root.querySelector(c);
      // Bible text and long song lines are shrunk to fit so nothing is cut off; fit again when the size or fonts change
      this.refit = () => (this.role === 'stage' ? this.fitStage() : this.fitText());
      if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.refit()); this.ro.observe(root); }
      if (document.fonts && document.fonts.addEventListener) { this.onFonts = () => this.refit(); document.fonts.addEventListener('loadingdone', this.onFonts); }
      this.tick = setInterval(() => this.clock(), 250);
    }
    destroy() { clearInterval(this.tick); clearTimeout(this.ltFit); if (this.stopBg) this.stopBg(); if (this.ro) this.ro.disconnect(); if (this.onFonts) document.fonts.removeEventListener('loadingdone', this.onFonts); this.root.innerHTML = ''; }
    fitText() { R.fitBox(this.q('.rs-content .cl:last-child')); }
    fitStage() { // the stage screen: shrink a long verse so the reference above it and the verse both show
      const c = this.q('.st-cur'); if (!c) return; c.style.setProperty('--k', 1); if (!c.querySelector('.ref') || !(c.clientHeight > 0)) return;
      let k = 1; for (let i = 0; i < 10 && c.scrollHeight > c.clientHeight + 1 && k > 0.25; i++) { k = Math.max(0.25, k * Math.min(0.94, Math.sqrt(c.clientHeight / c.scrollHeight))); c.style.setProperty('--k', k.toFixed(3)); }
    }
    now() { return Date.now() + this.off; }
    update(s) {
      const prev = this.s; this.s = s || {};
      if (this.role === 'stage') return this.stage(prev);
      const th = this.s.theme || {};
      const stream = this.role === 'stream';
      const sv = this.s.stream || {};
      // background
      let bg = this.s.bg || { type: 'gradient', id: 'midnight' };
      if (stream && sv.bg !== 'motion') { const b = sv.bg || 'transparent'; bg = b === 'black' ? { type: 'color', color: '#000' } : (b === 'green' || this.o.window) ? { type: 'color', color: '#00b140' } : { type: 'none' }; }
      if (this.s.clearBg && !(stream && sv.bg !== 'motion')) bg = { type: 'color', color: '#000' };
      const bk = JSON.stringify(bg);
      if (bk !== this.bgKey) { this.bgKey = bk; this.setBg(bg); }
      this.root.classList.toggle('rs-transparent', stream && sv.bg === 'transparent' && !this.o.window);
      // slide media (photo / video item) covers the background
      const sl = this.s.slide; const media = sl && sl.kind === 'media' && !this.s.clear ? sl.media : null;
      const mk = media ? media.name + '|' + (media.mute ? 1 : 0) : '';
      if (mk !== this.mediaKey) { this.mediaKey = mk; this.setMedia(media); }
      // dim + positions + fonts
      this.q('.rs-dim').style.opacity = bg.type === 'none' ? 0 : (th.dim ?? 0.2);
      this.root.dataset.pos = stream && sv.layout !== 'full' ? 'stream' : (th.pos || 'center');
      this.root.dataset.font = th.font || 'sans';
      this.root.style.setProperty('--tc', th.color || '#ffffff');
      this.root.classList.toggle('rs-noshadow', th.shadow === false);
      this.root.classList.toggle('rs-rise', this.rise()); // Look → Lines rise in one by one
      // text content with transition
      const showText = !this.s.clear && !(this.s.timer && this.s.timer.audience && !stream);
      const html = showText ? R.contentHTML(sl, th, stream && sv.layout !== 'full') : '';
      const key = html + '|' + this.root.dataset.pos;
      if (key !== this.cKey) { this.cKey = key; this.swapContent(html, this.s.transition); }
      // audience countdown
      const cd = this.q('.rs-count'); const tm = this.s.timer;
      const showCount = !!(tm && tm.audience && !stream && (tm.mode === 'countdown' || tm.mode === 'until'));
      cd.classList.toggle('on', showCount);
      if (showCount && cd.dataset.k !== (tm.label || '')) { cd.dataset.k = tm.label || ''; cd.innerHTML = `<div class="cd-l">${R.esc(tm.label || '')}</div><div class="cd-t"></div>`; }
      // lower third
      const lt = this.s.lt || {}; const ltOn = lt.on && (stream ? lt.stream !== false : lt.aud !== false) && lt.title;
      const lk = ltOn ? lt.title + '|' + lt.sub + '|' + (lt.style || '') : '';
      const ltEl = this.q('.rs-lt');
      if (this.root.classList.contains('has-lt') !== !!ltOn) { clearTimeout(this.ltFit); this.ltFit = setTimeout(() => this.fitText(), 560); }
      this.root.classList.toggle('has-lt', !!ltOn);
      if (lk !== this.ltKey) {
        this.ltKey = lk;
        if (ltOn) { ltEl.className = 'rs-lt lt-' + (lt.style || 'glass'); ltEl.innerHTML = `<div class="lt-box"><b>${R.esc(lt.title)}</b>${lt.sub ? `<span>${R.esc(lt.sub)}</span>` : ''}</div>`; requestAnimationFrame(() => ltEl.classList.add('on')); }
        else ltEl.classList.remove('on');
      }
      const lg = this.q('.rs-logo'); lg.classList.toggle('on', !!this.s.logo && !stream);
      const lgk = this.s.logo ? [th.logoImg, th.logoFull ? 1 : 0, th.logoText, th.logoSub].join('|') : '';
      if (lgk !== this.lgKey) { this.lgKey = lgk; lg.innerHTML = this.s.logo ? LOGO(th) : ''; }
      this.q('.rs-black').classList.toggle('on', !!this.s.black);
      this.clock();
    }
    setBg(bg) {
      const host = this.q('.rs-bg'); const old = host.firstElementChild;
      if (this.stopBg) { this.stopBg(); this.stopBg = null; }
      let el;
      if (bg.type === 'motion') { el = document.createElement('canvas'); }
      else if (bg.type === 'image') { el = document.createElement('div'); el.style.backgroundImage = `url("${R.mediaURL(bg.name)}")`; el.className = 'img'; }
      else if (bg.type === 'video') { el = document.createElement('video'); Object.assign(el, { muted: true, loop: true, autoplay: true, playsInline: true }); el.src = R.mediaURL(bg.name); el.play?.().catch(() => {}); }
      else { el = document.createElement('div'); el.style.background = bg.type === 'none' ? 'transparent' : R.bgCSS(bg); }
      el.classList.add('layer'); host.appendChild(el);
      if (bg.type === 'motion') this.stopBg = R.runMotion(el, bg.id, bg.pal, this.o.thumb ? { fps: this.o.fps || 24, scale: 0.5 } : { fps: this.o.fps || 60, scale: this.o.scale || 1 });
      const ms = this.o.thumb ? 200 : 900;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease' });
      if (old) setTimeout(() => { if (old.tagName === 'VIDEO') old.pause(); old.remove(); }, ms);
    }
    setMedia(m) {
      const host = this.q('.rs-media'); host.innerHTML = '';
      if (!m) return;
      if (R.isVideo(m.name)) { const v = document.createElement('video'); Object.assign(v, { autoplay: true, loop: !!m.loop, playsInline: true }); v.muted = !!m.mute || !!this.o.thumb || this.role !== 'audience'; v.src = R.mediaURL(m.name); host.appendChild(v); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
      else { const d = document.createElement('div'); d.className = 'img'; d.style.backgroundImage = `url("${R.mediaURL(m.name)}")`; host.appendChild(d); }
    }
    swapContent(html, tr) {
      const host = this.q('.rs-content'); const type = (tr && tr.type) || 'fade'; const ms = this.o.thumb ? Math.min(250, (tr && tr.ms) || 500) : (tr && tr.ms) || 500;
      const nu = document.createElement('div'); nu.className = 'cl'; nu.innerHTML = html;
      for (const o of [...host.children]) {
        if (type === 'cut') o.remove();
        else { o.animate(type === 'zoom' ? [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }] : type === 'slide' ? [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(-6%)' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' }); setTimeout(() => o.remove(), ms); }
      }
      host.appendChild(nu); this.fitText();
      if (type !== 'cut') nu.animate(type === 'zoom' ? [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }] : type === 'slide' ? [{ opacity: 0, transform: 'translateX(6%)' }, { opacity: 1, transform: 'translateX(0)' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease' });
      // song lines rise in one after another (not on small previews, Bible verses or text slides)
      const lns = this.rise() ? nu.querySelectorAll('.c-lyr .ln') : [];
      const dy = Math.max(6, Math.round(this.root.clientHeight * 0.03));
      lns.forEach((ln, i) => ln.animate([{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 120 + i * 150, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    }
    rise() { return !this.o.thumb && (this.s.theme || {}).lineIn !== false && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
    clock() {
      const s = this.s || {}; const now = this.now();
      if (this.role === 'stage') {
        const c = s.stageCfg || {};
        this.q('.st-clock').textContent = c.clock === false ? '' : new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const v = c.timer === false ? null : R.timerValue(s.timer, now); const te = this.q('.st-timer');
        te.textContent = v ? (s.timer.label ? s.timer.label + ' ' : '') + v.text : ''; te.classList.toggle('over', !!(v && v.over)); te.classList.toggle('warn', !!(v && !v.over && s.timer.mode !== 'stopwatch' && v.ms < 60000));
        return;
      }
      const cd = this.q('.rs-count .cd-t'); if (cd) { const v = R.timerValue(s.timer, now); cd.textContent = v ? (v.ms < 0 && s.timer.mode !== 'stopwatch' ? '0:00' : v.text) : ''; }
    }
    stage() {
      const s = this.s; const c = s.stageCfg || {}; const L = { np: 1, ro: 1, en: 1 };
      this.root.style.setProperty('--ss', c.scale || 1);
      const cur = s.slide, nx = s.next;
      const lines = (sl, big) => {
        if (!sl) return '';
        if (sl.kind === 'bible') { const t = (sl.texts || []).filter(Boolean)[0] || ''; return `<p class="ref">${R.esc(R.refText(sl))}</p><p class="${R.isDev(t) ? 'dev' : ''}">${R.esc(t)}</p>`; }
        if (sl.kind === 'text') return `<p>${R.esc(sl.title || '')}</p>${sl.body ? `<p class="sub">${R.esc(sl.body)}</p>` : ''}`;
        if (sl.kind === 'media') return `<p class="sub">${R.esc(sl.label || 'Media')}</p>`;
        return (sl.lines || []).map((l) => ['np', 'ro', 'en'].filter((k) => L[k] && l[k] && (big || k !== 'en')).map((k, i) => `<p class="${i ? 'sub' : ''}${R.isDev(l[k]) ? ' dev' : ''}">${R.esc(l[k])}</p>`).join('')).join('');
      };
      this.q('.st-item').textContent = s.itemTitle ? s.itemTitle + (cur && cur.label && cur.label !== s.itemTitle ? ' · ' + cur.label : '') : '';
      this.q('.st-cur').innerHTML = cur ? lines(cur, true) : '<p class="sub">Nothing on screen</p>'; this.fitStage();
      const n = this.q('.st-next');
      n.style.display = c.next === false ? 'none' : '';
      n.innerHTML = nx ? `<span class="tag">Next${nx.label ? ' · ' + R.esc(nx.label) : ''}</span>${lines(nx, false)}` : s.nextItemTitle ? `<span class="tag">Next item</span><p>${R.esc(s.nextItemTitle)}</p>` : '<span class="tag">End of service</span>';
      this.q('.st-flags').innerHTML = [s.black && 'Screen black', s.clear && 'Text cleared', s.logo && 'Logo', s.lt && s.lt.on && 'Lower third: ' + R.esc(s.lt.title)].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
      const m = this.q('.st-msg'); m.classList.toggle('on', !!(s.msg && s.msg.on && s.msg.text)); m.textContent = s.msg && s.msg.on ? s.msg.text : '';
      this.clock();
    }
  }
  R.Stage = Stage;

  /* ---- one output screen: the slides plus that screen's own settings from Screen Setup ----
     The live state carries outs[screen id] = { name, off, color, adj, pin, key, delay } for every screen, and ident
     (show screen names) and tp (a test pattern) for all of them. The corner pin and colour apply to everything shown. */
  R.SCREEN_ID = /^(audience|stage|stream)(?:-([2-9]))?$/;
  R.TESTS = { grid: 'Alignment grid', bars: 'Colour bars', grey: 'Greyscale steps', text: 'Sharp text', white: 'Solid white', black: 'Solid black' };
  R.KEYS = { off: 'Off: slides as they are', black: 'Text over black', green: 'Text over green (chroma key)', blue: 'Text over blue (chroma key)', matte: 'Key signal: white text on black, for a video mixer' };
  const PIN0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  // the CSS transform that takes a w×h box onto the quad q (top-left, top-right, bottom-right, bottom-left, in pixels)
  R.pinMatrix = (w, h, q) => {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q; const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    let a, b, c = x0, d, e, f = y0, g = 0, k = 0;
    if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) { a = x1 - x0; b = x2 - x1; d = y1 - y0; e = y2 - y1; }
    else {
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, det = dx1 * dy2 - dx2 * dy1; if (Math.abs(det) < 1e-9) return '';
      g = (sx * dy2 - dx2 * sy) / det; k = (dx1 * sy - sx * dy1) / det;
      a = x1 - x0 + g * x1; b = x3 - x0 + k * x3; d = y1 - y0 + g * y1; e = y3 - y0 + k * y3;
    }
    const n = (v) => (Number.isFinite(v) ? +v.toFixed(9) : 0);
    return `matrix3d(${n(a / w)},${n(d / w)},0,${n(g / w)},${n(b / h)},${n(e / h)},0,${n(k / h)},0,0,1,0,${n(c)},${n(f)},0,1)`;
  };
  R.cleanPin = (p) => (Array.isArray(p) && p.length === 4 && p.every((x) => Array.isArray(x) && x.length === 2 && x.every((v) => Number.isFinite(+v)))
    ? p.map((x) => x.map((v) => Math.max(-0.5, Math.min(1.5, +v)))) : null);
  R.pinIsFlat = (p) => !p || p.every((x, i) => Math.abs(x[0] - PIN0[i][0]) < 1e-4 && Math.abs(x[1] - PIN0[i][1]) < 1e-4);
  function testPattern(kind) {
    if (kind === 'grid') {
      let l = ''; for (let i = 1; i < 16; i++) l += `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="900"/>`; for (let i = 1; i < 9; i++) l += `<line x1="0" y1="${i * 100}" x2="1600" y2="${i * 100}"/>`;
      return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" style="width:100%;height:100%;display:block;background:#000"><g stroke="#888" stroke-width="2" vector-effect="non-scaling-stroke">${l}</g><g stroke="#fff" stroke-width="3" fill="none" vector-effect="non-scaling-stroke"><rect x="2" y="2" width="1596" height="896"/><line x1="0" y1="0" x2="1600" y2="900"/><line x1="1600" y1="0" x2="0" y2="900"/><line x1="800" y1="0" x2="800" y2="900" stroke="#A78BFA"/><line x1="0" y1="450" x2="1600" y2="450" stroke="#A78BFA"/><ellipse cx="800" cy="450" rx="400" ry="400"/></g></svg>`;
    }
    if (kind === 'bars') return '<div class="tp-row">' + ['#bfbfbf', '#bfbf00', '#00bfbf', '#00bf00', '#bf00bf', '#bf0000', '#0000bf'].map((c) => `<i style="background:${c}"></i>`).join('') + '</div>';
    if (kind === 'grey') return '<div class="tp-row">' + Array.from({ length: 11 }, (_, i) => { const v = Math.round(i * 25.5); return `<i style="background:rgb(${v},${v},${v});color:${i > 5 ? '#000' : '#fff'}">${i * 10}%</i>`; }).join('') + '</div>';
    if (kind === 'text') return '<div class="tp-text">' + [1.2, 1.8, 2.6, 3.8, 5.5].map((s) => `<p style="font-size:${s}cqw">ROHI Worship 0123456789 · अ आ इ ई उ ऊ क ख ग घ १२३</p>`).join('') + '</div>';
    if (kind === 'white' || kind === 'black') return `<div style="position:absolute;inset:0;background:${kind === 'white' ? '#fff' : '#000'}"></div>`;
    return '';
  }
  class Output {
    constructor(host, role, opts = {}) {
      this.host = host; this.role = role; this.sid = R.SCREEN_ID.test(opts.sid || '') ? opts.sid : ''; this.title = opts.title || '';
      host.classList.add('ro'); host.innerHTML = '<div class="ro-in"><div class="ro-st"></div><div class="ro-fill"></div><div class="ro-tp"></div><div class="ro-id"></div></div>';
      this.inner = host.querySelector('.ro-in'); this.fill = host.querySelector('.ro-fill'); this.tp = host.querySelector('.ro-tp'); this.idEl = host.querySelector('.ro-id');
      this.stage = new Stage(host.querySelector('.ro-st'), role, { window: opts.window, thumb: opts.thumb });
      this.c = null; this.tpKey = ''; this.timers = new Set();
      if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.applyPin()); this.ro.observe(host); }
    }
    set off(v) { this.stage.off = v; }
    get off() { return this.stage.off; }
    destroy() { if (this.ro) this.ro.disconnect(); for (const t of this.timers) clearTimeout(t); this.stage.destroy(); this.host.innerHTML = ''; }
    // cfg: this screen's settings (from the live state, or given by Screen Setup's preview)
    update(s, cfg) {
      s = s || {}; const c = cfg !== undefined ? cfg : this.sid ? (s.outs || {})[this.sid] || null : null; this.apply(c, s);
      const d = c ? Math.max(0, Math.min(60, Math.round(+c.delay || 0))) : 0;
      if (!d) { this.stage.update(s); return; }
      const t = setTimeout(() => { this.timers.delete(t); this.stage.update(s); }, (d * 1000) / 60); this.timers.add(t); // video delay, in frames at 60 per second
    }
    apply(c, s) {
      this.c = c; const a = (c && c.adj) || {};
      const b = +a.b || 100, ct = +a.c || 100, sa = a.s == null ? 100 : +a.s;
      this.inner.style.filter = b === 100 && ct === 100 && sa === 100 ? '' : `brightness(${b / 100}) contrast(${ct / 100}) saturate(${sa / 100})`;
      const color = c && /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '';
      this.fill.style.background = c && c.off ? '#000' : color; this.fill.classList.toggle('on', !!(c && (c.off || color)));
      const sr = this.stage.root; for (const k of Object.keys(R.KEYS)) sr.classList.toggle('k-' + k, k !== 'off' && !!c && c.key === k);
      const tp = s.tp && R.TESTS[s.tp.kind] && (s.tp.sid === 'all' || (this.sid && s.tp.sid === this.sid)) ? s.tp.kind : '';
      if (tp !== this.tpKey) { this.tpKey = tp; this.tp.innerHTML = testPattern(tp); this.tp.classList.toggle('on', !!tp); }
      const showId = !!s.ident && !!this.sid; this.idEl.classList.toggle('on', showId);
      if (showId) this.idEl.innerHTML = `<b>${R.esc((c && c.name) || 'Screen')}</b><span>${R.esc(c && c.title ? c.title : this.title)}</span>`;
      this.pin = c ? R.cleanPin(c.pin) : null; this.applyPin();
    }
    applyPin() {
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!this.pin || R.pinIsFlat(this.pin) || !(w > 0 && h > 0)) { this.inner.style.transform = ''; return; }
      this.inner.style.transformOrigin = '0 0'; this.inner.style.transform = R.pinMatrix(w, h, this.pin.map(([x, y]) => [x * w, y * h]));
    }
  }
  R.Output = Output;

  /* ---------- live connection for screens and remotes ---------- */
  R.connect = (role, onMsg, onStatus, pin) => {
    if (G.ROHI_WEB_CONNECT) return G.ROHI_WEB_CONNECT(role, onMsg, onStatus);
    let ws, retry = 0, closed = false;
    const open = () => {
      const u = new URL('/ws', location.href); u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; u.searchParams.set('role', role); if (pin) u.searchParams.set('pin', pin);
      ws = new WebSocket(u); onStatus && onStatus('connecting');
      ws.onopen = () => { retry = 0; onStatus && onStatus('open'); };
      ws.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
      ws.onclose = (e) => { onStatus && onStatus(e.code === 4003 || e.code === 4001 ? 'denied' : 'closed', e.reason); if (!closed && e.code !== 4003 && e.code !== 4001) setTimeout(open, Math.min(5000, 500 * ++retry)); };
    };
    open();
    return { send: (m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m)), close: () => { closed = true; ws && ws.close(); }, get open() { return ws && ws.readyState === 1; } };
  };

  G.ROHI = R;
})(window);
