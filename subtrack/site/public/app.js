// subtrack site: download info, scroll reveals, the hero demo, the tile demos and the receipt switch.
// The HTML already shows every end state, so the page works without this file.

const root = document.documentElement;
const motion = root.classList.contains('motion');
const reveal = root.classList.contains('reveal');
if (reveal) root.classList.add('motion-ready');

// Reads /downloads/latest.json and fills in the download size and link.
(async () => {
  try {
    const res = await fetch('/downloads/latest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const info = await res.json();
    const mb = Math.round(info.size / 1024 / 1024);
    // Size matters on mobile data; version numbers and file types don't mean much to most people.
    // No usable size in latest.json: keep the static lines rather than print "NaN MB".
    const sized = Number.isFinite(mb) && mb > 0;
    const line = sized ? `Free · ${mb}\u00A0MB · Android phones` : 'Free · Android phones';
    for (const id of ['download-btn', 'download-btn-2', 'download-btn-3']) {
      const a = document.getElementById(id);
      if (a && info.url) {
        a.href = info.url;
        a.setAttribute('download', info.file || '');
      }
    }
    for (const id of ['version-line', 'version-line-2']) {
      const el = document.getElementById(id);
      if (el) el.textContent = line;
    }
    const dockLine = document.getElementById('version-line-3');
    if (dockLine && sized) dockLine.textContent = `Free · ${mb}\u00A0MB`;
  } catch (_) {
    // Keep the static fallback.
  }
})();

// Runs fn once when el is `threshold` in view.
function once(el, threshold, fn, rootMargin = '0px') {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { io.disconnect(); fn(); }
    }
  }, { threshold, rootMargin });
  io.observe(el);
}

// Headings marked data-split: each word becomes a span with its own delay. The gaps shrink along the line
// (the hero's 90, 80, 70… ms; section headings' 70, 60, 50…), so it reads as one wave, not a metronome.
// A heading inside a staggered group (--i) waits for its slot. Screen readers get the whole heading once.
if (motion) {
  for (const el of document.querySelectorAll('[data-split]')) {
    try {
      const words = el.textContent.trim().split(/ +/);
      const hero = el.tagName === 'H1';
      let d = (parseFloat(el.style.getPropertyValue('--i')) || 0) * 60; // inline --i only: no style recalc mid-write
      el.setAttribute('aria-label', words.join(' '));
      el.textContent = '';
      words.forEach((word, i) => {
        if (i) el.append(' ');
        const w = document.createElement('span');
        w.className = 'w';
        w.setAttribute('aria-hidden', 'true');
        w.style.setProperty('--d', `${d}ms`);
        w.textContent = word;
        el.append(w);
        d += Math.max(hero ? 40 : 35, (hero ? 90 : 70) - 10 * i);
      });
    } finally {
      el.classList.add('is-split');
    }
  }
  // Browser page translation (Chrome marks <html> translated-ltr / translated-rtl) would translate each word span on
  // its own and scramble the sentence, so the headings go back to plain text first. By then they have long landed.
  const unsplit = () => {
    if (!/\btranslated-/.test(root.className)) return;
    for (const el of document.querySelectorAll('[data-split].is-split')) {
      const label = el.getAttribute('aria-label');
      if (label) { el.textContent = label; el.removeAttribute('aria-label'); }
    }
  };
  new MutationObserver(unsplit).observe(root, { attributes: true, attributeFilter: ['class'] });
}

// After a Download tap, the three install steps appear under that button, once. The download itself is the link's own.
(() => {
  const tpl = document.getElementById('install-steps');
  if (!tpl) return;
  for (const a of document.querySelectorAll('[data-download]')) {
    a.addEventListener('click', () => {
      const slot = a.closest('[data-install-host]')?.querySelector('.install');
      if (!slot || slot.childElementCount) return;
      slot.append(tpl.content.cloneNode(true));
      // In the floating dock the steps would cover the page, so they fold away once the reader scrolls on.
      if (!a.closest('.dock')) return;
      const from = scrollY;
      const fold = () => {
        if (Math.abs(scrollY - from) < 160) return;
        removeEventListener('scroll', fold);
        slot.replaceChildren();
      };
      addEventListener('scroll', fold, { passive: true });
    });
  }
})();

// Phones: the dock shows once the hero's Download has scrolled up out of view, and hides while the footer's is on screen.
(() => {
  const dock = document.getElementById('dock');
  const hero = document.getElementById('download-btn');
  const foot = document.getElementById('download-btn-2');
  if (!dock || !hero || !foot || !('IntersectionObserver' in window)) return;
  let heroGone = false, footIn = false;
  const set = () => dock.classList.toggle('is-on', heroGone && !footIn);
  new IntersectionObserver(([e]) => { heroGone = !e.isIntersecting && e.boundingClientRect.top < 0; set(); }).observe(hero);
  new IntersectionObserver(([e]) => { footIn = e.isIntersecting; set(); }).observe(foot);
})();

// The phone rail: its edges fade only on the side with more to scroll, since the scrollbar is hidden.
(() => {
  const rail = document.querySelector('.phones');
  if (!rail) return;
  let frame = 0;
  const update = () => {
    frame = 0;
    const max = rail.scrollWidth - rail.clientWidth;
    rail.classList.toggle('is-scrolled', rail.scrollLeft > 4);
    rail.classList.toggle('is-end', rail.scrollLeft >= max - 4);
  };
  rail.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', update);
  update();
})();

if (reveal) {
  // Sections rise and fade in once (reduced motion: a fade only).
  // Items in the phone rail can sit off to the side, so they follow their row instead of themselves.
  for (const el of document.querySelectorAll('[data-reveal]')) {
    const target = el.closest('.phones') || el;
    once(target, 0.12, () => el.classList.add('is-in'), '0px 0px -8% 0px');
  }
}
if (motion) {
  // Tile demos play one beat when 30% of the tile is in view.
  for (const el of document.querySelectorAll('[data-demo]')) {
    once(el, 0.3, () => el.classList.add('is-play'));
  }
}

// Receipt: the printer feeds the paper up out of its mouth in eight steps, then a tear (BRIEF.md › P), and the
// Printer sound, made in Web Audio (no file): each push is a soft "shff" of paper (pink noise, nothing above 1.5 kHz)
// over a faint sine hum, silence in the stops, a muffled tick at the tear. Soft on purpose: no buzz, no hiss, slow
// fades, peaks near -32 dBFS. Off until the visitor turns it on with the speaker button on the printer, so the page
// never makes a noise they didn't ask for; the choice is remembered on this browser. The first pushes swell in rather
// than start at full level, and a stop fades out over 40 ms instead of cutting (a hard cut clicks).
const printerSound = (() => {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const KEY = 'subtrack.sound';
  let on = false;
  try { on = localStorage.getItem(KEY) === 'on'; } catch (_) { /* storage blocked: stays off */ }
  let ctx = null, master = null, noise = null, bus = null, live = [];
  // Browsers allow sound only after a tap or key on the page: the context is made then, and only if sound is on.
  const unlock = () => {
    if (!Ctx || !on) return;
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = 0.07;
      master.connect(ctx.destination);
      // Pink noise (Paul Kellet's filter): falls off toward the highs, so it reads as paper, not hiss
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    if (ctx.state !== 'running') ctx.resume?.();
  };
  addEventListener('pointerdown', unlock, { passive: true, capture: true });
  addEventListener('keydown', unlock, { capture: true });
  // atk / rel: seconds to fade in and out. Slow fades are most of what makes it soft.
  const envelope = (g, at, dur, level, atk, rel) => {
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + atk);
    g.gain.setValueAtTime(level, at + dur - rel);
    g.gain.linearRampToValueAtTime(0, at + dur);
  };
  const buzz = (at, dur, level, tune) => {
    const g = ctx.createGain();
    envelope(g, at, dur, level, 0.04, 0.06);
    g.connect(bus);
    // Paper: pink noise between 220 Hz and 1.5 kHz
    const rasp = ctx.createBufferSource();
    rasp.buffer = noise;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass'; high.frequency.value = 220;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 1500 * tune; low.Q.value = 0.5;
    rasp.connect(high).connect(low).connect(g);
    // Motor: a faint sine, felt more than heard
    const motor = ctx.createOscillator();
    motor.type = 'sine'; motor.frequency.value = 150 * tune;
    const hum = ctx.createGain();
    hum.gain.value = 0.08;
    motor.connect(hum).connect(g);
    rasp.start(at, Math.random() * 0.5); rasp.stop(at + dur + 0.02);
    motor.start(at); motor.stop(at + dur + 0.02);
    live.push(rasp, motor);
  };
  const tick = (at) => {
    const g = ctx.createGain();
    envelope(g, at, 0.05, 0.4, 0.006, 0.043);
    g.connect(bus);
    const snap = ctx.createBufferSource();
    snap.buffer = noise;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 1800; low.Q.value = 0.5;
    snap.connect(low).connect(g);
    snap.start(at, Math.random() * 0.5); snap.stop(at + 0.07);
    live.push(snap);
  };
  const stop = () => {
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.04);
    for (const n of live) { try { n.stop(now + 0.05); } catch (_) { /* already stopped */ } }
    live = [];
    bus = null;
  };
  // pushes: shares of the feed; move: ms of each push; step: ms from one push to the next
  const play = (pushes, move, step) => {
    stop();
    if (!on || !ctx || ctx.state !== 'running' || document.hidden) return;
    bus = ctx.createGain();
    bus.connect(master);
    const t0 = ctx.currentTime + 0.01;
    const big = Math.max(...pushes);
    pushes.forEach((p, i) => {
      const swell = Math.min(1, 0.45 + i * 0.15);
      buzz(t0 + (i * step) / 1000, move / 1000, swell * (0.7 + (0.15 * p) / big), 1 + (Math.random() - 0.5) * 0.06);
    });
    tick(t0 + ((pushes.length - 1) * step + move) / 1000 + 0.04);
  };
  // Called from the speaker button's click, so the context can start right away.
  const set = (next) => {
    on = next;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) { /* not remembered */ }
    if (on) unlock();
    else stop();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { play, stop, set, get on() { return on; }, supported: !!Ctx };
})();

// Receipt printer. The machine sits on top and its screen says what it's doing ("Adding up your month…", "Printing your
// receipt…", "Ready to share"); the receipt then feeds down out of the slot in ten uneven pushes (the rollers grab, run,
// then ease into the tear) with a short stop after each, like a thermal printer. Without motion the switch is a plain
// crossfade and the printed receipt just shows.
(() => {
  const box = document.querySelector('[data-receipt]');
  const seg = document.querySelector('.seg');
  if (!box || !seg) return;
  const paper = box.querySelector('.faces');
  const replay = box.querySelector('.printer-replay');
  const label = box.querySelector('.ps-label');
  const faces = { till: document.getElementById('face-till'), statement: document.getElementById('face-statement') };
  const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const LABELS = { processing: 'Adding up your month…', printing: 'Printing your receipt…', done: 'Ready to share' };
  // Each push's share of the receipt, in %. Linear pushes of 130 ms with 50 ms stops: 1.75 s in all.
  const PUSH = [8, 10, 12, 13, 14, 13, 11, 9, 6, 4];
  const MOVE = 130, STEP = 180, FEED = PUSH.length * STEP - (STEP - MOVE), THINK = 500;
  let feed = null; // the running feed
  let think = 0; // the "Adding up" pause before the first push
  let swapping = false; // the old paper is fading out
  let started = false; // the first print has begun

  const setStage = (s) => { box.dataset.stage = s; label.textContent = LABELS[s]; };
  const active = () => faces[seg.dataset.face];
  const frames = (h) => {
    const f = [{ offset: 0, transform: `translateY(${-h}px)` }];
    let done = 0;
    PUSH.forEach((p, i) => {
      done += p;
      const y = `translateY(${-h + (done * h) / 100}px)`;
      f.push({ offset: (i * STEP + MOVE) / FEED, transform: y });
      if (i < PUSH.length - 1) f.push({ offset: ((i + 1) * STEP) / FEED, transform: y });
    });
    return f;
  };
  // Waiting inside the printer, wholly above the slot. Set on the paper itself, so no children recalculate.
  const arm = () => {
    paper.style.setProperty('--h', `${active().offsetHeight}px`);
    paper.dataset.print = 'armed';
    setStage('processing');
  };
  // fill: 'backwards' holds the hidden pose until the feed starts; the end state is the plain CSS rest.
  const print = (wait) => {
    started = true;
    clearTimeout(think);
    feed?.cancel();
    printerSound.stop();
    setStage('processing');
    think = setTimeout(() => {
      const h = active().offsetHeight;
      setStage('printing');
      feed = paper.animate(frames(h), { duration: FEED, fill: 'backwards' });
      delete paper.dataset.print;
      printerSound.play(PUSH, MOVE, STEP);
      const mine = feed;
      feed.finished.then(() => { if (feed === mine) { feed = null; setStage('done'); } }, () => {});
    }, wait);
  };
  // Interrupt: straight to the printed receipt.
  const finish = () => {
    if (!started) return;
    printerSound.stop();
    if (feed) { feed.finish(); return; }
    if (box.dataset.stage !== 'done') {
      clearTimeout(think);
      delete paper.dataset.print;
      setStage('done');
    }
  };

  const show = (face) => {
    seg.dataset.face = face;
    for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.face === face));
    for (const [k, el] of Object.entries(faces)) {
      el.classList.toggle('is-active', k === face);
      el.toggleAttribute('inert', k !== face);
    }
  };
  // Replay or a style switch: the old receipt fades out (120 ms), then the new one prints after a short "Adding up".
  const reprint = (face) => {
    swapping = true;
    const fade = paper.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE, fill: 'forwards' });
    fade.finished.then(() => {
      paper.classList.add('is-swap');
      show(face);
      arm();
      paper.getBoundingClientRect();
      fade.cancel();
      paper.classList.remove('is-swap');
      swapping = false;
      print(250);
    }, () => { swapping = false; });
  };

  seg.dataset.face = 'till';
  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-face]');
    if (!btn || btn.getAttribute('aria-pressed') === 'true' || swapping) return;
    const face = btn.dataset.face;
    if (!motion || !started) {
      show(face);
      if (motion) arm();
    } else if (box.dataset.stage !== 'done') {
      // Mid-print: jump to the end, on the new face.
      finish();
      show(face);
    } else reprint(face);
  });

  if (!motion) return;
  // With motion: Print again shows, and the receipt waits in the printer until the stage is 35% in view.
  replay.hidden = false;
  // The speaker: off by default. Turning it on with the receipt already out prints it again, so the visitor hears
  // what they just turned on; mid-print, the sound starts with the next print.
  const sound = box.querySelector('.printer-sound');
  if (sound && printerSound.supported) {
    const paint = () => {
      sound.setAttribute('aria-pressed', String(printerSound.on));
      sound.title = printerSound.on ? 'Sound on' : 'Sound off';
    };
    paint();
    sound.hidden = false;
    sound.addEventListener('click', (e) => {
      e.stopPropagation();
      printerSound.set(!printerSound.on);
      paint();
      if (printerSound.on && started && box.dataset.stage === 'done' && !swapping) reprint(seg.dataset.face);
    });
  }
  arm();
  once(box, 0.35, () => print(THINK));
  replay.addEventListener('click', (e) => {
    e.stopPropagation();
    if (swapping) return;
    if (box.dataset.stage !== 'done') finish();
    else reprint(seg.dataset.face);
  });
  box.addEventListener('click', finish);
  // Scrolled away mid-print (under 10% visible): finish rather than leave it half out.
  new IntersectionObserver((entries) => {
    for (const e of entries) if (e.intersectionRatio < 0.1) finish();
  }, { threshold: 0.1 }).observe(box);
})();

// Hero demo: an Ecobank text arrives, its amount and shop are marked, a GH₵ 140 chip lifts off to the list,
// the Netflix row opens and the totals roll. Plays once after a 400 ms settle, then holds the result.
// Click or tap replays it; a click mid-run jumps to the end. Built on transitions, so a retarget never restarts.
(() => {
  const stage = document.getElementById('hero-demo');
  if (!stage) return;
  if (!motion) {
    // Reduced motion or no observer: the drawn end state is the picture, nothing to replay.
    stage.classList.remove('s-from');
    stage.setAttribute('role', 'img');
    stage.removeAttribute('tabindex');
    stage.setAttribute('aria-label', 'An Ecobank text for GHS 140 at Netflix, and subtrack showing Netflix in Coming up and GH₵ 1,859 this month');
    stage.style.cursor = 'default';
    return;
  }

  // Rolling digits: each changed digit is a 0-9 strip moved by transform.
  const rolls = [...stage.querySelectorAll('.roll')].map((el) => {
    const from = el.dataset.from, to = el.dataset.to;
    el.textContent = '';
    const cols = [];
    [...to].forEach((ch, i) => {
      if (!/\d/.test(ch)) { el.append(ch); return; }
      const d = document.createElement('span');
      d.className = 'roll-d';
      const s = document.createElement('span');
      s.className = 'roll-s';
      for (let n = 0; n < 10; n++) { const c = document.createElement('span'); c.textContent = n; s.append(c); }
      d.append(s);
      el.append(d);
      cols.push({ s, a: +from[i], b: +ch });
    });
    return cols;
  }).flat();
  const setRoll = (end) => { for (const c of rolls) c.s.style.transform = `translateY(${-(end ? c.b : c.a)}em)`; };

  const chip = stage.querySelector('.fly-chip');
  const fromEl = stage.querySelector('[data-mark="amount"]');
  const toEl = stage.querySelector('[data-target="amount"]');
  const states = ['s-from', 's-text', 's-marks', 's-fly', 's-open'];
  let timers = [];
  let running = false;

  const phase = (cls) => { stage.classList.remove(...states); if (cls) stage.classList.add(cls); };
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  // Positions in the stage's own (unscaled) box, from the transformed rects on screen.
  const pos = (el) => {
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
  };

  function hideChip(instant) {
    chip.style.transition = instant ? 'none' : 'opacity 150ms cubic-bezier(0.23, 1, 0.32, 1)';
    chip.style.opacity = '0';
  }

  function toStart() {
    clear();
    stage.classList.add('is-reset');
    phase('s-from');
    setRoll(false);
    hideChip(true);
    void stage.offsetWidth;
    stage.classList.remove('is-reset');
  }

  function toEnd() {
    clear();
    phase(null);
    setRoll(true);
    hideChip(false);
    running = false;
  }

  // lead: extra wait before the first beat. On load the demo holds until the headline is nearly in (see data-split).
  function play(lead = 0) {
    running = true;
    toStart();
    later(lead + 400, () => phase('s-text'));                 // 1. the text enters, 240 ms
    later(lead + 640, () => phase('s-marks'));                // 2. the marks fill, 200 ms (+80 ms for the shop)
    later(lead + 960, () => {                                 // 3. the chip lifts off and moves to the list, 300 ms
      phase('s-fly');
      const a = pos(fromEl), b = pos(toEl);
      const cw = chip.offsetWidth, ch = chip.offsetHeight;
      const ax = a.x + a.w / 2 - cw / 2, ay = a.y + a.h / 2 - ch / 2;
      const bx = b.x + b.w - cw, by = b.y + b.h / 2 - ch / 2;
      chip.style.transition = 'none';
      chip.style.transform = `translate(${ax}px, ${ay}px)`;
      chip.style.opacity = '1';
      void chip.offsetWidth;
      chip.style.transition = 'transform 300ms cubic-bezier(0.77, 0, 0.175, 1)';
      chip.style.transform = `translate(${bx}px, ${by}px)`;
    });
    later(lead + 1260, () => { phase('s-open'); hideChip(false); });  // 4. the Netflix row opens, 240 ms
    later(lead + 1500, () => { phase(null); setRoll(true); });       // 5. the totals roll, 300 ms
    later(lead + 1800, () => { running = false; });
  }

  setRoll(false);
  // Play when the hero is on screen (it nearly always is on load).
  once(stage, 0.2, () => play(document.querySelector('h1.is-split') ? 400 : 0));

  const replay = () => { if (running) toEnd(); else play(); };
  stage.addEventListener('click', replay);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); }
  });
})();
