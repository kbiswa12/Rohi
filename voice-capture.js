/* ROHI Voice (desktop app and website): listens to a microphone or the sound desk input, cuts the sound into spoken phrases
   (a phrase ends after a short pause) and hands each phrase, as 16 kHz samples, to the speech engine. */
(function (R) {
  'use strict';
  const RATE = 16000, CHUNK = 1600; // 100 ms
  // voice-worklet.js sends one message every 100 ms at the context's own rate
  const WORKLET_URL = new URL('voice-worklet.js', document.baseURI).href;

  /** Start listening. opts: { deviceId, onPhrase(Float32Array), onLevel(level 0..1, speaking) }. Returns { stop(), label } */
  async function start(opts) {
    const audio = { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true };
    if (opts.deviceId) audio.deviceId = { exact: opts.deviceId };
    const stream = await navigator.mediaDevices.getUserMedia({ audio });
    // a 16 kHz context when the browser allows it; Firefox cannot connect a microphone to one, so it gets the
    // computer's own rate and the sound is brought down to 16 kHz here
    let ctx = null, src = null;
    try { ctx = new AudioContext({ sampleRate: RATE }); src = ctx.createMediaStreamSource(stream); }
    catch {
      if (ctx) ctx.close().catch(() => {});
      try { ctx = new AudioContext(); src = ctx.createMediaStreamSource(stream); } catch (err) { for (const t of stream.getTracks()) t.stop(); throw err; }
    }
    const ratio = ctx.sampleRate / RATE; // 1 unless the browser refused a 16 kHz context
    try { await ctx.audioWorklet.addModule(WORKLET_URL); } catch (err) { for (const t of stream.getTracks()) t.stop(); ctx.close().catch(() => {}); throw err; }
    const node = new AudioWorkletNode(ctx, 'rohi-chunker', { numberOfInputs: 1, numberOfOutputs: 0, processorOptions: { n: Math.round(CHUNK * ratio) } });
    src.connect(node);
    if (ctx.state === 'suspended') await ctx.resume();

    // phrase finder: an adaptive noise floor; speech is well above it
    let noise = 0.01, phrase = null, quiet = 0, voiced = 0; const pre = [];
    // to 16 kHz: each new sample is the average of the ones it stands for (which also keeps high hiss out)
    const down = (x) => { if (ratio === 1) return x; const n = Math.floor(x.length / ratio), y = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio)); let t = 0; for (let k = a; k < b; k++) t += x[k]; y[i] = t / (b - a); } return y; };
    const finish = () => {
      if (phrase && voiced >= 4) { const len = phrase.reduce((a, c) => a + c.length, 0), out = new Float32Array(len); let o = 0; for (const c of phrase) { out.set(c, o); o += c.length; } opts.onPhrase(out); }
      phrase = null; quiet = 0; voiced = 0;
    };
    node.port.onmessage = (ev) => {
      const x = down(ev.data); let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
      const rms = Math.sqrt(s / x.length);
      const speaking = rms > Math.max(noise * 3, 0.006);
      noise = rms < noise ? noise * 0.9 + rms * 0.1 : speaking ? noise : noise * 0.995 + rms * 0.005;
      opts.onLevel && opts.onLevel(Math.min(1, rms * 8), speaking);
      if (!phrase) {
        pre.push(x); if (pre.length > 3) pre.shift();
        if (speaking) { phrase = pre.splice(0); voiced = 1; }
        return;
      }
      phrase.push(x);
      if (speaking) { voiced++; quiet = 0; } else quiet++;
      if (quiet >= 6 || phrase.length >= 80) finish(); // 0.6 s pause, or 8 s at most
    };
    const track = stream.getAudioTracks()[0];
    let stopped = false;
    const stop = () => {
      if (stopped) return; stopped = true;
      try { node.port.onmessage = null; src.disconnect(); node.disconnect(); } catch {}
      for (const t of stream.getTracks()) t.stop();
      ctx.close().catch(() => {});
    };
    track.addEventListener('ended', () => { stop(); opts.onEnded && opts.onEnded(); });
    return { stop, label: track.label || 'Microphone' };
  }

  async function devices() {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput').map((d) => ({ id: d.deviceId, label: d.label })); } catch { return []; }
  }

  R.VoiceMic = { start, devices };
})(window.ROHI);
