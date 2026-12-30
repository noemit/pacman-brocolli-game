(() => {
  'use strict';

  const STORAGE_KEY = 'tappy_arcade_muted_v1';
  let AC = null;
  let noiseBuf = null;
  let muted = false;
  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (_) {}

  const muteListeners = new Set();

  function getContext() {
    if (!AC) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      AC = new Ctx();
    }
    if (AC.state === 'suspended') {
      AC.resume().catch(() => {});
    }
    return AC;
  }

  function unlock() {
    const a = getContext();
    if (!a) return;
    if (a.state === 'suspended') a.resume().catch(() => {});
  }

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });

  function getNoiseBuffer(a) {
    if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
    const len = a.sampleRate * 1;
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function isMuted() {
    return muted;
  }

  function setMuted(val) {
    muted = Boolean(val);
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (_) {}
    for (const fn of muteListeners) {
      try { fn(muted); } catch (_) {}
    }
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function onMuteChange(fn) {
    muteListeners.add(fn);
    return () => muteListeners.delete(fn);
  }

  function haptic(ms = 10) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function playNoise({ dur = 0.05, filterType = 'bandpass', freq = 1200, q = 1.5, vol = 0.15, delay = 0 } = {}) {
    if (muted) return;
    const a = getContext();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const src = a.createBufferSource();
    src.buffer = getNoiseBuffer(a);
    const filter = a.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = a.createGain();
    gain.gain.setValueAtTime(Math.max(vol, 0.0001), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(a.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function playTone({ f0 = 440, f1 = 440, dur = 0.08, type = 'sine', vol = 0.14, delay = 0, attack = 0.003 } = {}) {
    if (muted) return;
    const a = getContext();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(f0, 1), t0);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // ASMR Sounds
  function pop(variant = 'silicone', pitch = 1) {
    const jitter = rand(0.95, 1.05) * pitch;
    if (variant === 'wrap') {
      // Crisp, warm air-pocket pop (no harsh highpass hiss)
      playTone({ f0: 340 * jitter, f1: 115 * jitter, dur: 0.028, type: 'sine', vol: 0.18, attack: 0.001 });
      playNoise({ dur: 0.014, filterType: 'bandpass', freq: rand(950, 1350) * pitch, q: 3.2, vol: 0.15 });
      haptic(10);
    } else {
      // Round, soft hollow silicone "pock"
      playTone({ f0: 270 * jitter, f1: 110 * jitter, dur: 0.032, type: 'sine', vol: 0.18, attack: 0.0015 });
      playNoise({ dur: 0.012, filterType: 'bandpass', freq: 680 * jitter, q: 2.2, vol: 0.07 });
      haptic(8);
    }
  }

  function chomp() {
    for (let i = 0; i < 3; i++) {
      const delay = i * 0.09;
      playNoise({ dur: 0.032, filterType: 'bandpass', freq: rand(900, 1300), q: 1.8, vol: 0.18, delay });
      playTone({ f0: rand(220, 280), f1: 110, dur: 0.035, type: 'triangle', vol: 0.12, delay, attack: 0.001 });
    }
    playTone({ f0: 440, f1: 587, dur: 0.1, type: 'sine', vol: 0.12, delay: 0.26, attack: 0.004 });
    haptic(12);
  }

  function giggle() {
    playTone({ f0: 523.25, f1: 587.33, dur: 0.1, type: 'sine', vol: 0.16, attack: 0.004 });
    playTone({ f0: 659.25, f1: 783.99, dur: 0.14, type: 'sine', vol: 0.15, delay: 0.08, attack: 0.004 });
    haptic(10);
  }

  function celebrate() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      playTone({ f0: f, f1: f, dur: 0.24, type: 'sine', vol: 0.15, delay: idx * 0.07, attack: 0.004 });
    });
    haptic(14);
  }

  function lullaby(sleep = true) {
    const notes = sleep ? [659.25, 523.25, 392.0] : [392.0, 523.25, 659.25];
    notes.forEach((f, idx) => {
      playTone({ f0: f, f1: f, dur: 0.3, type: 'sine', vol: 0.12, delay: idx * 0.12, attack: 0.01 });
    });
    haptic(8);
  }

  let lastBounceAt = 0;
  function ballBounce(intensity = 0.5) {
    const now = performance.now();
    if (now - lastBounceAt < 35) return;
    lastBounceAt = now;
    const v = Math.min(1, Math.max(0.15, intensity));
    const jitter = rand(0.92, 1.08);
    playTone({ f0: 220 * jitter, f1: 150 * jitter, dur: 0.024, type: 'sine', vol: 0.12 * v, attack: 0.001 });
  }

  const C_MAJOR = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];

  function marimba(noteIdx = 0) {
    const f = C_MAJOR[Math.abs(noteIdx) % C_MAJOR.length];
    playTone({ f0: f, f1: f * 0.998, dur: 0.38, type: 'sine', vol: 0.2, attack: 0.003 });
    playTone({ f0: f * 4, f1: f * 4, dur: 0.06, type: 'sine', vol: 0.05, attack: 0.002 });
    haptic(7);
  }

  function woodClack(pitch = 1) {
    const j = rand(0.95, 1.05) * pitch;
    playTone({ f0: 420 * j, f1: 180 * j, dur: 0.022, type: 'sine', vol: 0.16, attack: 0.001 });
    playNoise({ dur: 0.012, filterType: 'bandpass', freq: 1100 * j, q: 2.2, vol: 0.09 });
    haptic(6);
  }

  function windChime(noteIdx = 0) {
    const f = PENTATONIC[Math.abs(noteIdx) % PENTATONIC.length] * 2;
    playTone({ f0: f, f1: f, dur: 0.65, type: 'sine', vol: 0.14, attack: 0.004 });
    playTone({ f0: f * 2, f1: f * 2, dur: 0.32, type: 'sine', vol: 0.04, attack: 0.004 });
    haptic(5);
  }

  function inflate(scale = 0.5) {
    const s = Math.max(0.2, Math.min(1.5, scale));
    playTone({ f0: 190 + s * 160, f1: 240 + s * 200, dur: 0.06, type: 'sine', vol: 0.11, attack: 0.004 });
    haptic(4);
  }

  function switchClick(on = true, heavy = false) {
    const jitter = rand(0.96, 1.05);
    if (heavy) {
      playNoise({ dur: 0.045, filterType: 'lowpass', freq: on ? 1400 : 950, q: 1, vol: 0.28 });
      playTone({ f0: on ? 190 : 140, f1: 65, dur: 0.065, type: 'triangle', vol: 0.26, attack: 0.001 });
      playTone({ f0: on ? 950 : 620, f1: 300, dur: 0.025, type: 'square', vol: 0.07, delay: 0.006 });
      haptic(18);
    } else {
      const fBase = (on ? 1500 : 1050) * jitter;
      playNoise({ dur: 0.022, filterType: 'bandpass', freq: fBase, q: 2.2, vol: 0.22 });
      playTone({ f0: (on ? 420 : 300) * jitter, f1: 110, dur: 0.032, type: 'triangle', vol: 0.18, attack: 0.001 });
      haptic(10);
    }
  }

  const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  function keycap(profile = 'creamy', down = true, noteIdx = 0) {
    const jitter = rand(0.97, 1.03);
    if (profile === 'kalimba') {
      if (!down) return;
      const freq = PENTATONIC[Math.abs(noteIdx) % PENTATONIC.length];
      playTone({ f0: freq, f1: freq * 0.998, dur: 0.42, type: 'sine', vol: 0.22, attack: 0.004 });
      playTone({ f0: freq * 2, f1: freq * 2, dur: 0.14, type: 'sine', vol: 0.06, attack: 0.003 });
      haptic(8);
      return;
    }
    if (profile === 'thocky') {
      if (down) {
        playTone({ f0: 175 * jitter, f1: 72 * jitter, dur: 0.05, type: 'sine', vol: 0.28, attack: 0.001 });
        playNoise({ dur: 0.028, filterType: 'lowpass', freq: 720 * jitter, q: 1.4, vol: 0.18 });
        haptic(11);
      } else {
        playTone({ f0: 210 * jitter, f1: 115 * jitter, dur: 0.026, type: 'sine', vol: 0.1, attack: 0.001 });
      }
      return;
    }
    if (profile === 'clicky') {
      if (down) {
        playNoise({ dur: 0.02, filterType: 'highpass', freq: 2400 * jitter, q: 1.5, vol: 0.22 });
        playTone({ f0: 1350 * jitter, f1: 420 * jitter, dur: 0.024, type: 'square', vol: 0.09, attack: 0.001 });
        playTone({ f0: 260 * jitter, f1: 95 * jitter, dur: 0.035, type: 'triangle', vol: 0.14, attack: 0.001 });
        haptic(10);
      } else {
        playNoise({ dur: 0.015, filterType: 'highpass', freq: 2100 * jitter, q: 1.5, vol: 0.1 });
      }
      return;
    }
    // creamy (default)
    if (down) {
      playTone({ f0: 320 * jitter, f1: 120 * jitter, dur: 0.042, type: 'triangle', vol: 0.2, attack: 0.002 });
      playNoise({ dur: 0.022, filterType: 'bandpass', freq: 1150 * jitter, q: 1.8, vol: 0.14 });
      haptic(8);
    } else {
      playTone({ f0: 380 * jitter, f1: 180 * jitter, dur: 0.025, type: 'sine', vol: 0.08, attack: 0.002 });
    }
  }

  function dialTick(speed = 1, warm = false) {
    const pitch = Math.min(1.4, Math.max(0.85, 0.92 + speed * 0.08)) * rand(0.97, 1.03);
    playNoise({ dur: 0.014, filterType: 'bandpass', freq: 2100 * pitch, q: 3.2, vol: 0.16 });
    playTone({ f0: 680 * pitch, f1: 240 * pitch, dur: 0.02, type: 'triangle', vol: 0.12, attack: 0.001 });
    if (warm) {
      playTone({ f0: 880 * pitch, f1: 880 * pitch, dur: 0.06, type: 'sine', vol: 0.08, attack: 0.002 });
    }
    haptic(6);
  }

  function zipperTick(progress = 0.5) {
    const p = 0.85 + Math.max(0, Math.min(1, progress)) * 0.45;
    playNoise({ dur: 0.016, filterType: 'bandpass', freq: 2600 * p, q: 2.6, vol: 0.14 });
    playTone({ f0: 950 * p, f1: 420 * p, dur: 0.018, type: 'triangle', vol: 0.09, attack: 0.001 });
    haptic(4);
  }

  function waterDrop(noteIdx = 0) {
    const base = PENTATONIC[Math.abs(noteIdx) % PENTATONIC.length];
    const jitter = rand(0.985, 1.015);
    playTone({ f0: base * 0.88 * jitter, f1: base * 1.15 * jitter, dur: 0.18, type: 'sine', vol: 0.17, attack: 0.004 });
    playTone({ f0: base * 2 * jitter, f1: base * 2 * jitter, dur: 0.12, type: 'sine', vol: 0.05, delay: 0.015 });
    haptic(6);
  }

  function crackle(mode = 'ice', intensity = 1) {
    const v = Math.min(1.2, Math.max(0.4, intensity));
    if (mode === 'ice') {
      playNoise({ dur: 0.045, filterType: 'highpass', freq: rand(2200, 3400), q: 1.8, vol: 0.2 * v });
      playTone({ f0: rand(1400, 2200), f1: rand(420, 700), dur: 0.038, type: 'triangle', vol: 0.12 * v, attack: 0.001 });
      playNoise({ dur: 0.025, filterType: 'bandpass', freq: rand(3500, 5000), q: 2.5, vol: 0.12 * v, delay: 0.018 });
    } else {
      // warm pastel wax
      playNoise({ dur: 0.04, filterType: 'bandpass', freq: rand(900, 1500), q: 1.4, vol: 0.22 * v });
      playTone({ f0: rand(380, 560), f1: rand(120, 200), dur: 0.045, type: 'triangle', vol: 0.15 * v, attack: 0.001 });
    }
    haptic(12);
  }

  function chime(combo = 0) {
    const idx = Math.min(PENTATONIC.length - 3, Math.max(0, combo % 7));
    const f = PENTATONIC[idx];
    playTone({ f0: f, f1: f, dur: 0.28, type: 'sine', vol: 0.16, attack: 0.005 });
    playTone({ f0: f * 1.25, f1: f * 1.25, dur: 0.32, type: 'sine', vol: 0.12, delay: 0.05, attack: 0.005 });
    playTone({ f0: f * 1.5, f1: f * 1.5, dur: 0.36, type: 'sine', vol: 0.1, delay: 0.1, attack: 0.005 });
    haptic(12);
  }

  function uiTap() {
    playTone({ f0: 520, f1: 320, dur: 0.03, type: 'sine', vol: 0.09, attack: 0.002 });
    haptic(5);
  }

  window.TappyAudio = {
    getContext,
    unlock,
    isMuted,
    setMuted,
    toggleMute,
    onMuteChange,
    haptic,
    pop,
    switchClick,
    keycap,
    dialTick,
    zipperTick,
    waterDrop,
    crackle,
    chime,
    chomp,
    giggle,
    celebrate,
    lullaby,
    ballBounce,
    marimba,
    woodClack,
    windChime,
    inflate,
    uiTap
  };
})();
