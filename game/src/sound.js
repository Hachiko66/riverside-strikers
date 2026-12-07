// Sounds, synthesized with WebAudio: no audio files, nothing to download.
// A kick thump, a softer pass click, a referee's whistle, and a crowd swell
// for a goal. Every call is guarded: with no gesture yet, or no audio
// device, the game stays silent instead of throwing.

export function createSound() {
  let audioCtx = null;
  let silenced = false;

  function ensureContext() {
    if (audioCtx !== null) {
      return audioCtx;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor === undefined || Ctor === null) {
        return null;
      }
      audioCtx = new Ctor();
    } catch {
      audioCtx = null;
    }
    return audioCtx;
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    const ctx = ensureContext();
    if (ctx === null || silenced) {
      return;
    }
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      const hasSlide = slideTo !== undefined && slideTo !== null;
      if (hasSlide) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      }
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  function crowdSwell(dur, gainValue, lowpass) {
    const ctx = ensureContext();
    if (ctx === null || silenced) {
      return;
    }
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let sample = 0; sample < len; sample = sample + 1) {
        const fade = 1 - sample / len;
        data[sample] = (Math.random() * 2 - 1) * fade;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  function whistleBlasts() {
    // Two blasts: a short one, then a long one a beat later.
    tone(2200, 0.35, 'square', 0.08);
    setTimeout(() => tone(2200, 0.7, 'square', 0.08), 420);
  }

  function cheerForGoal() {
    crowdSwell(1.4, 0.22, 900);
    tone(523, 0.5, 'triangle', 0.12, 784);
  }

  return {
    /** Call from the first user gesture so the context is allowed to start. */
    unlock() {
      ensureContext();
    },
    setMuted(value) {
      silenced = value;
    },
    isMuted() {
      return silenced;
    },
    play(name) {
      // Sounds the world asks for: 'kick' for a shot, 'pass' for a pass,
      // 'goal' for the crowd after a goal, 'whistle-fulltime' at 00:00.
      // Anything else is ignored — a typo in a sound name stays silent.
      if (name === 'kick') {
        tone(140, 0.09, 'sine', 0.25, 60);
      } else if (name === 'pass') {
        tone(190, 0.05, 'sine', 0.14, 90);
      } else if (name === 'goal') {
        cheerForGoal();
      } else if (name === 'whistle-fulltime') {
        whistleBlasts();
      }
    },
  };
}
