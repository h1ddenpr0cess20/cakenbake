/**
 * The bakery's sound, made on the spot: no files, only noise and oscillators
 * shaped by filters and envelopes.
 *
 * Three steady sounds follow the kitchen: the hand mixer's motor while it
 * runs, a soft rush while something pours into the bowl, and the low hum
 * of the oven while its element is on. Everything else is a short shaped
 * burst: an egg cracking, the dial's click, the door, the spray, a pan on
 * the rack, sprinkles, the oven's ding when it is up to heat, the bell.
 *
 * Nothing here runs until `start()` — the first click — since browsers will
 * not make sound before somebody has asked them to.
 */

export function createSound() {
  let ctx = null;
  let master = null;
  let noise = null;
  let hiss = null;
  let whir = null;
  let sift = null;
  let muted = false;
  let level = { burner: 0, stir: 0, mixer: 0, pour: 0 };

  function start() {
    if (ctx) {
      ctx.resume?.();
      return;
    }
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 4;
    master.connect(squash).connect(ctx.destination);

    /** Two seconds of white noise, looped wherever a steady noise is wanted. */
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    hiss = loop({ type: 'lowpass', frequency: 420 }, { type: 'highpass', frequency: 60 });
    sift = loop({ type: 'bandpass', frequency: 2600, Q: 0.8 }, { type: 'highpass', frequency: 900 });
    whir = motor();
  }

  /** The hand mixer's motor: a buzzing saw tone through a low filter, with a rattle of beaters on the bowl. */
  function motor() {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 165;
    const lp = filter({ type: 'lowpass', frequency: 900, Q: 0.7 });
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(lp).connect(gain).connect(master);
    osc.start();
    return { gain, osc };
  }

  /** A looping noise through two filters into a gain that starts silent. */
  function loop(a, b) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f1 = filter(a), f2 = filter(b);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(f1).connect(f2).connect(gain).connect(master);
    src.start();
    return { gain, f1 };
  }

  function filter({ type, frequency, Q = 1 }) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    return f;
  }

  /** A burst of noise, `length` seconds, through a filter, with a fast attack and a decay. */
  function burst({ at = 0, length = 0.05, type = 'bandpass', frequency = 2000, Q = 1, gain = 0.3, sweep = null }) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = filter({ type, frequency, Q });
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.01, length / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + length + 0.05);
  }

  /** A tone that falls from `from` to `to` hertz as it fades. */
  function tone({ at = 0, from = 440, to = from, length = 0.2, gain = 0.2, type = 'sine' }) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  const jitter = (v, k = 0.1) => v * (1 + (Math.random() - 0.5) * 2 * k);

  const play = {
    scrape() {
      burst({ length: 0.32, frequency: 2600, Q: 2, gain: 0.12, sweep: 1500 });
    },
    /** The shell on the rim: a crisp tap with a crunch in it. */
    crack() {
      tone({ from: jitter(1800), to: 900, length: 0.03, gain: 0.25, type: 'triangle' });
      burst({ length: 0.05, frequency: 3400, Q: 1.5, gain: 0.3 });
      burst({ at: 0.03, length: 0.06, frequency: 2600, Q: 2, gain: 0.18 });
    },
    plop() {
      tone({ from: jitter(320), to: 110, length: 0.12, gain: 0.35 });
    },
    /** A pinch of salt: a patter of fine grains. */
    salt() {
      for (let k = 0; k < 9; k++) burst({ at: k * 0.03 + Math.random() * 0.02, length: 0.012, type: 'highpass', frequency: jitter(6000, 0.2), gain: 0.05 });
    },
    knob() {
      burst({ length: 0.015, type: 'highpass', frequency: 2500, gain: 0.12 });
    },
    clink() {
      tone({ from: jitter(2400, 0.2), length: 0.08, gain: 0.05, type: 'triangle' });
    },
    /** Order up. */
    bell() {
      for (const [mult, g, len] of [[1, 0.3, 1.6], [2.76, 0.12, 1.0], [5.4, 0.05, 0.6]]) {
        tone({ from: 1320 * mult, length: len, gain: g });
        tone({ at: 0.18, from: 1100 * mult, length: len, gain: g * 0.8 });
      }
    },
    /** The oven's timer: a bright ding, twice. */
    ding() {
      for (const at of [0, 0.42]) {
        tone({ at, from: 1760, length: 0.9, gain: 0.16 });
        tone({ at, from: 1760 * 2.4, length: 0.4, gain: 0.04 });
      }
    },
    /** The oven door: a spring creak and a heavy hinge, or the thump of it shutting. */
    door(open = true) {
      if (open) {
        burst({ length: 0.3, frequency: 900, Q: 5, gain: 0.06, sweep: 1500 });
        tone({ at: 0.2, from: 90, to: 60, length: 0.18, gain: 0.25, type: 'triangle' });
      } else {
        tone({ from: 110, to: 60, length: 0.2, gain: 0.45, type: 'triangle' });
        burst({ length: 0.08, type: 'lowpass', frequency: 700, gain: 0.28 });
      }
    },
    /** Baking spray: a hiss. */
    spray() {
      burst({ length: 0.7, type: 'highpass', frequency: 4200, gain: 0.16, sweep: 6000 });
    },
    /** Sprinkles off the shaker: a patter. */
    shake() {
      for (let k = 0; k < 14; k++) burst({ at: k * 0.025 + Math.random() * 0.02, length: 0.01, type: 'highpass', frequency: jitter(5200, 0.3), gain: 0.06 });
    },
    /** A pan set down on the wire rack, or on the counter. */
    clank() {
      tone({ from: jitter(620, 0.1), to: 400, length: 0.16, gain: 0.1, type: 'triangle' });
      burst({ length: 0.04, frequency: 2400, Q: 2, gain: 0.12 });
    },
    /** Buttercream off the spatula, piped out of the bag. */
    squish() {
      burst({ length: 0.18, type: 'lowpass', frequency: 500, gain: 0.18, sweep: 220 });
    },
    ui() {
      burst({ length: 0.02, type: 'bandpass', frequency: 2200, Q: 3, gain: 0.06 });
    },
  };

  return {
    start,
    play: (name, ...args) => {
      if (ctx && !muted) play[name]?.(...args);
    },

    /**
     * Once a frame: the steady sounds follow the kitchen, each 0 to 1:
     * `burner` the oven's element, `stir` the spatula folding, `mixer` the
     * hand mixer's motor, `pour` something running into the bowl.
     */
    update(dt, next) {
      if (!ctx) return;
      level = next;
      const t = ctx.currentTime;
      hiss.gain.gain.setTargetAtTime(next.burner * 0.16, t, 0.3);
      whir.gain.gain.setTargetAtTime((next.mixer ?? 0) * 0.07, t, 0.08);
      whir.osc.frequency.setTargetAtTime(150 + (next.mixer ?? 0) * 40 + Math.random() * 6, t, 0.05);
      sift.gain.gain.setTargetAtTime((next.pour ?? 0) * 0.12, t, 0.06);
      if (next.stir > 0.01 && Math.random() < next.stir * dt * 20) burst({ length: 0.08, frequency: 2200, Q: 2, gain: 0.05 * Math.min(1, next.stir) });
    },

    get muted() { return muted; },
    set muted(on) {
      muted = Boolean(on);
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
    },
    get level() { return level; },
  };
}
