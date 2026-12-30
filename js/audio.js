/* Naija Ops - Procedural Web Audio Synthesizer */
(function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.ambientGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.started = false;
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);

      // Build reusable white noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 2.0;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.clips = {};
      this.warAmbStarted = false;
      this._startAmbience();
      this._loadRealClips();
      this.started = true;
    }

    async _loadRealClips() {
      const files = {
        shot: 'assets/gunshot.wav',
        reload: 'assets/gun-reload.wav',
        pistol: 'assets/pistol-shot-233473.mp3',
        explosion: 'assets/explosion.mp3',
        war: 'assets/war-environment.wav'
      };
      for (const [key, url] of Object.entries(files)) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const ab = await res.arrayBuffer();
          this.clips[key] = await this.ctx.decodeAudioData(ab);
          if (key === 'war' && !this.warAmbStarted && this.clips.war) {
            this.warAmbStarted = true;
            const src = this.ctx.createBufferSource();
            src.buffer = this.clips.war;
            src.loop = true;
            const g = this.ctx.createGain();
            g.gain.value = 0.22;
            src.connect(g).connect(this.master);
            src.start();
          }
        } catch (_) {}
      }
    }

    _playClip(key, vol = 0.7, rate = 1.0, pan = 0) {
      const buf = this.clips && this.clips[key];
      if (!buf || !this.ctx || this.muted) return false;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = this.ctx.createGain();
      g.gain.value = vol;
      if (this.ctx.createStereoPanner && pan !== 0) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
        src.connect(g).connect(p).connect(this.master);
      } else {
        src.connect(g).connect(this.master);
      }
      src.start();
      return true;
    }

    setMuted(m) {
      this.muted = m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _startAmbience() {
      const ctx = this.ctx;
      const ambGain = ctx.createGain();
      ambGain.gain.value = 0.14;
      ambGain.connect(this.master);
      this.ambientGain = ambGain;

      // Low Lagos overpass wind / distant traffic rumble
      const n1 = ctx.createBufferSource();
      n1.buffer = this.noiseBuffer;
      n1.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 175;
      const n1g = ctx.createGain();
      n1g.gain.value = 0.55;
      n1.connect(lp).connect(n1g).connect(ambGain);
      n1.start();

      // Distant urban hum / generator drone
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      const lp2 = ctx.createBiquadFilter();
      lp2.type = 'lowpass';
      lp2.frequency.value = 110;
      const og = ctx.createGain();
      og.gain.value = 0.16;
      osc.connect(lp2).connect(og).connect(ambGain);
      osc.start();
    }

    playSuppressedShot() {
      if (!this.ctx || this.muted) return;
      if (this._playClip('shot', 0.45, 1.06 + (Math.random() - 0.5) * 0.08)) return;
      const t = this.ctx.currentTime;

      // Punchy suppressed low thump
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.65, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      osc.connect(og).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.11);

      // Filtered gas puff / hiss
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 + Math.random() * 250, t);
      bp.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      n.connect(bp).connect(ng).connect(this.master);
      n.start(t, Math.random() * 0.5, 0.16);

      // Metallic bolt cycle clack
      const b = this.ctx.createBufferSource();
      b.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2800;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.setValueAtTime(0.14, t + 0.035);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      b.connect(hp).connect(bg).connect(this.master);
      b.start(t, Math.random() * 0.4, 0.08);
    }

    playPistolShot() {
      if (!this.ctx || this.muted) return;
      if (this._playClip('pistol', 0.85, 1.0 + (Math.random() - 0.5) * 0.04)) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.075);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.55, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(og).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.09);

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + Math.random() * 300, t);
      bp.Q.value = 0.9;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.38, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      n.connect(bp).connect(ng).connect(this.master);
      n.start(t, Math.random() * 0.5, 0.13);
    }

    playShotgunBlast() {
      if (!this.ctx || this.muted) return;
      if (this._playClip('shot', 0.78, 0.98 + (Math.random() - 0.5) * 0.06)) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.22);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.9, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(lp).connect(og).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.26);

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp2 = this.ctx.createBiquadFilter();
      lp2.type = 'lowpass';
      lp2.frequency.setValueAtTime(3400, t);
      lp2.frequency.exponentialRampToValueAtTime(420, t + 0.28);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.75, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
      n.connect(lp2).connect(ng).connect(this.master);
      n.start(t, Math.random() * 0.3, 0.32);
    }

    playEnemyShot(distance, pan = 0) {
      if (!this.ctx || this.muted) return;
      const atten = Math.max(0.05, Math.min(1, 16 / (distance + 8)));
      if (this._playClip('shot', 0.48 * atten, 0.88 + Math.random() * 0.14, pan)) return;
      const t = this.ctx.currentTime;

      let dest = this.master;
      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
        panner.connect(this.master);
        dest = panner;
      }

      // Sharp unsuppressed AK crack
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900 + Math.random() * 350, t);
      bp.Q.value = 0.7;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55 * atten, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      n.connect(bp).connect(ng).connect(dest);
      n.start(t, Math.random() * 0.5, 0.18);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.42 * atten, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(og).connect(dest);
      osc.start(t);
      osc.stop(t + 0.13);
    }

    playHitMarker(headshot = false) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = headshot ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(headshot ? 1480 : 620, t);
      osc.frequency.exponentialRampToValueAtTime(headshot ? 980 : 210, t + (headshot ? 0.09 : 0.045));
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(headshot ? 0.34 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (headshot ? 0.12 : 0.05));
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + (headshot ? 0.13 : 0.06));
      if (headshot) {
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(2200, t);
        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(0.18, t);
        g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc2.connect(g2).connect(this.master);
        osc2.start(t);
        osc2.stop(t + 0.15);
      }
    }

    playPlayerDamage() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(lp).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    playReload(stage = 0) {
      if (!this.ctx || this.muted) return;
      if (stage === 0 && this._playClip('reload', 0.65, 1.0)) return;
      if (stage > 0 && this.clips && this.clips.reload) return;
      const t = this.ctx.currentTime;
      const freqs = [480, 740, 1280];
      const f = freqs[stage] || 600;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      n.connect(bp).connect(g).connect(this.master);
      n.start(t, Math.random() * 0.4, 0.09);

      if (stage === 2) {
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(280, t);
        osc.frequency.exponentialRampToValueAtTime(520, t + 0.06);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.11, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(og).connect(this.master);
        osc.start(t);
        osc.stop(t + 0.08);
      }
    }

    playEmptyClick() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 920;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.10, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.03);
    }

    playFootstep(sprint = false) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 320 + Math.random() * 140;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(sprint ? 0.14 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      n.connect(bp).connect(g).connect(this.master);
      n.start(t, Math.random() * 0.6, 0.08);
    }

    playExplosion(distance = 10) {
      if (!this.ctx || this.muted) return;
      if (this._playClip('explosion', Math.max(0.2, Math.min(1, 26 / (distance + 8))), 0.95 + Math.random() * 0.1)) return;
      const t = this.ctx.currentTime;
      const atten = Math.max(0.15, Math.min(1, 28 / (distance + 10)));

      // Deep sub boom
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(95, t);
      osc.frequency.exponentialRampToValueAtTime(22, t + 0.55);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(1.1 * atten, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
      osc.connect(og).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.7);

      // Blast roar
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t);
      lp.frequency.exponentialRampToValueAtTime(160, t + 0.85);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.85 * atten, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      n.connect(lp).connect(ng).connect(this.master);
      n.start(t, 0, 1.0);
    }

    playRadioBeep(success = true) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const notes = success ? [780, 1040] : [520, 410];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        const st = t + idx * 0.09;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.16, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.09);
        osc.connect(g).connect(this.master);
        osc.start(st);
        osc.stop(st + 0.11);
      });
    }

    playRicochet() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 1800 + Math.random() * 1100;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.32, t + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    playBulletWhiz(pan = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      let dest = this.master;
      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.92, Math.min(0.92, pan));
        panner.connect(this.master);
        dest = panner;
      }
      // Supersonic crack + Doppler zip past ear
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800 + Math.random() * 900, t);
      bp.frequency.exponentialRampToValueAtTime(650, t + 0.14);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      n.connect(bp).connect(g).connect(dest);
      n.start(t, Math.random() * 0.4, 0.17);
    }

    playPickup(kind = 'medkit') {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const notes = kind === 'armor' ? [340, 520] : [520, 740, 960];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = kind === 'armor' ? 'triangle' : 'sine';
        const st = t + idx * 0.055;
        osc.frequency.setValueAtTime(f, st);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(kind === 'armor' ? 0.19 : 0.14, st + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
        osc.connect(g).connect(this.master);
        osc.start(st);
        osc.stop(st + 0.14);
      });
    }

    playJetHit() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      // Sharp metallic fuselage clang / bullet punch
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + Math.random() * 400, t);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      n.connect(bp).connect(ng).connect(this.master);
      n.start(t, Math.random() * 0.3, 0.16);

      // Deep hull thump
      const sub = this.ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(42, t + 0.15);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.52, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      sub.connect(lp).connect(sg).connect(this.master);
      sub.start(t);
      sub.stop(t + 0.18);

      // Brief high cockpit warning ping
      const ping = this.ctx.createOscillator();
      ping.type = 'square';
      ping.frequency.setValueAtTime(880, t);
      ping.frequency.exponentialRampToValueAtTime(520, t + 0.08);
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.11, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      ping.connect(pg).connect(this.master);
      ping.start(t);
      ping.stop(t + 0.10);
    }
  }

  window.NO = window.NO || {};
  window.NO.SoundEngine = SoundEngine;
})();
