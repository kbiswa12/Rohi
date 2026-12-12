/* ROHI Worship: read PowerPoint, Word, PDF, OpenDocument and text files into lyric blocks, in the browser.
   Each file becomes { name, kind, blocks, warn, error }. A block is one slide (presentations) or one stanza (documents):
   { lines: [[{ t, f }]], title, isTitle, img, n, start }. A run's f is 1 (Preeti font), 0 (another font) or null (unknown). */
(function () {
  'use strict';
  const R = (window.ROHI = window.ROHI || {});
  const DEV = /[ऀ-ॿ]/;

  /* ---------------- ZIP ---------------- */
  async function inflate(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
  R.unzip = (buf) => {
    const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let end = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('zip');
    const files = new Map(); let p = dv.getUint32(end + 16, true); const n = dv.getUint16(end + 10, true);
    for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      files.set(new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)), { m: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), at: dv.getUint32(p + 42, true) });
      p += 46 + nl + xl + cl;
    }
    const bytes = async (name) => {
      const f = files.get(name.replace(/^\//, '')); if (!f) return null;
      const s = f.at + 30 + dv.getUint16(f.at + 26, true) + dv.getUint16(f.at + 28, true); const d = u8.subarray(s, s + f.size);
      return f.m === 0 ? d.slice() : f.m === 8 ? inflate(d) : null;
    };
    return { names: [...files.keys()], has: (x) => files.has(x), bytes, text: async (x) => { const b = await bytes(x); return b ? new TextDecoder().decode(b) : null; } };
  };

  /* ---------------- XML helpers (namespace-agnostic) ---------------- */
  const xml = (t) => new DOMParser().parseFromString(t || '<x/>', 'application/xml');
  const all = (el, name) => [...el.getElementsByTagNameNS('*', name)];
  const kid = (el, name) => el && [...el.children].find((c) => c.localName === name);
  const attr = (el, name) => { if (!el) return null; for (const a of el.attributes) if (a.localName === name) return a.value; return null; };
  const rid = (el, name) => { if (!el) return null; for (const a of el.attributes) if (a.localName === name && /relationships/.test(a.namespaceURI || '')) return a.value; return attr(el, name); };
  const up = (el, name) => { for (let e = el.parentElement; e; e = e.parentElement) if (e.localName === name) return e; return null; };
  const resolve = (base, target) => { if (target.startsWith('/')) return target.slice(1); const parts = base.split('/').slice(0, -1); for (const s of target.split('/')) { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); } return parts.join('/'); };
  async function rels(zip, part) {
    const i = part.lastIndexOf('/'); const doc = xml(await zip.text(part.slice(0, i + 1) + '_rels/' + part.slice(i + 1) + '.rels')); const m = {};
    for (const r of all(doc, 'Relationship')) if (attr(r, 'TargetMode') !== 'External') m[attr(r, 'Id')] = resolve(part, attr(r, 'Target'));
    return m;
  }

  /* ---------------- Preeti (legacy Nepali font) → Unicode ---------------- */
  const PM = {
    a: 'ब', b: 'द', c: 'अ', d: 'म', e: 'भ', f: 'ा', g: 'न', h: 'ज', i: 'ष्', j: 'व', k: 'प', l: 'ि', m: 'ः', n: 'ल', o: 'य', p: 'उ', q: 'त्र', r: 'च', s: 'क', t: 'त', u: 'ग', v: 'ख', w: 'ध', x: 'ह', y: 'थ', z: 'श',
    A: 'ब्', B: 'द्य', C: 'ऋ', D: 'म्', E: 'भ्', F: 'ँ', G: 'न्', H: 'ज्', I: 'क्ष्', J: 'व्', K: 'प्', L: 'ी', M: 'ः', N: 'ल्', O: 'इ', P: 'ए', Q: 'त्त', R: 'च्', S: 'क्', T: 'त्', U: 'ग्', V: 'ख्', W: 'ध्', X: 'ह्', Y: 'थ्', Z: 'श्',
    1: 'ज्ञ', 2: 'द्द', 3: 'घ', 4: 'द्ध', 5: 'छ', 6: 'ट', 7: 'ठ', 8: 'ड', 9: 'ढ', 0: 'ण्',
    '!': '१', '@': '२', '#': '३', $: '४', '%': '५', '^': '६', '&': '७', '*': '८', '(': '९', ')': '०',
    '`': 'ञ्', '~': 'ञ', '-': '(', _: ')', '=': '.', '+': 'ं', '[': 'ृ', '{': '', ']': 'े', '}': 'ै', '\\': '्', '|': '्र',
    ';': 'स', ':': 'स्', "'": 'ु', '"': 'ू', '‘': 'ु', '’': 'ु', '“': 'ू', '”': 'ू', '<': '?', '.': '।', '>': 'श्र', '/': 'र', '?': 'रु',
    '¡': 'ज्ञ्', '¢': 'द्घ', '£': 'घ्', '¤': 'झ्', '¥': 'र्‍', '§': 'ट्ट', '©': 'र', '«': '्र', '°': 'ङ्ग', '¶': 'ठ्ठ', '¸': 'ड्ढ', '¿': 'रू', 'Å': 'हृ', 'Ë': 'ङ्ग', 'Ì': 'न्न', 'Í': 'ङ्क', 'Î': 'ङ्ख',
    'Ö': '=', 'Ø': '्य', 'Ù': ';', 'Û': '!', 'Ü': '%', 'Ý': 'ट्ठ', 'ß': 'द्म', 'å': 'द्व', 'ç': 'ॐ', 'é': 'झ', '÷': '/', 'ˆ': 'फ्', '˜': 'ऽ', '•': 'ड्ड', '‹': 'ङ्घ', '›': 'द्र', 'Œ': 'त्त्', 'œ': 'त्र्',
  };
  const C = '[\\u0915-\\u0939\\u0958-\\u095F]';
  const SIGNS = '[\\u093E-\\u094C\\u0901-\\u0903\\u0962\\u0963]';
  R.preetiToUnicode = (s) => {
    if (!s) return s;
    let t = s.replace(/O\{/g, 'ई').replace(/qm/g, 'क्र').replace(/Qm/g, 'क्त').replace(/km/g, 'फ').replace(/pm/g, 'ऊ');
    t = [...t].map((c) => PM[c] ?? c).join('');
    t = t.replace(/्ा/g, '');
    t = t.replace(new RegExp('ि((?:' + C + '्)*' + C + ')', 'g'), '$1ि');
    t = t.replace(new RegExp('((?:' + C + '्)*' + C + SIGNS + '*)\\uE000', 'g'), 'र्$1').replace(//g, 'र्');
    return t.replace(/अा/g, 'आ').replace(/आे/g, 'ओ').replace(/आै/g, 'औ').replace(/एे/g, 'ऐ').replace(/ाे|ेा/g, 'ो').replace(/ाै/g, 'ौ');
  };
  R.isPreetiFont = (f) => !!f && /preeti|kantipur|sagarmatha|himali|fontasy|pcs ?nepali|aakriti|ganess|shangrila|nepali normal|kanchan/i.test(f);
  // text typed in Preeti looks like "o]z" d]/f] k|e'": brackets and pipes inside words, lots of f, capitals at word ends
  R.isPreetiText = (s) => {
    if (!s || DEV.test(s)) return false;
    const w = s.split(/\s+/).filter((x) => /[a-zA-Z]/.test(x)); if (w.length < 2) return false;
    const odd = w.filter((x) => /[a-z][\]\[{}|\\]|[\]\[{}|\\][a-z]|[a-z][A-Z]|^[a-z]*[A-Z][a-z]+[A-Z]|['"][a-z]/.test(x)).length;
    const letters = s.replace(/[^a-zA-Z]/g, ''); const fr = (letters.match(/f/g) || []).length / Math.max(1, letters.length);
    const eng = w.filter((x) => /^(the|and|you|your|is|are|of|to|in|my|we|lord|god|jesus|love|will|for|with|our|me|he|his|all|be)$/i.test(x.replace(/[^a-z]/gi, ''))).length;
    return eng / w.length < 0.15 && (odd / w.length >= 0.2 || (letters.length >= 15 && fr > 0.09));
  };
  // a line is a list of runs; preeti decides runs whose font is unknown
  R.lineText = (line, preeti) => line.map((r) => (r.f === 1 || (r.f == null && preeti) ? R.preetiToUnicode(r.t) : r.t)).join('').replace(/[ \t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  R.unknownText = (blocks) => blocks.flatMap((b) => b.lines.flatMap((l) => l.filter((r) => r.f == null).map((r) => r.t))).join(' ');
  R.hasPreetiRuns = (blocks) => blocks.some((b) => b.lines.some((l) => l.some((r) => r.f === 1)));

  const runFont = (rPr) => { if (!rPr) return null; for (const n of ['latin', 'cs', 'ea', 'sym']) { const f = attr(kid(rPr, n), 'typeface'); if (f && !f.startsWith('+')) return f; } return null; };
  const fontFlag = (f, deckPreeti) => (f ? (R.isPreetiFont(f) ? 1 : 0) : deckPreeti ? 1 : null);
  const clean = (lines) => { const out = lines.map((l) => l.filter((r) => r.t)).filter((l) => l.map((r) => r.t).join('').trim()); return out; };

  /* ---------------- PowerPoint (.pptx) ---------------- */
  async function readPptx(zip) {
    const pres = 'ppt/presentation.xml'; const pdoc = xml(await zip.text(pres)); const prel = await rels(zip, pres);
    const order = all(pdoc, 'sldId').map((s) => prel[rid(s, 'id')]).filter(Boolean);
    // theme / master fonts set to Preeti make every run without its own font Preeti
    let deckPreeti = false;
    for (const n of zip.names.filter((x) => /^ppt\/(theme\/theme|slideMasters\/slideMaster)\d+\.xml$/.test(x))) if (/typeface="[^"]*(preeti|kantipur|sagarmatha|himali|fontasy)/i.test(await zip.text(n))) deckPreeti = true;
    const blocks = [];
    for (const [i, part] of order.entries()) {
      const src = await zip.text(part); if (!src) continue; const doc = xml(src); const sld = doc.documentElement;
      if (attr(sld, 'show') === '0') continue; // hidden slide
      const rl = await rels(zip, part); const lines = []; let titleRuns = []; const pics = [];
      for (const el of all(sld, '*')) {
        if (el.localName === 'sp') {
          const ph = all(el, 'ph')[0]; const type = ph ? attr(ph, 'type') || 'body' : '';
          if (/sldNum|dt|ftr|hdr/.test(type)) continue;
          const body = kid(el, 'txBody'); if (!body) continue;
          const isTitle = type === 'title' || type === 'ctrTitle'; const out = [];
          for (const p of all(body, 'p')) {
            let line = []; const pr = kid(kid(p, 'pPr'), 'defRPr');
            for (const c of p.children) {
              if (c.localName === 'br') { out.push(line); line = []; }
              else if (c.localName === 'r' || (c.localName === 'fld' && !/slidenum|datetime/i.test(attr(c, 'type') || ''))) line.push({ t: all(c, 't').map((x) => x.textContent).join(''), f: fontFlag(runFont(kid(c, 'rPr')) || runFont(pr), deckPreeti) });
            }
            out.push(line);
          }
          const cl = clean(out); if (isTitle) titleRuns = titleRuns.concat(cl); else lines.push(...cl);
        } else if (el.localName === 'tc') {
          for (const p of all(el, 'p')) { const line = all(p, 'r').map((r) => ({ t: all(r, 't').map((x) => x.textContent).join(''), f: fontFlag(runFont(kid(r, 'rPr')), deckPreeti) })); lines.push(line); }
        } else if (el.localName === 'pic' && !up(el, 'bg')) {
          const blip = all(el, 'blip')[0]; const ext = all(el, 'ext')[0]; const target = blip && rl[rid(blip, 'embed')];
          if (target && /\.(png|jpe?g|gif|webp)$/i.test(target)) pics.push({ target, area: (+attr(ext, 'cx') || 1) * (+attr(ext, 'cy') || 1) });
        }
      }
      const tl = titleRuns; const body = clean(lines);
      const b = { n: i + 1, lines: body, title: tl.length ? tl : null, isTitle: !body.length && tl.length > 0, img: null };
      if (!body.length && !tl.length && pics.length) { const p = pics.sort((x, y) => y.area - x.area)[0]; b.img = { name: p.target.split('/').pop(), bytes: await zip.bytes(p.target) }; }
      blocks.push(b);
    }
    return blocks;
  }

  /* ---------------- Word (.docx) ---------------- */
  async function readDocx(zip) {
    const doc = xml(await zip.text('word/document.xml')); const styles = (await zip.text('word/styles.xml')) || '';
    const docPreeti = /w:(ascii|hAnsi)="[^"]*(preeti|kantipur|sagarmatha|himali|fontasy)/i.test(styles.match(/<w:docDefaults[\s\S]*?<\/w:docDefaults>/)?.[0] || '');
    const styleFont = {}; for (const m of styles.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[\s\S]*?<\/w:style>/g)) { const f = m[0].match(/w:(?:ascii|hAnsi)="([^"]+)"/); if (f) styleFont[m[1]] = f[1]; }
    const paras = [];
    for (const p of all(doc, 'p')) {
      if (up(p, 'Fallback')) continue; // the same text box is stored twice; read it once
      const box = up(p, 'txbxContent');
      const ps = kid(p, 'pPr'); const style = attr(kid(ps, 'pStyle'), 'val') || ''; const sf = styleFont[style];
      const head = /^(heading[1-3]|title|subtitle|शीर्षक)/i.test(style) || !!kid(ps, 'outlineLvl');
      let line = []; const lines = [line];
      for (const r of all(p, 'r')) {
        if (up(r, 'txbxContent') !== box || up(r, 'Fallback') && !up(p, 'Fallback')) continue; const rp = kid(r, 'rPr'); const rf = kid(rp, 'rFonts'); const f = attr(rf, 'ascii') || attr(rf, 'hAnsi') || attr(rf, 'cs') || sf || null;
        const flag = f ? (R.isPreetiFont(f) ? 1 : 0) : docPreeti ? 1 : null;
        for (const c of r.children) {
          if (c.localName === 't') line.push({ t: c.textContent, f: flag });
          else if (c.localName === 'tab') line.push({ t: ' ', f: 0 });
          else if (c.localName === 'br' || c.localName === 'cr') { if (attr(c, 'type') === 'page') { line = []; lines.push(null, line); } else { line = []; lines.push(line); } }
        }
      }
      paras.push({ head, lines });
    }
    // paragraphs → stanzas: blank paragraphs (or page breaks) end a stanza; headings are song titles
    const blocks = []; let cur = null;
    const flush = () => { if (cur && cur.lines.length) blocks.push(cur); cur = null; };
    for (const p of paras) {
      for (const l of p.lines) {
        if (l === null) { flush(); blocks.push({ lines: [], brk: true }); continue; }
        const txt = l.map((r) => r.t).join('').trim();
        if (!txt) { flush(); continue; }
        if (p.head) { flush(); blocks.push({ lines: [], title: [l], isTitle: true }); continue; }
        (cur ||= { lines: [] }).lines.push(l);
      }
    }
    flush(); return blocks;
  }

  /* ---------------- OpenDocument (.odp / .odt) ---------------- */
  const odfLines = (el) => {
    const lines = [[]];
    const walk = (n) => { for (const c of n.childNodes) {
      if (c.nodeType === 3) lines.at(-1).push({ t: c.nodeValue, f: null });
      else if (c.localName === 'line-break') lines.push([]);
      else if (c.localName === 's') lines.at(-1).push({ t: ' '.repeat(+attr(c, 'c') || 1), f: null });
      else if (c.localName === 'tab') lines.at(-1).push({ t: ' ', f: null });
      else if (c.localName !== 'annotation') walk(c);
    } };
    walk(el); return lines;
  };
  async function readOdp(zip) {
    const doc = xml(await zip.text('content.xml')); const blocks = [];
    all(doc, 'page').forEach((pg, i) => {
      let title = null; const lines = []; let img = null;
      for (const fr of all(pg, 'frame')) {
        const cls = attr(fr, 'class') || ''; if (/page-number|footer|date-time|header|notes/.test(cls)) continue;
        const ls = clean(all(fr, 'p').flatMap(odfLines));
        if (cls === 'title') title = (title || []).concat(ls); else lines.push(...ls);
        const im = all(fr, 'image')[0]; if (im && !ls.length) img = attr(im, 'href');
      }
      blocks.push({ n: i + 1, lines, title, isTitle: !lines.length && !!title, img: !lines.length && !title && img && /\.(png|jpe?g|gif|webp)$/i.test(img) ? { target: img } : null });
    });
    for (const b of blocks) if (b.img) b.img = { name: b.img.target.split('/').pop(), bytes: await zip.bytes(b.img.target) };
    return blocks;
  }
  async function readOdt(zip) {
    const doc = xml(await zip.text('content.xml')); const body = all(doc, 'text')[0] || doc.documentElement; const blocks = []; let cur = null;
    const flush = () => { if (cur && cur.lines.length) blocks.push(cur); cur = null; };
    for (const el of all(body, '*').filter((x) => x.localName === 'p' || x.localName === 'h')) {
      if (up(el, 'p') || up(el, 'h')) continue;
      const ls = odfLines(el);
      for (const l of ls) {
        if (!l.map((r) => r.t).join('').trim()) { flush(); continue; }
        if (el.localName === 'h') { flush(); blocks.push({ lines: [], title: [l], isTitle: true }); continue; }
        (cur ||= { lines: [] }).lines.push(l);
      }
    }
    flush(); return blocks;
  }

  /* ---------------- PDF (pdf.js) ---------------- */
  let pdfjs = null;
  async function readPdf(buf) {
    if (!pdfjs) {
      pdfjs = await import(new URL('vendor/pdfjs/pdf.min.js', location.href).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js', location.href).href;
    }
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: false }).promise;
    const rows = [];
    for (let pn = 1; pn <= doc.numPages; pn++) {
      const page = await doc.getPage(pn); const tc = await page.getTextContent(); let row = null;
      for (const it of tc.items) {
        if (!('str' in it)) continue; const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
        if (!row || Math.abs(row.y - y) > h * 0.5) { row = { page: pn, y, h, runs: [] }; rows.push(row); }
        if (it.str) { const prev = row.runs.at(-1); const gap = prev && it.transform[4] - prev.x2 > h * 0.25 && !/[\u094D\u0000]$/.test(prev.t) && !/^[\u093E-\u094D\u0901-\u0903\u0000]/.test(it.str) ? ' ' : ''; row.runs.push({ t: gap + it.str, f: null, x2: it.transform[4] + (it.width || 0) }); row.h = Math.max(row.h, h); }
        if (it.hasEOL) row = null;
      }
      page.cleanup();
    }
    // some PDFs store Nepali in display order (ि before its letter) and lose half-letters; put ि back after its letter
    const joined = rows.flatMap((r) => r.runs.map((x) => x.t)).join(' ');
    const visual = /(^|[\s(“"'])\u093F/.test(joined);
    const broken = visual || /\u0000|[\uE000-\uF8FF]/.test(joined);
    for (const r of rows) {
      let t = r.runs.map((x) => x.t).join('').replace(/\u0000/g, '');
      t = t.replace(/\u094D\s+(?=[\u0915-\u0939])/g, '\u094D');
      if (visual) t = t.replace(new RegExp('\u093F((?:' + C + '\u094D)*' + C + ')', 'g'), '$1\u093F');
      r.runs = [{ t, f: null }];
    }
    const text = rows.filter((r) => r.runs.map((x) => x.t).join('').trim());
    const gaps = text.slice(1).map((r, i) => (r.page === text[i].page ? text[i].y - r.y : 0)).filter((g) => g > 0).sort((a, b) => a - b);
    const gap = gaps[Math.floor(gaps.length / 2)] || 14; const hs = text.map((r) => r.h).sort((a, b) => a - b); const mh = hs[Math.floor(hs.length / 2)] || 10;
    const blocks = []; let cur = null;
    text.forEach((r, i) => {
      const prev = text[i - 1]; const brk = !prev || prev.page !== r.page || prev.y - r.y > gap * 1.6;
      const line = r.runs.map(({ t, f }) => ({ t, f }));
      if (r.h > mh * 1.3 && line.map((x) => x.t).join('').trim().length <= 60) { if (cur) blocks.push(cur); cur = null; blocks.push({ lines: [], title: [line], isTitle: true }); return; }
      if (brk || !cur) { if (cur) blocks.push(cur); cur = { lines: [] }; if (prev && prev.page !== r.page) cur.pageBrk = true; }
      cur.lines.push(line);
    });
    if (cur) blocks.push(cur);
    blocks.broken = broken;
    return blocks;
  }

  /* ---------------- plain text ---------------- */
  function readTxt(t) {
    const blocks = []; let cur = null; const flush = () => { if (cur && cur.lines.length) blocks.push(cur); cur = null; };
    for (const raw of t.replace(/\r/g, '').split('\n')) {
      const s = raw.trim(); let m;
      if (!s) { flush(); continue; }
      if (/^(-{3,}|={3,}|_{3,})$/.test(s)) { flush(); blocks.push({ lines: [], brk: true }); continue; }
      if ((m = s.match(/^(?:#{1,3}\s+|title\s*:\s*|शीर्षक\s*:\s*)(.+)$/i))) { flush(); blocks.push({ lines: [], title: [[{ t: m[1], f: 0 }]], isTitle: true, hard: true }); continue; }
      (cur ||= { lines: [] }).lines.push([{ t: raw.trim(), f: null }]);
    }
    flush(); return blocks;
  }

  /* ---------------- where does each song start? ---------------- */
  const HEADLINE = /^\s*\[?\s*(verse|v|stanza|chorus|korus|c|refrain|pre-?chorus|bridge|ending|outro|tag|intro|कोरस|पद|अन्तरा|स्थायी)\s*([0-9०-९]*)\s*\]?\s*[:.)-]?\s*$/i;
  const plain = (l) => l.map((r) => r.t).join('').trim();
  R.markStarts = (blocks, kind) => {
    const deck = kind === 'pptx' || kind === 'odp';
    // a short slide at the start (or after a blank or picture slide), or a one-line stanza, followed by fuller lyrics is a song title
    blocks.forEach((b, i) => {
      if (b.isTitle || b.img || !b.lines.length || b.title) return;
      const next = blocks.slice(i + 1).find((x) => x.lines.length || x.isTitle || x.img || x.brk);
      if (!next || !next.lines.length || next.lines.length <= b.lines.length) return;
      const ok = b.lines.length <= (deck ? 2 : 1) && b.lines.every((l) => plain(l).length <= 45 && !HEADLINE.test(plain(l)) && !/x\s*\d+\)?$/i.test(plain(l)));
      const prev = blocks[i - 1];
      if (ok && (!deck || !prev || (!prev.lines.length && !prev.isTitle))) { b.isTitle = true; b.title = b.lines; b.lines = []; }
    });
    const titled = blocks.some((b) => b.isTitle);
    let prevTitle = null, brk = true;
    for (const b of blocks) {
      b.start = false; b.skip = false;
      if (b.img) { brk = true; continue; }
      if (!b.lines.length && !b.isTitle) { b.skip = true; brk = true; continue; }
      const t = b.title ? b.title.map(plain).join(' ').toLowerCase() : null;
      if (b.isTitle) b.start = true;
      else if (deck) b.start = brk || (t != null && t !== prevTitle);
      else b.start = brk || (b.pageBrk && !titled);
      if (t != null) prevTitle = t;
      brk = false;
    }
    return blocks;
  };

  /* ---------------- entry point ---------------- */
  R.importFile = async (file) => {
    const name = file.name; const ext = (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
    const out = { name, kind: ext, blocks: [], warn: '', error: '' };
    try {
      if (ext === 'ppt' || ext === 'pps') out.error = 'This is an old PowerPoint file. Open it in PowerPoint, choose File → Save As → PowerPoint Presentation (.pptx), then import that file.';
      else if (ext === 'doc') out.error = 'This is an old Word file. Open it in Word, choose File → Save As → Word Document (.docx), then import that file.';
      else if (ext === 'key') out.error = 'This is a Keynote file. In Keynote choose File → Export To → PowerPoint, then import the .pptx file.';
      else if (ext === 'pages') out.error = 'This is a Pages file. In Pages choose File → Export To → Word, then import the .docx file.';
      else if (/^(png|jpe?g|gif|webp|heic)$/.test(ext)) out.error = 'This is a picture. Add pictures in the Media tab, or ask the worship team for the PowerPoint or Word file so the words can be read.';
      else if (ext === 'pptx' || ext === 'ppsx' || ext === 'pptm') { out.kind = 'pptx'; out.blocks = await readPptx(R.unzip(await file.arrayBuffer())); }
      else if (ext === 'docx' || ext === 'docm') { out.kind = 'docx'; out.blocks = await readDocx(R.unzip(await file.arrayBuffer())); }
      else if (ext === 'odp') out.blocks = await readOdp(R.unzip(await file.arrayBuffer()));
      else if (ext === 'odt') out.blocks = await readOdt(R.unzip(await file.arrayBuffer()));
      else if (ext === 'pdf') {
        out.blocks = await readPdf(await file.arrayBuffer());
        const t = out.blocks.flatMap((b) => [...(b.title || []), ...b.lines]).map(plain).join('\n');
        if (!t.trim()) out.error = 'No words found in this PDF. It may be scanned pictures. Ask the worship team for the PowerPoint or Word file, or type the lyrics with Library → Paste lyrics.';
        else if (out.blocks.broken || /[\uE000-\uF8FF]/.test(t) || (DEV.test(t) && (t.match(/(^|\s)[ा-्]/g) || []).length > t.split(/\s+/).length * 0.05)) out.warn = 'Some Nepali letters in this PDF may come out wrong. Check the words below; if they look jumbled, ask for the PowerPoint or Word file.';
      } else if (ext === 'txt' || ext === 'text' || ext === 'md' || !ext) {
        const b = new Uint8Array(await file.arrayBuffer()); const t = b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(b) : new TextDecoder().decode(b);
        out.kind = 'txt'; out.blocks = readTxt(t);
      } else out.error = 'ROHI Worship can read PowerPoint (.pptx), Word (.docx), PDF, OpenDocument (.odp, .odt) and text (.txt) files.';
    } catch (err) {
      console.error(err); out.error = 'Could not read this file. If it opens in PowerPoint or Word, save it again as .pptx or .docx and try once more.';
    }
    if (!out.error) { R.markStarts(out.blocks, out.kind); if (!out.blocks.some((b) => b.lines.length || b.img)) out.error = 'No song words were found in this file.'; }
    return out;
  };
})();
