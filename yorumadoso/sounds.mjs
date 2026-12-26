// Tiny original cues. Each note is [MIDI pitch, offset, decay, peak, waveform].
const cues = {
  forecast: [
    [69, 0, 0.17, 0.07],
    [76, 0.11, 0.26, 0.08],
  ],
  route: [
    [71, 0, 0.09, 0.08],
    [78, 0.06, 0.16, 0.07],
  ],
  bolt: [
    [88, 0, 0.13, 0.055, 'triangle'],
    [54, 0.055, 0.21, 0.11, 'triangle'],
    [42, 0.12, 0.48, 0.16, 'triangle'],
  ],
  quake: [
    [40, 0, 0.24, 0.14, 'triangle'],
    [36, 0.13, 0.27, 0.14, 'triangle'],
    [33, 0.28, 0.36, 0.13, 'triangle'],
  ],
  wind: [
    [60, 0, 0.37, 0.07],
    [64, 0.07, 0.42, 0.07],
    [69, 0.16, 0.39, 0.06],
    [76, 0.25, 0.41, 0.05],
    [83, 0.32, 0.46, 0.045],
  ],
  left: [[64, 0, 0.07, 0.08, 'triangle']],
  right: [[67, 0, 0.07, 0.08, 'triangle']],
  rotate: [
    [69, 0, 0.11, 0.1, 'triangle'],
    [76, 0.04, 0.12, 0.08],
  ],
  cycle: [
    [72, 0, 0.13, 0.09],
    [76, 0.05, 0.15, 0.09],
    [79, 0.1, 0.18, 0.07],
  ],
  drop: [
    [50, 0, 0.13, 0.19, 'triangle'],
    [57, 0.02, 0.12, 0.08],
  ],
  clear: [
    [72, 0, 0.38, 0.15],
    [76, 0.065, 0.4, 0.13],
    [79, 0.13, 0.42, 0.12],
    [86, 0.2, 0.47, 0.08],
  ],
  level: [
    [84, 0.31, 0.27, 0.09],
    [88, 0.4, 0.32, 0.08],
    [91, 0.49, 0.49, 0.07],
  ],
  over: [
    [67, 0, 0.38, 0.12],
    [64, 0.18, 0.45, 0.12],
    [57, 0.36, 0.68, 0.13],
  ],
  pause: [
    [72, 0, 0.18, 0.09],
    [67, 0.07, 0.27, 0.1],
  ],
  start: [
    [67, 0, 0.2, 0.09],
    [72, 0.08, 0.32, 0.1],
  ],
};

export class Chimes {
  enable(on) {
    this.enabled = false;
    try {
      if (!on) {
        if (this.bus) {
          const now = this.ctx.currentTime;
          this.bus.gain.setTargetAtTime(0, now, 0.006);
          const oldBus = this.bus;
          setTimeout(() => oldBus.disconnect(), 100);
          this.bus = null;
        }
        return;
      }
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Audio();
        this.bus = null;
      }
      if (!this.bus) {
        this.bus = this.ctx.createGain();
        this.bus.gain.value = 0.46;
        this.bus.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {});
      this.enabled = true;
    } catch {
      /* The puzzle is playable with audio unavailable. */
    }
  }

  play(type, chain = 1) {
    if (!this.enabled || !Object.hasOwn(cues, type)) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const shift = type === 'clear' ? Math.min(12, Math.max(0, chain - 1) * 2) : 0;
      for (const [pitch, delay, decay, peak, waveform = 'sine'] of cues[type]) {
        const osc = ctx.createOscillator(),
          amp = ctx.createGain();
        const start = now + delay;
        osc.type = waveform;
        osc.frequency.value = 440 * 2 ** ((pitch + shift - 69) / 12);
        amp.gain.setValueAtTime(0, start);
        amp.gain.linearRampToValueAtTime(peak, start + 0.006);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        osc.connect(amp);
        amp.connect(this.bus);
        osc.onended = () => {
          osc.disconnect();
          amp.disconnect();
        };
        osc.start(start);
        osc.stop(start + decay + 0.01);
      }
    } catch {
      /* An interrupted audio device should not interrupt play. */
    }
  }
}
