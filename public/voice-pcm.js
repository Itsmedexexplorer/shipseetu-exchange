class VoicePcm extends AudioWorkletProcessor {
  count = 0;
  sum = 0;
  samples = 0;
  frame = new Int16Array(8000);
  offset = 0;

  constructor() {
    super();
    this.port.onmessage = () => {
      this.flush();
      this.port.postMessage(null);
    };
  }

  flush() {
    if (this.offset === 0) return;
    const data = this.frame.slice(0, this.offset);
    this.port.postMessage(data, [data.buffer]);
    this.offset = 0;
  }

  process(inputs) {
    for (const value of inputs[0]?.[0] ?? []) {
      this.sum += value;
      this.samples++;
      this.count += 16000;
      if (this.count < sampleRate) continue;
      this.count -= sampleRate;
      this.frame[this.offset++] = Math.round(
        Math.max(-1, Math.min(1, this.sum / this.samples)) * 32767,
      );
      this.sum = 0;
      this.samples = 0;
      if (this.offset === this.frame.length) this.flush();
    }
    return true;
  }
}
registerProcessor("voice-pcm", VoicePcm);
