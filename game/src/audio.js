// ROKET GRAVITASI — synthesised sounds only: no audio files, no network.
// A tiny WebAudio kit: thrust rumble, explosion, landing beep, UI click,
// win arpeggio. Everything is created lazily on first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustGain = null;
  let thrustSrc = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function blip(freq, dur, type = 'sine', vol = 0.2, slideTo = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) this.setThrust(0);
      return muted;
    },
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    click() { blip(660, 0.06, 'square', 0.08); },
    beep() { blip(880, 0.12, 'sine', 0.18); blip(1320, 0.14, 'sine', 0.12); },
    pop() { blip(300, 0.09, 'triangle', 0.2, 900); },
    crash() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.6);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3000, t);
      f.frequency.exponentialRampToValueAtTime(120, t + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + 0.6);
      blip(120, 0.5, 'sine', 0.35, 40);
    },
    win() {
      if (!ensure() || muted) return;
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => blip(f, 0.22, 'triangle', 0.2), i * 110);
      });
    },
    // Continuous thrust rumble: level 0..1.
    setThrust(level) {
      if (!ensure()) return;
      if (muted) level = 0;
      if (level > 0.02 && !thrustSrc) {
        thrustSrc = ctx.createBufferSource();
        thrustSrc.buffer = noiseBuffer(1);
        thrustSrc.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 420;
        thrustGain = ctx.createGain();
        thrustGain.gain.value = 0;
        thrustSrc.connect(f); f.connect(thrustGain); thrustGain.connect(master);
        thrustSrc.start();
      }
      if (thrustGain) {
        thrustGain.gain.setTargetAtTime(level * 0.32, ctx.currentTime, 0.06);
      }
      if (level <= 0.02 && thrustSrc) {
        const src = thrustSrc;
        const g = thrustGain;
        thrustSrc = null;
        thrustGain = null;
        setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 150);
        if (g) g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
    },
  };
}
