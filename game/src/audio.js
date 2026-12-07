// Harbor Derby — synthesised sound, no audio files.
// One job: every sound effect and the crowd bed, made with WebAudio alone.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  // Looping filtered noise that sounds like a crowd murmur.
  function startCrowd() {
    const c = ensure();
    if (!c || crowdSource) return;
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    crowdSource = c.createBufferSource();
    crowdSource.buffer = buf;
    crowdSource.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    crowdGain = c.createGain();
    crowdGain.gain.value = 0.028;
    crowdSource.connect(filter).connect(crowdGain).connect(c.destination);
    crowdSource.start();
  }

  function setCrowdLevel(level) {
    if (crowdGain && ctx) {
      crowdGain.gain.setTargetAtTime(0.02 + 0.05 * level, ctx.currentTime, 0.4);
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  }

  return {
    unlock,
    startCrowd,
    setCrowdLevel,
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      if (crowdGain && ctx) crowdGain.gain.value = muted ? 0 : 0.028;
      return muted;
    },
    kick(power = 1) {
      blip(150, 0.09, 'sine', 0.35 * power, 60);
      noiseBurst(0.06, 0.12 * power, 900);
    },
    pass() {
      blip(320, 0.07, 'triangle', 0.16, 180);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        setTimeout(() => blip(2350, 0.28, 'square', 0.07, 2250), i * 320);
      }
    },
    goalCheer() {
      noiseBurst(1.6, 0.5, 700);
      noiseBurst(1.2, 0.3, 1400);
      blip(220, 0.7, 'sawtooth', 0.1, 440); // goal horn swell
      blip(277, 0.7, 'sawtooth', 0.08, 554);
    },
    bounce() {
      blip(180, 0.05, 'sine', 0.12, 120);
    },
    tackle() {
      noiseBurst(0.1, 0.2, 500);
    },
  };
}
