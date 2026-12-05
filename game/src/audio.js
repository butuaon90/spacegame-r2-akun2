// Sound for Signal Spikes Aurora: one job, small synthesized cues, no audio files.
export function createAudio() {
  let ctx = null;
  let warned = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slide = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    ensure,
    blip(freq, dur, type, vol) { tone(freq, dur, type || 'sine', vol || 0.05); },
    chime() {
      tone(587, 0.16, 'sine', 0.06);
      tone(740, 0.16, 'sine', 0.06, 0.1);
      tone(880, 0.3, 'sine', 0.07, 0.2);
    },
    warn() {
      if (warned) return;
      warned = true;
      tone(196, 0.3, 'square', 0.04);
      tone(196, 0.3, 'square', 0.04, 0.35);
      setTimeout(() => { warned = false; }, 4000);
    },
    fanfare() {
      tone(440, 0.18, 'triangle', 0.07);
      tone(587, 0.18, 'triangle', 0.07, 0.15);
      tone(740, 0.18, 'triangle', 0.07, 0.3);
      tone(880, 0.5, 'triangle', 0.08, 0.45);
    },
    storm() { tone(80, 0.6, 'sawtooth', 0.03, 0, -25); },
  };
}
