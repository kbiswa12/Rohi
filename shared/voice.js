/* ROHI voice control: turns spoken words (English or Nepali) into Bible references,
   and finds the verse a speaker is quoting. Pure functions: no page or network access. */
(function (R) {
  'use strict';
  const B = R.Bible;

  // ---------- normalising ----------
  // Devanagari spelling varies a lot in speech-to-text output (तेईस/तेइस, दश/दस, बाह्र/बाहृ…), so words are compared on a loose key
  // Speech-to-text also mixes up sounds that are close: द/ध/ड, त/थ/ट/ठ, ब/भ/व… (Whisper wrote "अद्याय" for अध्याय), so those count as one
  const SAME = { 'ख': 'क', 'घ': 'ग', 'छ': 'च', 'झ': 'ज', 'ट': 'त', 'ठ': 'त', 'थ': 'त', 'ड': 'द', 'ढ': 'द', 'ध': 'द', 'फ': 'प', 'भ': 'ब', 'व': 'ब', 'ण': 'न', 'श': 'स', 'ष': 'स', 'ी': 'ि', 'ू': 'ु', 'ई': 'इ', 'ऊ': 'उ', 'ौ': 'ो', 'ै': 'े', 'ृ': 'र', 'ः': '' };
  const npKey = (s) => B.D2A(String(s)).toLowerCase()
    .replace(/[\u200c\u200d\u093c\u0901\u0902\u094d\s]/g, '') // ZWJ/ZWNJ, nukta, chandrabindu, anusvara, halant, spaces
    .replace(/[खघछझटठथडढधफभवणशषीूईऊौैृः]/g, (c) => SAME[c])
    .replace(/(.)\1+/g, '$1'); // doubled letters (सत्ताइस, यूहन्ना)
  const isDev = (s) => /[ऀ-ॿ]/.test(s);
  const key = (s) => (isDev(s) ? npKey(s) : String(s).toLowerCase().replace(/[^a-z0-9]/g, ''));

  // ---------- numbers ----------
  const EN_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const EN_ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30, fortieth: 40, fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90, hundredth: 100 };
  const enWord = (w) => { const i = EN_ONES.indexOf(w); if (i >= 0) return { n: i, t: i < 10 ? 'one' : 'teen' }; if (EN_TENS[w]) return { n: EN_TENS[w], t: 'ten' }; if (w === 'hundred') return { n: 100, t: 'hund' }; if (EN_ORD[w]) return { n: EN_ORD[w], t: EN_ORD[w] < 10 ? 'one' : EN_ORD[w] % 10 ? 'teen' : EN_ORD[w] === 100 ? 'hund' : 'ten', ord: 1 }; return null; };
  const NP_NUM = ('एक दुई तीन चार पाँच छ सात आठ नौ दश एघार बाह्र तेह्र चौध पन्ध्र सोह्र सत्र अठार उन्नाइस बीस एक्काइस बाइस तेइस चौबिस पच्चिस छब्बिस सत्ताइस अठ्ठाइस उनन्तिस तीस '
    + 'एकतिस बत्तिस तेत्तिस चौँतिस पैँतिस छत्तिस सैँतिस अठतिस उनन्चालिस चालिस एकचालिस बयालिस त्रिचालिस चवालिस पैँतालिस छयालिस सतचालिस अठचालिस उनन्चास पचास '
    + 'एकाउन्न बाउन्न त्रिपन्न चवन्न पचपन्न छपन्न सन्ताउन्न अन्ठाउन्न उनन्साठी साठी एकसट्ठी बयसट्ठी त्रिसट्ठी चौसट्ठी पैँसट्ठी छयसट्ठी सतसट्ठी अठसट्ठी उनन्सत्तरी सत्तरी '
    + 'एकहत्तर बहत्तर त्रिहत्तर चौहत्तर पचहत्तर छयहत्तर सतहत्तर अठहत्तर उनासी असी एकासी बयासी त्रियासी चौरासी पचासी छयासी सतासी अठासी उनान्नब्बे नब्बे '
    + 'एकानब्बे बयानब्बे त्रियानब्बे चौरानब्बे पन्चानब्बे छयानब्बे सन्तानब्बे अन्ठानब्बे उनान्सय सय').split(' ');
  const NP = new Map(NP_NUM.map((w, i) => [npKey(w), i + 1]));
  // common other spellings, and the Hindi forms speech-to-text sometimes writes for Nepali speech
  for (const [w, n] of [['दुइ', 2], ['तिन', 3], ['पाच', 5], ['छः', 6], ['दस', 10], ['सोहर', 16], ['सत्रह', 17], ['अठारह', 18], ['उन्नीस', 19], ['इक्काइस', 21], ['बाईस', 22], ['तेईस', 23], ['चौबीस', 24], ['पच्चीस', 25], ['छब्बीस', 26], ['सत्ताईस', 27], ['अट्ठाईस', 28],
    ['ग्यारह', 11], ['बारह', 12], ['तेरह', 13], ['चौदह', 14], ['पंद्रह', 15], ['पन्द्रह', 15], ['सोलह', 16], ['उनन्तीस', 29], ['बत्तीस', 32], ['चालीस', 40], ['पचास', 50], ['साठ', 60], ['सत्तर', 70], ['अस्सी', 80], ['नब्बे', 90], ['एक सय', 100], ['सौ', 100]]) if (!NP.has(npKey(w))) NP.set(npKey(w), n);
  const NP_ORD = new Map([['पहिलो', 1], ['दोस्रो', 2], ['तेस्रो', 3], ['चौथो', 4], ['छैटौँ', 6], ['पहला', 1], ['दूसरा', 2], ['तीसरा', 3]].map(([w, n]) => [npKey(w), n]));
  // weighted letter distance: a vowel sign or ह/य more or less costs half (Whisper often drops or swaps them)
  const SOFT = /[ािीुूेैोौंँःहय]/;
  function wlev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    const d = Array.from({ length: b.length + 1 }, (_, j) => j ? d0(b, j) : 0); function d0(x, j) { let c = 0; for (let q = 0; q < j; q++) c += SOFT.test(x[q]) ? 0.5 : 1; return c; }
    for (let i = 1; i <= a.length; i++) {
      let p = d[0]; d[0] += SOFT.test(a[i - 1]) ? 0.5 : 1;
      for (let j = 1; j <= b.length; j++) {
        const t = d[j], x = a[i - 1], y = b[j - 1];
        const sub = x === y ? 0 : SOFT.test(x) && SOFT.test(y) ? 0.5 : 1;
        d[j] = Math.min(d[j] + (SOFT.test(x) ? 0.5 : 1), d[j - 1] + (SOFT.test(y) ? 0.5 : 1), p + sub); p = t;
      }
    }
    return d[b.length];
  }
  const NP_LIST = [...NP].filter(([k]) => k.length >= 2);
  /** A Nepali number word heard slightly wrong (सोर / सूर्र for सोह्र). d < 1 is as good as exact. */
  function npNumNear(k) {
    if (k.length < 2) return null; let best = null, second = 9;
    for (const [w, n] of NP_LIST) { const d = wlev(k, w); if (!best || d < best.d) { if (best && best.n !== n) second = best.d; best = { n, d }; } else if (n !== best.n && d < second) second = d; }
    const lim = k.length >= 4 ? 1.5 : 1;
    return best && best.d <= lim && second > best.d ? best : null;
  }
  const npNum = (k) => { if (NP.has(k)) return NP.get(k); if (NP_ORD.has(k)) return NP_ORD.get(k); const s = k.replace(/(औ|ौ|ौं|औं|ाैं)$/, ''); if (s !== k && NP.has(s)) return NP.get(s); if (s !== k && NP.has(s + 'ा')) return NP.get(s + 'ा'); return null; };

  // ---------- words that steer the reading ----------
  const CHAP = new Set(['chapter', 'chapters', 'chap', 'ch', npKey('अध्याय'), npKey('अध्यायहरू'), npKey('भाग')]); const CHAP_NP = npKey('अध्याय');
  const VERSE = new Set(['verse', 'verses', 'vs', 'v', 'vv', npKey('पद'), npKey('पदहरू'), npKey('वचन'), npKey('आयत')]);
  const RANGE = new Set(['to', 'through', 'thru', 'till', 'until', 'dash', npKey('देखि'), npKey('बाट'), npKey('तक'), npKey('से')]);
  const RANGE_END = new Set([npKey('सम्म'), npKey('सम्मको'), npKey('तक')]);
  const FILLER = new Set(['the', 'of', 'in', 'at', 'book', 'gospel', 'according', 'and', 'letter', 'epistle', 'st', 'saint', 'number', 'starting', 'start', 'beginning', 'from', 'reading', 'read', 'with', 'look', 'at', 'on', npKey('सुसमाचार'), npKey('पुस्तक'), npKey('किताब'), npKey('र'), npKey('अनुसार'), npKey('नम्बर')]);
  const NEXT_RE = /\b(next verse|following verse)\b|अर्को पद|अर्को पदमा|अगाडिको पद|अगला पद/i;
  const SUFFIX = ['को', 'का', 'की', 'मा', 'ले', 'लाई', 'बाट'].map(npKey);

  // ---------- book names as people say them ----------
  const SPOKEN = { 18: ['psalm', 'the psalms', 'भजन संग्रह', 'भजनसंहिता', 'भजन संहिता', 'भजन'], 21: ['song of solomon', 'songs of songs', 'song of song', 'श्रेष्ठ गीत'], 65: ['revelations', 'revelation of john', 'प्रकाशको पुस्तक', 'प्रकाशितवाक्य'],
    1: ['निर्गमन'], 19: ['नीतिवचन'], 22: ['यशायाह'], 23: ['यिर्मयाह'], 40: ['मरकुस', 'मर्कुस'], 43: ['प्रेरितहरू', 'प्रेरितों के काम', 'प्रेरितहरूको काम'], 44: ['रोमियों', 'रोमी'], 45: ['कुरिन्थियों', 'कोरिन्थी'], 47: ['गलातियों'], 48: ['इफिसियों', 'एफिसियों'], 49: ['फिलिप्पियों'], 50: ['कुलुस्सियों', 'कलस्सी'],
    57: ['इब्रानियों', 'हिब्रु'], 59: ['पतरस'], 5: ['यहोशु'], 39: ['मत्ति'], 42: ['युहन्ना', 'यूहन्ना'], 41: ['लुका'], 0: ['उत्पति'] };
  // Each name becomes a list of word keys; a leading 1/2/3 is matched on its own (one/first/पहिलो…)
  const NAMES = []; // { b, words:[keys], num: 0|1|2|3 }
  const addName = (b, name) => {
    let m = String(name).match(/^\s*([1-3१-३])\s*(.+)$/); let num = 0, rest = name;
    if (m) { num = +B.D2A(m[1]); rest = m[2]; }
    const words = rest.split(/\s+/).map(key).filter(Boolean); if (!words.length) return;
    if (!NAMES.some((x) => x.b === b && x.num === num && x.words.join(' ') === words.join(' '))) NAMES.push({ b, words, num, joined: words.join('') });
  };
  for (let i = 0; i < 66; i++) { addName(i, B.EN[i]); addName(i, B.NP[i]); for (const s of SPOKEN[i] || []) addName(i, s.replace(/^(\d)/, '$1 ')); }
  // numbered books (1 Samuel … 3 John) also answer to the bare name; the number then comes from the speech
  const numbered = new Set(); for (const n of NAMES) if (n.num) numbered.add(n.joined);
  const PREFIX = new Map([['1', 1], ['2', 2], ['3', 3], ['one', 1], ['two', 2], ['three', 3], ['first', 1], ['second', 2], ['third', 3], ['i', 1], ['ii', 2], ['iii', 3], ['1st', 1], ['2nd', 2], ['3rd', 3]]);
  for (const [w, n] of [['एक', 1], ['दुई', 2], ['तीन', 3], ['पहिलो', 1], ['दोस्रो', 2], ['तेस्रो', 3], ['पहला', 1], ['दूसरा', 2], ['तीसरा', 3]]) PREFIX.set(npKey(w), n);

  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
  const isKwTok = (w) => { if (!w) return false; const sk = stripSuffix(w.k); return CHAP.has(sk) || CHAP.has(w.k) || VERSE.has(sk) || VERSE.has(w.k) || (w.dev && sk.length >= 3 && wlev(sk, CHAP_NP) <= 1.5); };
  const stripSuffix = (k) => { for (const s of SUFFIX) if (k.length > s.length + 1 && k.endsWith(s)) return k.slice(0, -s.length); return k; };

  // ---------- tokens ----------
  function tokens(text) {
    const t = B.D2A(String(text)).replace(/\b([1-3])(st|nd|rd)\b/gi, '$1').replace(/[–—]/g, ' to ').replace(/(\d)\s*[:.]\s*(\d)/g, '$1 : $2').replace(/(\d)\s*-\s*(\d)/g, '$1 to $2')
      .replace(/(\d)([a-zऀ-ॿ])/gi, '$1 $2').replace(/([a-zऀ-ॿ])(\d)/gi, '$1 $2')
      .replace(/[।॥,;!?"“”‘’()[\]]/g, ' ').replace(/(\w)-(\w)/g, '$1 $2');
    const raw = t.split(/\s+/).filter(Boolean); const out = [];
    for (const w of raw) {
      if (w === ':') { out.push({ k: ':', raw: w }); continue; }
      const k = key(w.replace(/\.$/, '')); if (!k) continue;
      out.push({ k, raw: w, dev: isDev(w) });
    }
    return out;
  }
  // numbers: digits, English words (twenty three, one hundred and nineteen, sixteenth), Nepali words (एक सय उन्नाइस, सोह्रौँ)
  function readNumber(T, i, near) {
    const w = T[i]; if (!w) return null;
    if (/^\d{1,3}$/.test(w.k)) return { n: +w.k, len: 1 };
    if (w.dev) {
      let k = stripSuffix(w.k), n = npNum(k); if (n == null) n = npNum(w.k);
      if (n == null && near) { const m = npNumNear(w.k) || npNumNear(k); if (m) return { n: m.n, len: 1, fuzzy: m.d >= 1 }; }
      if (n == null) return null;
      if (n < 10 && T[i + 1] && npNum(T[i + 1].k) === 100) { const r = readNumber(T, i + 2); return r && T[i + 2] && !(/^\d/.test(T[i + 2].k)) && r.n < 100 ? { n: n * 100 + r.n, len: 2 + r.len } : { n: n * 100, len: 2 }; }
      if (n === 100) { const r = T[i + 1] && T[i + 1].dev ? readNumber(T, i + 1) : null; return r && r.n < 100 ? { n: 100 + r.n, len: 1 + r.len } : { n: 100, len: 1 }; }
      return { n, len: 1 };
    }
    let a = enWord(w.k); if (!a) { const m = w.k.match(/^(\d+)(st|nd|rd|th)$/); return m ? { n: +m[1], len: 1 } : null; }
    let n = a.n, len = 1, j = i + 1;
    if (w.k === 'a' ) return null;
    if (a.t === 'one' && T[j] && enWord(T[j].k)?.t === 'hund') { n *= 100; len++; j++; a = { t: 'hund' }; }
    if (a.t === 'hund') { if (T[j] && T[j].k === 'and') j++; const b = T[j] && enWord(T[j].k); if (b && b.t !== 'hund') { const r = readNumber(T, j); if (r && r.n < 100) { n += r.n; len = j - i + r.len; } } return { n, len }; }
    if (a.t === 'ten' && T[j]) { const b = enWord(T[j].k); if (b && b.t === 'one' && b.n > 0) { n += b.n; len++; } }
    return { n, len };
  }
  function findBook(T, i) { // longest name starting at i; returns { b, len, fuzzy }
    let best = null;
    let pre = 0, pl = 0;
    if (T[i] && PREFIX.has(T[i].k) && T[i + 1]) { pre = PREFIX.get(T[i].k); pl = 1; }
    for (const tryPre of pl ? [1, 0] : [0]) {
      const s = i + (tryPre ? pl : 0); if (!T[s]) continue;
      for (const n of NAMES) {
        if (tryPre ? n.num !== pre : n.num) continue;
        const L = n.words.length;
        // match word by word, or the words joined (भजन संग्रह / भजनसंग्रह), with Nepali case endings (यूहन्नाको)
        for (const span of [L, 1, 2, 3]) {
          if (!T[s + span - 1]) continue;
          let got = T.slice(s, s + span).map((x) => x.k).join(''); const got2 = stripSuffix(got);
          if (got === n.joined || got2 === n.joined) { const len = span + (tryPre ? pl : 0); if (!best || len > best.len || (best.fuzzy && len >= best.len)) best = { b: n.b, len, fuzzy: false }; }
          else if ((!best || best.fuzzy) && span === L && n.joined.length >= (/[\u0900-\u097f]/.test(n.joined) ? 4 : 5)) { // a near miss, word for word (a mis-heard name)
            const dev = /[\u0900-\u097f]/.test(n.joined);
            // Nepali: the first letter must match, and at most a letter and a vowel off ("यूहना", "रूमी")
            const d = dev ? (got[0] === n.joined[0] ? Math.min(wlev(got, n.joined), wlev(got2, n.joined)) : 9) : Math.min(lev(got, n.joined), lev(got2, n.joined));
            if (d <= (dev ? (n.joined.length >= 6 ? 1.5 : 1) : n.joined.length >= 8 ? 2 : 1) && (!best || d < best.d)) best = { b: n.b, len: span + (tryPre ? pl : 0), fuzzy: true, d };
          }
        }
      }
      if (best) return best;
    }
    // a bare numbered name with no number said ("Corinthians 13") is not enough to pick 1 or 2: skip it
    return best;
  }

  /** Read references from one phrase. ctx = { b, c, v, at } from the last thing heard, for "verse 17" and "next verse".
      Returns a list, in order, of { b, c, v1, v2, kind: 'verse'|'chapter'|'weak', fuzzy, from } */
  function parse(text, ctx, now = Date.now()) {
    const out = []; const T = tokens(text);
    const fresh = ctx && ctx.b != null && now - (ctx.at || 0) < 90000;
    for (let i = 0; i < T.length; i++) {
      const bk = findBook(T, i);
      if (bk && bk.fuzzy) { const nx = findBook(T, i + 1); if (nx && !nx.fuzzy) continue; } // "to Philippians": the real name starts a word later
      let j = i + (bk ? bk.len : 0);
      const startsWithKw = !bk && T[i] && (CHAP.has(stripSuffix(T[i].k)) || VERSE.has(stripSuffix(T[i].k)));
      if (!bk && !startsWithKw) continue;
      // collect what follows: numbers and the words chapter / verse / to
      const items = []; let k = j, gap = 0;
      while (k < T.length && items.length < 10) {
        const w = T[k]; const sk = stripSuffix(w.k);
        const isKw = CHAP.has(sk) || CHAP.has(w.k) || VERSE.has(sk) || VERSE.has(w.k);
        const isWord = isKw || RANGE.has(sk) || RANGE.has(w.k) || RANGE_END.has(sk) || RANGE_END.has(w.k) || FILLER.has(sk) || FILLER.has(w.k);
        // a number word heard slightly wrong only counts right next to अध्याय / पद ("पद सोर", "तिन अध्याय")
        const last = items[items.length - 1]; const near = !isWord && ((last && (last.t === 'c' || last.t === 'v')) || isKwTok(T[k + 1]));
        const num = readNumber(T, k, near); if (isKw && num && !/^\d/.test(w.k)) num.n = 0;
        if (num && num.n > 0 && num.n <= 176) { items.push({ t: 'n', n: num.n, fuzzy: num.fuzzy, dig: /^\d/.test(w.k) }); k += num.len; gap = 0; continue; }
        // "पद्सोर": पद and the number run together
        const pm = w.dev && !isKw && sk.match(/^प[दज](.{2,})$/); const pn = pm && readNumber([{ k: pm[1], dev: true }], 0, true);
        if (pn && pn.n > 0 && pn.n <= 176) { items.push({ t: 'v', dev: true }, { t: 'n', n: pn.n, fuzzy: pn.fuzzy }); k++; gap = 0; continue; }
        if (w.k === ':') items.push({ t: ':' });
        else if (CHAP.has(sk) || CHAP.has(w.k) || (w.dev && sk.length >= 3 && wlev(sk, CHAP_NP) <= 1.5)) items.push({ t: 'c', dev: w.dev });
        else if (VERSE.has(sk) || VERSE.has(w.k)) items.push({ t: 'v', dev: w.dev });
        else if (RANGE.has(sk) || RANGE.has(w.k)) items.push({ t: 'r' });
        else if (RANGE_END.has(w.k) || RANGE_END.has(sk)) { /* सम्म ends a range */ }
        else if (FILLER.has(w.k) || FILLER.has(sk)) { if (++gap > 2) break; }
        else break;
        k++;
      }
      // label each number: chapter, verse or range end. English says "chapter 3"; Nepali also says "३ अध्याय"
      const nums = items.filter((x) => x.t === 'n');
      for (let q = 0; q < items.length; q++) {
        const it = items[q]; if (it.t !== 'c' && it.t !== 'v') continue;
        const prev = items[q - 1]?.t === 'n' && !items[q - 1].l ? items[q - 1] : null, next = items[q + 1]?.t === 'n' && !items[q + 1].l ? items[q + 1] : null;
        const nextTaken = next && (items[q + 2]?.t === 'c' || items[q + 2]?.t === 'v');
        const target = next && !nextTaken ? next : prev || next;
        if (target) target.l = it.t;
      }
      for (let q = 0; q < items.length; q++) if (items[q].t === ':' && items[q - 1]?.t === 'n' && items[q + 1]?.t === 'n') { items[q - 1].l = items[q - 1].l || 'c'; items[q + 1].l = items[q + 1].l || 'v'; }
      for (let q = 0; q < items.length; q++) if (items[q].t === 'r' && items[q + 1]?.t === 'n') items[q + 1].l = 'r';
      let c = (nums.find((x) => x.l === 'c') || {}).n, v1 = (nums.find((x) => x.l === 'v') || {}).n, v2 = (nums.find((x) => x.l === 'r') || {}).n;
      const free = nums.filter((x) => !x.l);
      if (bk) {
        if (c == null && free.length) c = free.shift().n;
        if (v1 == null && free.length && (free[0] !== nums[nums.length - 1] || nums.length >= 2)) v1 = free.shift().n;
        // "verses 16 and 17": the next number straight after the verse
        if (v1 != null && v2 == null && free.length && free[0].n === v1 + 1) v2 = free.shift().n;
        if (v2 != null && (v1 == null || v2 < v1)) v2 = null;
        if (c == null) { i = Math.max(i, k - 1); continue; }
        const saidChapter = nums.some((x) => x.l === 'c') && items.some((x) => x.t === 'c');
        const used = nums.filter((x) => x.n === c || x.n === v1 || x.n === v2);
        const kind = v1 ? 'verse' : saidChapter ? 'chapter' : 'weak', fuzzy = bk.fuzzy || used.some((x) => x.fuzzy);
        const said = items.some((x) => x.t === 'c' || x.t === 'v' || x.t === ':');
        // too little to go on: a guess with no अध्याय / पद / chapter / verse said, or (in Nepali) a name and a number word,
        // which is mostly a person ("याकूबका दुई छोरा", "यहोशूले बाह्र")
        if ((fuzzy && !said) || (kind === 'weak' && T[i].dev && !used.some((x) => x.dig))) { i = Math.max(i, k - 1); continue; }
        out.push({ b: bk.b, c, v1: v1 || 0, v2: v1 ? v2 || v1 : 0, kind: v1 ? 'verse' : saidChapter ? 'chapter' : 'weak', fuzzy: bk.fuzzy || used.some((x) => x.fuzzy), from: T.slice(i, k).map((x) => x.raw).join(' ') });
      } else if (fresh) {
        // "verse 17" / "पद सत्र" on its own, or "chapter 4 verse 2", reads in the book (and chapter) just heard
        if (c != null && v1 == null && items[0].t === 'c' && !items.some((x) => x.t === 'v')) out.push({ b: ctx.b, c, v1: 0, v2: 0, kind: 'chapter', fuzzy: false, ctx: true, from: T.slice(i, k).map((x) => x.raw).join(' ') });
        else if (v1 != null || (items[0].t === 'v' && free.length)) {
          if (v1 == null) v1 = free.shift().n; if (v2 != null && v2 < v1) v2 = null;
          out.push({ b: ctx.b, c: c != null ? c : ctx.c, v1, v2: v2 || v1, kind: 'verse', fuzzy: nums.some((x) => x.fuzzy), ctx: true, from: T.slice(i, k).map((x) => x.raw).join(' ') });
        }
      }
      i = Math.max(i, k - 1);
    }
    if (fresh && ctx.v && NEXT_RE.test(text)) out.push({ b: ctx.b, c: ctx.c, v1: ctx.v + 1, v2: ctx.v + 1, kind: 'verse', fuzzy: false, ctx: true, next: true, from: 'next verse' });
    return out;
  }

  // ---------- finding a quoted verse ----------
  const STOP = new Set('the and of to that in he shall unto for i his a they be is him not them it with all thou thy was which my me but ye their have thee from as are when this out were by you up there hath then had'.split(' '));
  const words = (t) => (String(t).match(/[a-z']+|[ऀ-ॿ‌‍]+/gi) || []).map((w) => key(w.replace(/'/g, ''))).filter((w) => w.length > 1);
  // Nepali is compared on groups of three letters, so "संसार लाई" (as heard) still meets "संसारलाई" (as printed)
  const grams = (t) => { const k = npKey(String(t).replace(/[^\u0900-\u0963\u0966-\u097f]/g, '')); const out = []; for (let i = 0; i + 3 <= k.length; i++) out.push(k.slice(i, i + 3)); return out; };
  const toks = (t) => (isDev(t) ? grams(t) : words(t));
  const indexes = new Map();
  /** Build (once) a word index for one Bible version: data[book][chapter][verse] = text */
  function* building(data, ix) {
    for (let b = 0; b < data.length; b++) {
      for (let c = 0; c < (data[b] || []).length; c++) for (let v = 0; v < (data[b][c] || []).length; v++) {
        const t = data[b][c][v]; if (!t) continue; const n = ix.refs.length; ix.refs.push((b << 16) | (c << 8) | v); // c<256, v<256
        const ws = toks(t); ix.toks.push(ws);
        for (const w of new Set(ws)) { let a = ix.post.get(w); if (!a) ix.post.set(w, (a = [])); a.push(n); }
      }
      yield b;
    }
    ix.N = ix.refs.length;
  }
  const sampleOf = (data) => { for (const bk of data) for (const ch of bk || []) for (const v of ch || []) if (v) return v; return ''; };
  function index(id, data) {
    const have = indexes.get(id); if (have && have.N) return have;
    const ix = { post: new Map(), refs: [], toks: [], N: 0, sample: sampleOf(data) }; for (const _ of building(data, ix)); indexes.set(id, ix); return ix;
  }
  /** Build the index a book at a time, so the page never freezes (about 2 s in all for three versions) */
  const pending = new Map();
  function prepare(id, data) {
    if (indexes.get(id)?.N) return Promise.resolve(indexes.get(id)); if (pending.has(id)) return pending.get(id);
    const p = new Promise((res) => {
      const ix = { post: new Map(), refs: [], toks: [], N: 0, sample: sampleOf(data) }; const it = building(data, ix);
      const step = () => { const end = Date.now() + 12; while (Date.now() < end) if (it.next().done) { indexes.set(id, ix); pending.delete(id); return res(ix); } setTimeout(step, 0); };
      step();
    });
    pending.set(id, p); return p;
  }
  const ready = (id) => !!indexes.get(id)?.N;
  const lcs = (a, b) => { const d = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { let p = 0; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = a[i - 1] === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = t; } } return d[b.length]; };
  /** The verses a speaker may be quoting. versions: [{ id, data }]. Returns up to 3 { b, c, v, score, inOrder, sure } */
  function match(text, versions, opts = {}) {
    const dev = isDev(text); const q = dev ? grams(text).slice(-70) : words(text).slice(-18); if (q.length < (dev ? 15 : 5)) return [];
    const best = new Map();
    for (const { id, data } of versions) {
      if (!data) continue; const ix = indexes.get(id)?.N ? indexes.get(id) : opts.wait === false ? null : index(id, data); if (!ix || !ix.N || isDev(ix.sample) !== dev) continue; const score = new Map();
      for (const w of new Set(q)) { const a = ix.post.get(w); if (!a || a.length > ix.N * 0.06 || STOP.has(w)) continue; const idf = Math.log(ix.N / a.length); for (const n of a) score.set(n, (score.get(n) || 0) + idf); }
      const top = [...score].sort((x, y) => y[1] - x[1]).slice(0, 25);
      for (const [n, s] of top) {
        const inOrder = lcs(q, ix.toks[n]); const total = s + inOrder * 0.8; const r = ix.refs[n]; const k = r;
        const prev = best.get(k); if (!prev || prev.total < total) best.set(k, { b: r >> 16, c: ((r >> 8) & 255) + 1, v: (r & 255) + 1, total: Math.round(total * 10) / 10, inOrder });
      }
    }
    const list = [...best.values()].sort((x, y) => y.total - x.total).slice(0, 3);
    const [a, b] = list; const need = dev ? { o: 22, t: 60, gap: 12 } : { o: 6, t: 12, gap: 4 };
    if (a) a.sure = a.inOrder >= need.o && a.total >= need.t && (!b || a.total >= b.total * 1.35 || a.inOrder >= b.inOrder + need.gap);
    return list;
  }

  R.Voice = { parse, match, prepare, ready, tokens, npKey, readNumber, index, npNumNear, wlev };
})(typeof ROHI !== 'undefined' ? ROHI : window.ROHI);
