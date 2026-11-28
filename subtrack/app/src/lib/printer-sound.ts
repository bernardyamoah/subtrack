// The receipt printer's sound, the same as the website's (`printerSound` in site/public/app.js): made in Web Audio,
// no file. Each push is a soft "shff" of paper (pink noise, nothing above 1.5 kHz) over a faint sine hum, silence in
// the stops, a muffled tick at the tear. Soft on purpose: no buzz, no hiss, slow fades, peaks near -32 dBFS. Off until
// the person turns it on with the speaker on the printer; the choice is remembered (`subtrack.sound`, as on the site).
// The first pushes swell in, and a stop fades out over 40 ms instead of cutting (a hard cut clicks).
// Web only for now: native has no audio module in this build, so there the print is silent and the speaker is hidden.

type Sound = {
  play: (pushes: number[], move: number, step: number) => void;
  stop: () => void;
  set: (on: boolean) => void;
  readonly on: boolean;
  /** False where there is no audio: the speaker is not shown. */
  supported: boolean;
};

const KEY = 'subtrack.sound';

const silent: Sound = { play: () => {}, stop: () => {}, set: () => {}, on: false, supported: false };

function webSound(): Sound {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return silent;
  let on = false;
  try {
    on = localStorage.getItem(KEY) === 'on';
  } catch {
    // storage blocked: stays off
  }
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let bus: GainNode | null = null;
  let live: AudioScheduledSourceNode[] = [];

  // Browsers allow sound only after a tap or key on the page: the context is made then, and only if sound is on.
  const unlock = () => {
    if (!on) return;
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.07;
      master.connect(ctx.destination);
      // Pink noise (Paul Kellet's filter): falls off toward the highs, so it reads as paper, not hiss
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < d.length; i++) {
        const x = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + x * 0.0555179;
        b1 = 0.99332 * b1 + x * 0.0750759;
        b2 = 0.969 * b2 + x * 0.153852;
        b3 = 0.8665 * b3 + x * 0.3104856;
        b4 = 0.55 * b4 + x * 0.5329522;
        b5 = -0.7616 * b5 - x * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
        b6 = x * 0.115926;
      }
    }
    if (ctx.state !== 'running') void ctx.resume?.();
  };
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { capture: true });

  // atk / rel: seconds to fade in and out. Slow fades are most of what makes it soft.
  const envelope = (g: GainNode, at: number, dur: number, level: number, atk: number, rel: number) => {
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + atk);
    g.gain.setValueAtTime(level, at + dur - rel);
    g.gain.linearRampToValueAtTime(0, at + dur);
  };
  const buzz = (c: AudioContext, out: GainNode, buf: AudioBuffer, at: number, dur: number, level: number, tune: number) => {
    const g = c.createGain();
    envelope(g, at, dur, level, 0.04, 0.06);
    g.connect(out);
    // Paper: pink noise between 220 Hz and 1.5 kHz
    const rasp = c.createBufferSource();
    rasp.buffer = buf;
    const high = c.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 220;
    const low = c.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1500 * tune;
    low.Q.value = 0.5;
    rasp.connect(high).connect(low).connect(g);
    // Motor: a faint sine, felt more than heard
    const motor = c.createOscillator();
    motor.type = 'sine';
    motor.frequency.value = 150 * tune;
    const hum = c.createGain();
    hum.gain.value = 0.08;
    motor.connect(hum).connect(g);
    rasp.start(at, Math.random() * 0.5);
    rasp.stop(at + dur + 0.02);
    motor.start(at);
    motor.stop(at + dur + 0.02);
    live.push(rasp, motor);
  };
  const tick = (c: AudioContext, out: GainNode, buf: AudioBuffer, at: number) => {
    const g = c.createGain();
    envelope(g, at, 0.05, 0.4, 0.006, 0.043);
    g.connect(out);
    const snap = c.createBufferSource();
    snap.buffer = buf;
    const low = c.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1800;
    low.Q.value = 0.5;
    snap.connect(low).connect(g);
    snap.start(at, Math.random() * 0.5);
    snap.stop(at + 0.07);
    live.push(snap);
  };
  const stop = () => {
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.04);
    for (const n of live) {
      try {
        n.stop(now + 0.05);
      } catch {
        // already stopped
      }
    }
    live = [];
    bus = null;
  };
  // pushes: shares of the feed; move: ms of each push; step: ms from one push to the next
  const play = (pushes: number[], move: number, step: number) => {
    stop();
    if (!on || !ctx || !master || !noise || ctx.state !== 'running' || document.hidden) return;
    const c = ctx;
    const out = c.createGain();
    out.connect(master);
    bus = out;
    const buf = noise;
    const t0 = c.currentTime + 0.01;
    const big = Math.max(...pushes);
    pushes.forEach((p, i) => {
      const swell = Math.min(1, 0.45 + i * 0.15);
      buzz(c, out, buf, t0 + (i * step) / 1000, move / 1000, swell * (0.7 + (0.15 * p) / big), 1 + (Math.random() - 0.5) * 0.06);
    });
    tick(c, out, buf, t0 + ((pushes.length - 1) * step + move) / 1000 + 0.04);
  };
  // Called from the speaker's press, so the context can start right away.
  const set = (next: boolean) => {
    on = next;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // not remembered
    }
    if (on) unlock();
    else stop();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  return {
    play,
    stop,
    set,
    get on() {
      return on;
    },
    supported: true,
  };
}

export const printerSound: Sound = process.env.EXPO_OS === 'web' && typeof window !== 'undefined' ? webSound() : silent;
