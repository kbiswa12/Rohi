// ROHI Voice: speech-to-text on this computer with Whisper (OpenAI, MIT licence) through Transformers.js
// (Apache-2.0). In the desktop app the model comes from the app's own server, which downloads it once and keeps it;
// on the website it comes from Hugging Face and the browser keeps it (see 'remote' below).
import { pipeline, env } from './vendor/transformers/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = false;
env.useWasmCache = false;
env.remoteHost = self.location.origin + '/speech-model/';
env.remotePathTemplate = '{model}/resolve/{revision}/';
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/transformers/', self.location.href).href;
// leave a core free for the screens; several cores only work when the page is cross-origin isolated
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;

const MODELS = { small: 'onnx-community/whisper-small', base: 'onnx-community/whisper-base' };
let asr = null, loading = null, which = '';

function load(model) {
  if (asr && which === model) return Promise.resolve(asr);
  if (loading && which === model) return loading;
  which = model; asr = null;
  const files = new Map(); let last = 0;
  loading = pipeline('automatic-speech-recognition', MODELS[model] || MODELS.small, {
    dtype: 'q8', device: 'wasm',
    progress_callback: (p) => {
      if (!p.file) return;
      if (p.status === 'progress' || p.status === 'done') {
        const f = files.get(p.file) || { loaded: 0, total: 0 };
        if (p.total) f.total = p.total; f.loaded = p.status === 'done' ? f.total || f.loaded : p.loaded || 0; files.set(p.file, f);
        const now = Date.now(); if (now - last < 250 && p.status !== 'done') return; last = now;
        let a = 0, b = 0; for (const x of files.values()) { a += x.loaded; b += x.total; }
        self.postMessage({ t: 'progress', loaded: a, total: b });
      }
    },
  }).then((p) => { if (which === model) asr = p; return p; }, (e) => { if (which === model) { loading = null; which = ''; } throw e; });
  return loading;
}

// Whisper sometimes repeats itself on noise ("dhyo dhyo dhyo…"): cut a phrase repeated 3+ times down to one
const tidy = (t) => String(t || '').replace(/(\S+(?:\s+\S+){0,3}?)(?:\s*\1){2,}/gu, '$1').replace(/\s+/g, ' ').trim();

// the website: models straight from Hugging Face (the same files the app's server fetches), kept in the browser's cache
function where(m) {
  if (!m.remote || env.remoteHost === m.remote) return;
  env.remoteHost = m.remote; env.useBrowserCache = true;
}

self.onmessage = async (ev) => {
  const m = ev.data || {};
  try {
    where(m);
    if (m.t === 'load') {
      const t0 = Date.now(); await load(m.model);
      self.postMessage({ t: 'ready', model: m.model, ms: Date.now() - t0, threads: env.backends.onnx.wasm.numThreads, isolated: !!self.crossOriginIsolated });
    } else if (m.t === 'hear') {
      const p = await load(m.model); const t0 = Date.now();
      const lang = m.lang === 'ne' ? 'nepali' : m.lang === 'en' ? 'english' : null;
      const r = await p(m.audio, { language: lang, task: 'transcribe', max_new_tokens: lang === 'english' ? 64 : 120, no_repeat_ngram_size: 5 });
      self.postMessage({ t: 'text', id: m.id, text: tidy(r && r.text), ms: Date.now() - t0 });
    }
  } catch (e) {
    self.postMessage({ t: 'error', id: m.id, message: (e && e.message) || String(e) });
  }
};
self.postMessage({ t: 'hello', isolated: !!self.crossOriginIsolated, threads: env.backends.onnx.wasm.numThreads });
