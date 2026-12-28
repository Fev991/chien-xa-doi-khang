(function (global) {
  'use strict';

  let audioCtx = null;
  let bgmTimer = null;
  let bgmStep = 0;

  // Synthesized tactical arcade bass + lead sequence (0 KB external files)
  const BASS_NOTES = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
  const LEAD_NOTES = [440, 0, 523.25, 0, 587.33, 523.25, 493.88, 0];

  function ensureCtx() {
    if (!audioCtx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  const SoundFX = {
    sfxEnabled: true,
    bgmEnabled: false,
    hapticsEnabled: true,

    vibrate(pattern) {
      if (!this.hapticsEnabled) return;
      try {
        if (navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    },

    playTone(freq, endFreq, dur, type = 'square', vol = 0.08) {
      if (!this.sfxEnabled) return;
      try {
        const ctx = ensureCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + dur);
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch (_) {}
    },

    playNoise(dur = 0.22, vol = 0.12, cutoff = 600) {
      if (!this.sfxEnabled) return;
      try {
        const ctx = ensureCtx();
        if (!ctx) return;
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, ctx.currentTime);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch (_) {}
    },

    shot(heavy = false) {
      if (heavy) {
        this.playTone(250, 68, 0.22, 'sawtooth', 0.11);
        this.playNoise(0.14, 0.08, 700);
        this.vibrate(25);
      } else {
        this.playTone(540, 155, 0.085, 'square', 0.05);
      }
    },

    ricochet() {
      this.playTone(980, 1420, 0.07, 'triangle', 0.06);
    },

    explosion(big = false) {
      this.playTone(big ? 130 : 175, 34, big ? 0.34 : 0.18, 'sawtooth', big ? 0.14 : 0.1);
      this.playNoise(big ? 0.36 : 0.2, big ? 0.15 : 0.09, big ? 520 : 760);
      this.vibrate(big ? [35, 25, 45] : 18);
    },

    planePass() {
      this.playTone(115, 78, 0.9, 'sawtooth', 0.045);
      this.playNoise(0.75, 0.04, 340);
    },

    airdropAlert() {
      this.playTone(260, 390, 0.22, 'triangle', 0.08);
      setTimeout(() => this.playTone(390, 520, 0.22, 'triangle', 0.08), 170);
    },

    bossAlert() {
      this.playTone(160, 110, 0.35, 'sawtooth', 0.12);
      setTimeout(() => this.playTone(140, 90, 0.45, 'sawtooth', 0.13), 260);
      this.vibrate([50, 40, 70]);
    },

    coin() {
      this.playTone(680, 1020, 0.12, 'sine', 0.08);
    },

    upgrade() {
      this.playTone(440, 660, 0.12, 'triangle', 0.09);
      setTimeout(() => this.playTone(660, 880, 0.16, 'triangle', 0.09), 110);
    },

    startBGM() {
      if (!this.bgmEnabled || bgmTimer !== null) return;
      ensureCtx();
      bgmTimer = setInterval(() => {
        if (!this.bgmEnabled) return;
        const ctx = ensureCtx();
        if (!ctx || ctx.state !== 'running') return;
        const idx = bgmStep % BASS_NOTES.length;
        const bFreq = BASS_NOTES[idx];
        const lFreq = LEAD_NOTES[idx];
        bgmStep++;

        // Soft pulsing bass
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bFreq, ctx.currentTime);
        gain.gain.setValueAtTime(0.032, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.23);

        // Occasional synth lead accent
        if (lFreq > 0) {
          const lOsc = ctx.createOscillator();
          const lGain = ctx.createGain();
          lOsc.type = 'sine';
          lOsc.frequency.setValueAtTime(lFreq, ctx.currentTime);
          lGain.gain.setValueAtTime(0.016, ctx.currentTime);
          lGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
          lOsc.connect(lGain); lGain.connect(ctx.destination);
          lOsc.start(); lOsc.stop(ctx.currentTime + 0.17);
        }
      }, 240);
    },

    stopBGM() {
      if (bgmTimer !== null) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
    },

    setBGM(enabled) {
      this.bgmEnabled = !!enabled;
      if (this.bgmEnabled) this.startBGM();
      else this.stopBGM();
    }
  };

  global.SoundFX = SoundFX;
})(window);
