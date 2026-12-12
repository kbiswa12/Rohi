/* ROHI Voice: passes the microphone's sound to the page in 100 ms pieces. The page gives the piece size
   (samples at the sound card's own rate) as processorOptions.n. Kept as its own file so the pages need no
   inline or blob: scripts (Content-Security-Policy). */
class Chunker extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const n = Math.round(Number(options && options.processorOptions && options.processorOptions.n));
    this.size = n >= 128 && n <= 48000 ? n : 1600;
    this.buf = new Float32Array(this.size); this.n = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.size) { this.port.postMessage(this.buf); this.buf = new Float32Array(this.size); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('rohi-chunker', Chunker);
