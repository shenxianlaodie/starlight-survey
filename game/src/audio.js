// Synthesized sound effects only — no audio files: a scan ping, a discovery chime, a fuel
// pickup blip and a hull thud, all made with the Web Audio API. Nothing here runs until the
// player first interacts, so staged screenshots stay silent and error-free.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, slideTo) {
    if (!ensure() || ctx.state !== 'running') return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(0.9, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    scanPing() {
      tone(880, 0.5, 'sine', 1320);
    },
    discovery() {
      tone(660, 0.18, 'triangle');
      setTimeout(() => tone(990, 0.3, 'triangle'), 110);
      setTimeout(() => tone(1320, 0.4, 'sine'), 220);
    },
    pickup() {
      tone(520, 0.12, 'square', 780);
    },
    thud() {
      tone(90, 0.25, 'sawtooth', 45);
    },
    complete() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle'), i * 130));
    },
  };
}
