// SLIPSTREAM GP — audio.js
// One job: all sound, synthesized with plain WebAudio — no audio files.
// Engine hum follows speed; beeps mark the countdown; a filtered-noise
// burst marks nitro. Everything is guarded: no AudioContext, no crash.

(function () {
  function EngineAudio() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.nitroSrc = null;
    this.nitroGain = null;
  }

  EngineAudio.prototype.ensure = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      var filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      return true;
    } catch (err) {
      this.ctx = null;
      return false;
    }
  };

  EngineAudio.prototype.setEngine = function (speed01, racing) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime;
    var target = racing ? 0.035 + speed01 * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speed01 * 190, t, 0.08);
  };

  EngineAudio.prototype.beep = function (freq, dur, when) {
    if (!this.ensure() || this.muted) return;
    try {
      var t = this.ctx.currentTime + (when || 0);
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (err) { /* sound is optional */ }
  };

  EngineAudio.prototype.countdownBeep = function (isGo) {
    this.beep(isGo ? 880 : 440, isGo ? 0.5 : 0.18);
  };

  EngineAudio.prototype.thud = function () {
    if (!this.ensure() || this.muted) return;
    try {
      var t = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    } catch (err) { /* sound is optional */ }
  };

  EngineAudio.prototype.setNitro = function (on) {
    if (!this.ctx || this.muted) {
      if (this.nitroGain) this.nitroGain.gain.value = 0;
      return;
    }
    try {
      if (on && !this.nitroSrc) {
        var len = this.ctx.sampleRate * 1;
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.nitroSrc = this.ctx.createBufferSource();
        this.nitroSrc.buffer = buf;
        this.nitroSrc.loop = true;
        var filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        this.nitroGain = this.ctx.createGain();
        this.nitroGain.gain.value = 0.06;
        this.nitroSrc.connect(filter);
        filter.connect(this.nitroGain);
        this.nitroGain.connect(this.ctx.destination);
        this.nitroSrc.start();
      } else if (!on && this.nitroSrc) {
        this.nitroSrc.stop();
        this.nitroSrc = null;
        this.nitroGain = null;
      }
    } catch (err) { /* sound is optional */ }
  };

  EngineAudio.prototype.toggleMute = function () {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    if (!this.muted) this.ensure();
    return this.muted;
  };

  window.SGP_EngineAudio = EngineAudio;
})();
