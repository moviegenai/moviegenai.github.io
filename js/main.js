// THE SILENCE — a horror film that plays in your browser
// She can only hear you in the quiet.
import { HorrorAudio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

const root = document.documentElement;
const body = document.body;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const audio = new HorrorAudio();

const state = {
  entered: false, visitor: '', film: 0, filmTarget: 0, phase: 'gate', heroStart: 0,
  tx: innerWidth / 2, ty: innerHeight / 2, fx: innerWidth / 2, fy: innerHeight / 2, fr: 220,
  lastTouch: 0, blackout: false, scareCount: 0, paused: false, narrator: false, darkTarget: 0.45,
  humming: false, quiet: false, ghostCursor: false,
};
const name = () => state.visitor || 'stranger';

/* =========================================================
   IMAGES — the user's photographs + Creative Commons / public domain
   (see CREDITS.md for every author and licence)
   ========================================================= */
const IMG = k => `assets/img/${CC.has(k) ? 'cc/' : ''}${k}.jpg`;
const CC = new Set(['hall-blue', 'hall-asylum', 'hall-rot', 'hall-door', 'hall-white', 'hall-long', 'stairs-rot',
  'veil', 'glass', 'hair', 'rot-face', 'doll', 'camera', 'seance', 'postmortem', 'ecto',
  'spirit-1', 'spirit-2', 'spirit-3']);

// where the far end of each corridor is, as a fraction of the photograph
const HALLS = {
  'hall-blue': { vp: [0.83, 0.55], h: 0.20 },
  'hall-asylum': { vp: [0.52, 0.50], h: 0.16 },
  'hall-rot': { vp: [0.64, 0.56], h: 0.22 },
  'hall-door': { vp: [0.53, 0.52], h: 0.30 },
  'hall-white': { vp: [0.52, 0.58], h: 0.30 },
  'hall-long': { vp: [0.53, 0.53], h: 0.20 },
};

/* =========================================================
   THE SCRIPT — read from the chapters in the page
   ========================================================= */
const CHAPTERS = $$('main .chapter').map(sec => ({
  num: $('.ch-num', sec).textContent,
  title: $('.ch-title', sec).textContent,
  label: sec.dataset.label,
  bg: sec.dataset.bg,
  hall: sec.dataset.hall,
  beats: $$('.line', sec).map(el => ({ el, fx: el.dataset.fx, insert: !el.matches('p'), big: el.classList.contains('big') })),
}));
const N = CHAPTERS.length;

/* =========================================================
   GATE — press and hold, your heartbeat opens the door
   ========================================================= */
const gate = $('#gate');
const enterBtn = $('#enter');
const ring = $('#enter .ring-progress');
const CIRC = 2 * Math.PI * 54;
const HOLD_MS = 1700;
let holding = false, holdStart = 0;

function startHold(e) {
  if (state.entered || holding) return;
  if (e.type === 'keydown') { if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return; }
  e.preventDefault();
  holding = true; holdStart = performance.now();
  audio.init();
  gate.classList.add('holding');
  tickHold();
}
function tickHold() {
  if (!holding) return;
  const t = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
  ring.style.strokeDashoffset = CIRC * (1 - t);
  gate.style.setProperty('--shake', (t * 3).toFixed(2));
  audio.bpm = 60 + t * 120;
  if (t >= 1) { holding = false; enter(); return; }
  requestAnimationFrame(tickHold);
}
function endHold() {
  if (!holding) return;
  holding = false;
  ring.style.strokeDashoffset = CIRC;
  gate.classList.remove('holding');
  gate.style.setProperty('--shake', 0);
  audio.bpm = 52;
}
enterBtn.addEventListener('pointerdown', startHold);
enterBtn.addEventListener('keydown', startHold);
enterBtn.addEventListener('keyup', endHold);
addEventListener('pointerup', endHold);
addEventListener('pointercancel', endHold);
enterBtn.addEventListener('contextmenu', e => e.preventDefault());
$('#visitor').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enterBtn.focus(); } });

function enter() {
  state.entered = true;
  state.visitor = $('#visitor').value.trim().replace(/[<>&"]/g, '').slice(0, 24);
  $$('[data-name]').forEach(el => { el.textContent = el.closest('.billing') ? name().toUpperCase() : name(); });
  audio.bpm = 58;
  audio.creak();
  audio.startAmbience();
  gate.classList.remove('holding');
  gate.classList.add('opening');
  body.classList.remove('locked');
  preload();
  setTimeout(() => gate.remove(), 2600);
  run(-1);
}
function preload() {
  [...CC, 'rain-path', 'mansion', 'church-night', 'brick-house', 'spire', 'factory-chair', 'cloister', 'chapel', 'door-light']
    .forEach(k => { const i = new Image(); i.src = IMG(k); });
}

/* =========================================================
   THE CORRIDOR — real photographs, and her, at the far end.
   She only moves in the dark, and only when it is quiet.
   ========================================================= */
const hallEl = $('#hall');
const hallWrap = $('.h-wrap', hallEl);
const hallImg = $('.h-img', hallEl);
const ghostImg = $('.h-ghost', hallEl);
const hall = { key: null, d: 0, show: false, vis: 0, scale: 1 };

function setHall(key, { ghost = hall.show, d } = {}) {
  if (key && key !== hall.key) { hall.key = key; hallImg.src = IMG(key); }
  hall.show = ghost;
  if (d !== undefined) hall.d = d;
  hallEl.classList.add('on');
}
// a cut to black; when the light comes back she is closer
async function hallStep(amount = 0.06, ms = 380) {
  if (!hall.show) return;
  hallEl.classList.add('cut');
  audio.buzz(ms);
  await wait(ms);
  hall.d = clamp(hall.d + amount, 0, 1);
  hallEl.classList.remove('cut');
  if (amount > 0.05) audio.boom(undefined, 0.25 + amount);
}
function placeHall(now) {
  if (!hall.key) return;
  const iw = hallImg.naturalWidth || 1600, ih = hallImg.naturalHeight || 1000;
  const W = innerWidth, H = innerHeight;
  const sc = Math.max(W / iw, H / ih);
  const ox = (W - iw * sc) / 2, oy = (H - ih * sc) / 2;
  const cfg = HALLS[hall.key] || { vp: [0.5, 0.5], h: 0.2 };
  const vx = ox + cfg.vp[0] * iw * sc, vy = oy + cfg.vp[1] * ih * sc;
  // the camera creeps down the corridor and sways with your hand
  const mx = state.fx / W - 0.5, my = state.fy / H - 0.5;
  const push = 1.05 + state.film * 0.12 + hall.d * 0.18 + Math.sin(now * 0.0004) * 0.006;
  hallWrap.style.transformOrigin = `${vx}px ${vy}px`;
  hallWrap.style.transform = `translate(${(-mx * 26).toFixed(1)}px, ${(-my * 16).toFixed(1)}px) scale(${push.toFixed(4)})`;
  // her
  const d = hall.d, e = Math.pow(d, 1.7);
  const h = H * lerp(cfg.h, 1.5, e);
  const x = lerp(vx, W * 0.5, Math.pow(d, 1.2));
  const foot = lerp(vy + h * 0.42, H * 1.35, e);
  const gw = h * (ghostImg.naturalWidth || 3) / (ghostImg.naturalHeight || 4);
  ghostImg.style.height = h.toFixed(1) + 'px';
  ghostImg.style.transform = `translate(${(x - gw / 2).toFixed(1)}px, ${(foot - h).toFixed(1)}px) rotate(${(Math.sin(now * 0.0021) * 0.6).toFixed(2)}deg)`;
  ghostImg.style.setProperty('--gb', (lerp(1.6, 0, d)).toFixed(2) + 'px');
  const target = hall.show && !stillEl.classList.contains('show') ? lerp(0.5, 0.92, d) * (0.92 + Math.random() * 0.08) : 0;
  hall.vis += (target - hall.vis) * 0.2;
  ghostImg.style.opacity = hall.vis.toFixed(3);
}

/* =========================================================
   THE DIRECTOR — a cancellable, pausable timeline
   ========================================================= */
const CANCEL = Symbol('cancel');
let token = 0, skipFlag = false;

async function hold(ms, untilPromise) {
  const tok = token;
  let t = 0, done = false;
  untilPromise?.then(() => { done = true; });
  while (t < ms || (untilPromise && !done && t < ms + 15000)) {
    await wait(100);
    if (tok !== token) throw CANCEL;
    if (skipFlag) { skipFlag = false; return; }
    if (!state.paused) t += 100;
    if (untilPromise && done && t >= ms) return;
  }
}
// a wait that the skip button cannot shorten — for the moments she decides
async function sure(ms) {
  const tok = token; let t = 0;
  while (t < ms) { await wait(100); if (tok !== token) throw CANCEL; if (!state.paused) t += 100; }
  skipFlag = false;
}

const subEl = $('#sub');
const insertEl = $('#insert');
const cardEl = $('#card');
const choicesEl = $('#choices');
let insertHome = null;

function showSub(html, big = false) {
  subEl.innerHTML = html;
  subEl.classList.toggle('big', big);
  subEl.classList.add('show');
}
function hideSub() { subEl.classList.remove('show'); }

function showInsert(el) {
  clearInsert();
  insertHome = { el, parent: el.parentNode, next: el.nextSibling };
  insertEl.appendChild(el);
  el.classList.add('in');
  insertEl.classList.toggle('wide', el.classList.contains('photos'));
  requestAnimationFrame(() => insertEl.classList.add('show'));
}
function clearInsert() {
  insertEl.classList.remove('show', 'wide');
  if (insertHome) { insertHome.parent.insertBefore(insertHome.el, insertHome.next); insertHome = null; }
}

async function titleCard(ch) {
  $('.card-num', cardEl).textContent = ch.num;
  $('.card-title', cardEl).textContent = ch.title;
  $('#hud-ch').textContent = ch.label;
  cardEl.style.setProperty('--bg', ch.bg ? `url(${new URL(IMG(ch.bg), document.baseURI).href})` : 'none');
  cardEl.classList.add('show');
  audio.boom(undefined, 0.5);
  setTimeout(() => audio.whisper(), 900);
  await hold(3400);
  cardEl.classList.remove('show');
  setHall(ch.hall);
  pageFlicker(rand(500, 900));
  await hold(1400);
}

function plain(el) { return el.textContent.replace(/\s+/g, ' ').trim(); }

async function playBeat(b, ci, bi) {
  const nb = CHAPTERS[ci].beats.length;
  state.filmTarget = (ci + (bi + 1) / nb) / N;
  let ms;
  if (b.insert) {
    hideSub();
    showInsert(b.el);
    ms = { note: 5200, photos: 11000, yours: 4200 }[b.fx] || 4000;
  } else {
    showSub(b.el.innerHTML, b.big);
    ms = 1900 + plain(b.el).length * 52 + (b.big ? 900 : 0);
  }
  if (b.el.dataset.still) showStill(b.el.dataset.still);
  // the scare you were not told about: picked at random, on a quiet line
  if (ci === ambush.ci && bi === ambush.bi) deadAirAmbush();
  const fx = b.fx && FX[b.fx] ? FX[b.fx](b.el) : null;
  const spoken = !b.insert || b.fx === 'note' ? narrate(plain(b.el)) : null;
  await hold(ms, spoken);
  if (b.fx && AFTER[b.fx]) await AFTER[b.fx](b.el);
  if (fx instanceof Promise) await fx;
  if (!b.insert) { hideSub(); await hold(450); }
}

async function ident() {
  const num = $('.card-num', cardEl), ttl = $('.card-title', cardEl);
  $('.hero').style.opacity = '0';
  cardEl.classList.add('ident');
  cardEl.style.setProperty('--bg', 'none');
  num.textContent = ''; ttl.textContent = 'MOVIEGEN AI';
  await hold(2000);
  cardEl.classList.add('show');
  audio.boom(undefined, 0.45);
  await hold(3800);
  cardEl.classList.remove('show');
  await hold(1600);
  cardEl.classList.remove('ident'); cardEl.classList.add('rating');
  num.textContent = 'this film has been rated';
  ttl.innerHTML = '<span class="r">R</span><small>for sustained dread, long silences,<br>and genuine photographs of the dead</small>';
  cardEl.classList.add('show');
  await hold(4600);
  cardEl.classList.remove('show');
  await hold(1600);
  cardEl.classList.remove('rating');
  $('.hero').style.opacity = '';
}

async function coldOpen() {
  state.phase = 'open';
  await ident();
  state.heroStart = performance.now();
  const hc = $('.hero-content');
  const [kicker, ttl, drips, tag] = [$('.kicker', hc), $('.title', hc), $('#drips'), $('.tagline', hc)];
  audio.radio(0.35);
  await hold(2600);
  body.classList.add('cinema');
  kicker.classList.add('on');
  await hold(2400);
  // the static cuts out the moment the title lands
  audio.radio(0);
  ttl.classList.add('on'); drips.classList.add('on');
  audio.stinger();
  await hold(3600);
  tag.classList.add('on');
  whisper(state.visitor ? `Welcome home, ${state.visitor}.` : 'Welcome home.', 2800);
  await hold(4200);
  $('.hero').classList.add('gone');
  audio.creak();
  await hold(2400);
}

async function run(from) {
  const my = ++token;
  skipFlag = false;
  try {
    resetStage(from);
    if (from < 0) { await coldOpen(); from = 0; }
    state.phase = 'film';
    for (let ci = from; ci < N; ci++) {
      if (my !== token) return;
      clearInsert(); hideSub(); hideStill();
      state.filmTarget = ci / N;
      await titleCard(CHAPTERS[ci]);
      const beats = CHAPTERS[ci].beats;
      for (let bi = 0; bi < beats.length; bi++) await playBeat(beats[bi], ci, bi);
      await hold(1600);
    }
    clearInsert(); hideSub();
    await endCredits();
  } catch (e) {
    if (e !== CANCEL) console.error(e);
  }
}

function resetStage(from) {
  clearInsert(); hideSub(); hideStill(); body.classList.remove('pausetrap', 'cut', 'quiet', 'humming');
  choicesEl.classList.remove('show'); choicesEl.innerHTML = '';
  cardEl.classList.remove('show', 'ident', 'rating');
  $('.hero').style.opacity = '';
  $('#credits').classList.remove('show');
  $('#finale').classList.remove('show');
  $('#buffer').classList.remove('show');
  $('#radios').classList.remove('show');
  humBtn.classList.remove('ready');
  body.classList.remove('blackout', 'flicker');
  state.blackout = false; state.quiet = false;
  audio.deadAir(false); audio.hum(false); audio.hum2(false); audio.radio(0); audio.you(false);
  // she starts far away, and is only there from the moment she says thank you
  hall.d = from >= 3 ? 0.25 + from * 0.05 : 0;
  hall.show = from >= 1;
  state.ghostCursor = from >= 3;
  if (from >= 0) {
    $('.hero').classList.add('gone');
    body.classList.add('cinema');
    $$('.hero-content > *').forEach(e => e.classList.add('on'));
  }
  pickAmbush(from);
}

/* =========================================================
   CHOICES — the film waits for you (but not forever)
   ========================================================= */
function choose(options, timeoutMs = 12000) {
  return new Promise(resolve => {
    choicesEl.innerHTML = options.map((o, i) => `<button type="button" class="btn${i ? ' ghost' : ''}" data-i="${i}">${o}</button>`).join('')
      + `<div class="timer"><i style="animation-duration:${timeoutMs}ms"></i></div>`;
    choicesEl.classList.add('show');
    const tok = token;
    let settled = false;
    const finish = i => {
      if (settled) return; settled = true;
      choicesEl.classList.remove('show');
      resolve(i);
    };
    $$('button', choicesEl).forEach(b => b.addEventListener('click', () => finish(+b.dataset.i)));
    $('button', choicesEl).focus({ preventScroll: true });
    (async () => {
      let t = 0;
      while (!settled && t < timeoutMs) { await wait(100); if (tok !== token) { finish(-1); return; } if (!state.paused) t += 100; }
      finish(-1);
    })();
  });
}

/* =========================================================
   HUMMING — hold anywhere (or space) to make noise.
   ========================================================= */
const humBtn = $('#humbtn');
let humAllowed = false;
function setHumming(on) {
  on = on && humAllowed && !state.paused;
  if (on === state.humming) return;
  state.humming = on;
  body.classList.toggle('humming', on);
  audio.you(on);
}
humBtn.addEventListener('pointerdown', e => { e.preventDefault(); setHumming(true); });
addEventListener('pointerup', () => setHumming(false));
addEventListener('pointercancel', () => setHumming(false));
humBtn.addEventListener('contextmenu', e => e.preventDefault());

/* =========================================================
   STORY EFFECTS
   ========================================================= */
function typeText(el, speed = 46) {
  const text = el.dataset.full || (el.dataset.full = el.textContent);
  el.textContent = '';
  el.closest('.note')?.classList.remove('done');
  let i = 0;
  const step = () => {
    el.textContent = text.slice(0, ++i);
    if (i % 3 === 0) audio.scratch(0.05);
    if (i < text.length) setTimeout(step, speed + (/[.,]/.test(text[i - 1]) ? 260 : 0));
    else el.closest('.note')?.classList.add('done');
  };
  step();
}

const FX = {
  // ---------- I. The Radios ----------
  static() { audio.radio(0.85); },
  note(el) { typeText($('[data-type]', el)); },
  radios() {},
  async radiosAfter() {
    hideSub();
    const box = $('#radios');
    const rooms = ['kitchen', 'hallway', 'nursery', 'attic'];
    box.innerHTML = rooms.map(r => `<button type="button" data-r="${r}"><i></i>${r}</button>`).join('');
    box.classList.add('show');
    showSub('<span class="hint">switch the radios off</span>');
    let left = rooms.length;
    await new Promise(resolve => {
      const tok = token;
      const off = b => {
        if (b.classList.contains('off')) return;
        b.classList.add('off'); left--;
        audio.click();
        audio.radio(0.85 * left / rooms.length);
        if (left === 1) whisper('…', 900);
        if (!left) resolve();
      };
      $$('button', box).forEach(b => b.addEventListener('click', () => off(b)));
      (async () => {
        let t = 0;
        while (left && t < 15000) { await wait(100); if (tok !== token) return resolve(); if (!state.paused) t += 100; }
        // too slow: they switch themselves off, one after another
        for (const b of $$('button:not(.off)', box)) { off(b); await wait(450); }
        resolve();
      })();
    });
    box.classList.remove('show');
    hideSub();
    // the whole world goes out. even your heart.
    audio.deadAir(true);
    state.quiet = true; body.classList.add('quiet');
    await sure(2600);
    audio.deadAir(false);
  },
  quiet() { audio.radio(0); audio.silence(9); },
  thanks() {
    setTimeout(() => {
      speak('thank you', true);
      whisper('thank you', 2400);
      // and now, for the first time, she is in the corridor
      hall.show = true; hall.d = 0.02;
      hallStep(0.03, 300);
    }, 1800);
  },
  thanksAfter() { state.quiet = false; body.classList.remove('quiet'); },

  // ---------- II. The Photographs ----------
  photos() {
    $$('#photos .polaroid:not(.last)').forEach((p, i) => setTimeout(() => p.classList.add('dev'), 600 + i * 1100));
    setTimeout(() => $('#photos .polaroid.last')?.classList.add('dev'), 4400);
    setTimeout(() => showSub('<span class="hint">tap a photograph to turn it over</span>'), 3800);
  },
  rewrite(el) {
    // the subtitle changes while you are reading it
    setTimeout(() => {
      if (!subEl.classList.contains('show')) return;
      audio.scratch(0.4); audio.whisper();
      showSub(`<span class="rewrite">${esc(el.dataset.alt)}</span>`);
    }, 2300);
  },
  lastnight() { setTimeout(() => audio.stinger(), 1200); },

  // ---------- III. The Corridor ----------
  hush() { audio.radio(0); audio.silence(14); audio.bpm = 88; },
  corridor() { hall.show = true; hall.d = Math.max(hall.d, 0.08); audio.hum(false); },
  async corridorAfter() { await corridorSequence(); },
  door() { [0, 0.3].forEach(d => audio.knock(d, 0.6)); },
  wardrobe() {
    audio.hum(true); audio.humPan?.pan.setValueAtTime(0.9, audio.t);
    setTimeout(() => { audio.hum(false); }, 5200);
  },

  // ---------- IV. Forty Days ----------
  body() { audio.boom(undefined, 0.7); hallStep(0.04); },
  alive() { audio.stinger(); setTimeout(() => subliminal('hair'), 900); },
  agnes() { audio.hum(true); },
  why() { audio.whisper(); },
  async whyAfter() {
    hideSub();
    const c = await choose(['Run for the radios', 'Stay with Agnes'], 9000);
    if (c === 0) {
      audio.footsteps(5);
      showSub('Mira runs for the stairs. Halfway down, she realises the humming behind her <span class="red">has stopped</span>.');
      audio.hum(false);
      await hold(4200);
    } else {
      showSub('Mira takes her grandmother\'s hand. It is so cold. <span class="red">The humming falters.</span>');
      await hold(4200);
    }
    hideSub();
  },

  // ---------- V. The Silence ----------
  thin() {
    audio.hum(true);
    setTimeout(() => audio.humBus?.gain.setTargetAtTime(0.25, audio.t, 1.2), 900);
    setTimeout(() => audio.hum(false), 4200);
  },
  signal() { audio.hum(false); audio.radio(0); },
  async signalAfter() { await fakeBuffer(); },
  hear() { audio.heartVol = 1; audio.bpm = 110; },
  async heart() {
    // the subtitle never finishes. the film cuts out.
    await wait(2300);
    if (state.phase !== 'film') return;
    body.classList.add('cut'); hideSub();
    audio.deadAir(true);
    await wait(rand(2200, 3400));
    body.classList.remove('cut');
    audio.deadAir(false);
    hall.d = Math.max(hall.d, 0.55);
    jumpScare('rot-face');
    audio.heartVol = 0.55;
  },

  // ---------- VI. The Photographer ----------
  camera() { audio.stinger(); },
  newphoto() { audio.scratch(0.3); },
  yours() { audio.boom(undefined, 0.3); },
  flash() { audio.shutter(); },
  async flashAfter() {
    await sure(400);
    const f = $('#flash');
    f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop');
    hideSub();
    // in the afterglow of the flash: her, right there
    showStill('veil', { pos: '50% 35%', origin: '50% 35%', zoom: 1.6, kb: '6s', now: true });
    stillEl.classList.add('flashlit');
    await sure(1300);
    jumpScare('glass');
    await sure(900);
    stillEl.classList.remove('flashlit');
    hideStill();
  },

  // ---------- VII. The Narrator ----------
  narrator() {
    state.ghostCursor = true;
    speak(`I have been standing behind you the whole time, ${name()}.`, true);
    hallStep(0.1);
  },
  noise() {},
  async noiseAfter() {
    hideSub();
    humAllowed = true; humBtn.classList.add('ready');
    showSub('<span class="hint">make noise. hold the button. don\'t stop.</span>');
    let held = 0, t = 0;
    while (t < 9000) {
      await sure(100); t += 100;
      if (state.humming) held += 100;
      else if (t % 1500 === 0) hallStep(0.05, 220);
    }
    humAllowed = false; setHumming(false); humBtn.classList.remove('ready');
    showSub(held > 6000 ? 'Good. <span class="red">Keep going.</span> You can never stop now.' : 'You stopped. <span class="red">I heard that.</span>');
    await hold(3400);
    hideSub();
  },
  end() { audio.radio(0); },
  async endAfter() {
    audio.deadAir(true);
    await sure(2500);
    audio.deadAir(false);
  },
};
const AFTER = {
  radios: FX.radiosAfter, thanks: FX.thanksAfter, corridor: FX.corridorAfter, why: FX.whyAfter,
  signal: FX.signalAfter, flash: FX.flashAfter, noise: FX.noiseAfter, end: FX.endAfter,
};

/* ---------- the corridor: hum, or she walks ---------- */
async function corridorSequence() {
  hideSub();
  hideStill();
  hall.show = true;
  humAllowed = true;
  humBtn.classList.add('ready');
  showSub('She only moves in the silence. <span class="hint">Hold to hum. Don\'t stop.</span>');
  audio.bpm = 96;
  let t = 0, quietFor = 0, learned = false, caught = false;
  const LEN = 26000, LEARN = rand(11000, 15000);
  while (t < LEN) {
    await sure(100); t += 100;
    if (!learned && t > LEARN) {
      // the rule breaks: someone else is humming with you
      learned = true;
      audio.hum2(true);
      state.ghostCursor = true;
      showSub('Someone else is humming with you. <span class="red">She has learned the song.</span>');
    }
    if (state.humming && !learned) { quietFor = 0; continue; }
    quietFor += 100;
    const every = learned ? 1300 : 900;
    if (quietFor >= every) {
      quietFor = 0;
      await hallStep(learned ? 0.08 : 0.1, 260);
      if (hall.d >= 0.9) { caught = true; break; }
    }
  }
  humAllowed = false; setHumming(false);
  humBtn.classList.remove('ready');
  audio.hum2(false);
  hideSub();
  if (caught) {
    jumpScare('glass');
    await sure(1300);
    hall.d = 0.3;
  } else {
    hallEl.classList.add('cut');
    await sure(1600);
    hall.d = 0.25;
    hallEl.classList.remove('cut');
    whisper('not yet.', 2200);
  }
  await hold(800);
}

/* ---------- the fake "signal lost" ---------- */
async function fakeBuffer() {
  hideSub();
  const box = $('#buffer'), pct = $('.b-pct', box);
  audio.deadAir(true);
  box.classList.add('show');
  let p = 0;
  const stallAt = Math.floor(rand(91, 99));
  while (p < stallAt) {
    await sure(rand(90, 420));
    p = Math.min(stallAt, p + Math.floor(rand(1, 9)));
    pct.textContent = `reconnecting… ${p}%`;
  }
  await sure(rand(1800, 3200));
  pct.textContent = 'reconnecting… 99%';
  await sure(700);
  audio.deadAir(false);
  box.classList.remove('show');
  jumpScare('glass');
  await sure(1200);
  pct.textContent = 'reconnecting… 0%';
}

// a photographic shot that fills the screen behind the subtitles
const stillEl = $('#still');
const KB = {
  'rain-path': { pos: '50% 60%', origin: '45% 45%', zoom: 1.35, kb: '20s' },
  mansion: { pos: '50% 45%', origin: '42% 88%', zoom: 1.4, kb: '18s' },
  'church-night': { pos: '50% 40%', origin: '75% 20%', zoom: 1.35, kb: '22s' },
  seance: { pos: '50% 40%', origin: '50% 55%', zoom: 1.5, kb: '18s' },
  postmortem: { pos: '50% 55%', origin: '45% 62%', zoom: 1.55, kb: '16s' },
  'stairs-rot': { pos: '50% 50%', origin: '30% 45%', zoom: 1.45, kb: '18s' },
  hair: { pos: '20% 35%', origin: '24% 30%', zoom: 1.7, kb: '12s' },
  ecto: { pos: '50% 30%', origin: '60% 30%', zoom: 1.45, kb: '18s' },
  camera: { pos: '50% 50%', origin: '50% 42%', zoom: 1.7, kb: '12s' },
};
function showStill(key, o = KB[key] || {}) {
  const img = $('img', stillEl);
  stillEl.classList.remove('show');
  stillEl.className = key;
  img.src = IMG(key);
  stillEl.style.setProperty('--pos', o.pos || '50% 40%');
  stillEl.style.setProperty('--origin', o.origin || '50% 50%');
  stillEl.style.setProperty('--zoom', o.zoom || 1.3);
  stillEl.style.setProperty('--kb', o.kb || '22s');
  stillEl.style.setProperty('--dx', o.dx || '0');
  void stillEl.offsetWidth;
  stillEl.classList.add('show');
  if (o.now) stillEl.classList.add('now');
}
function hideStill() { stillEl.classList.remove('show', 'now', 'flashlit'); }

/* ---------- the attic box: real spirit photographs ---------- */
const PHOTOS = [
  { k: 'spirit-1', cap: 'c. 1872', back: 'listening' },
  { k: 'spirit-2', cap: 'c. 1871', back: 'listening' },
  { k: 'spirit-3', cap: 'c. 1868', back: 'listening' },
  { k: 'doll', cap: 'no date', back: 'WHO TOOK THIS?', last: true },
];
$('#photos').innerHTML = PHOTOS.map((p, i) =>
  `<figure class="polaroid${p.last ? ' last' : ''}" style="--r:${[-4, 3, -2, 5][i]}deg"><img src="${IMG(p.k)}" alt=""><figcaption>${p.cap}</figcaption><div class="back">${p.back}</div></figure>`
).join('');
$$('#photos .polaroid').forEach(p => p.addEventListener('click', () => {
  p.classList.toggle('flip');
  audio.scratch(0.15);
  if (p.classList.contains('last') && p.classList.contains('flip') && !p.dataset.trapped) { p.dataset.trapped = '1'; setTimeout(() => jumpScare('doll'), 700); }
}));

/* =========================================================
   EFFECTS
   ========================================================= */
let flickerTimer = 0;
function pageFlicker(ms = 800) {
  audio.buzz(ms);
  if (reduceMotion) return;
  body.classList.add('flicker');
  hallEl.classList.remove('flick'); void hallEl.offsetWidth; hallEl.classList.add('flick');
  clearTimeout(flickerTimer);
  flickerTimer = setTimeout(() => body.classList.remove('flicker'), ms);
}

const whisperEl = $('#whisper');
let whisperTimer = 0;
function whisper(text, ms = 2600) {
  whisperEl.textContent = text;
  whisperEl.classList.add('show');
  audio.whisper();
  clearTimeout(whisperTimer);
  whisperTimer = setTimeout(() => whisperEl.classList.remove('show'), ms);
}

function pickVoice(creepy) {
  const voices = speechSynthesis.getVoices();
  if (creepy) return voices.find(v => /whisper/i.test(v.name)) || voices.find(v => /^en/i.test(v.lang)) || null;
  return voices.find(v => /^en/i.test(v.lang) && /daniel|arthur|oliver|george|male|fred/i.test(v.name)) || voices.find(v => /^en-GB/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)) || null;
}
function speak(text, creepy = false) {
  if (!('speechSynthesis' in window) || audio.muted) return null;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = pickVoice(creepy);
    u.rate = creepy ? 0.55 : 0.82; u.pitch = creepy ? 0.1 : 0.55; u.volume = 0.95;
    const p = new Promise(r => { u.onend = r; u.onerror = r; });
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    return p;
  } catch (e) { return null; }
}
function narrate(text) { return state.narrator ? speak(text) : null; }

const scareEl = $('#scare');
const scareFace = $('.face', scareEl);
function jumpScare(face = 'glass') {
  state.scareCount++;
  audio.deadAir(false);
  audio.screech();
  navigator.vibrate?.([90, 40, 220]);
  if (reduceMotion) { whisper('SHE IS BEHIND YOU', 2500); return; }
  scareFace.src = IMG(face);
  scareEl.classList.remove('show');
  void scareEl.offsetWidth;
  scareEl.classList.add('show');
  body.classList.add('shake');
  setTimeout(() => { scareEl.classList.remove('show'); body.classList.remove('shake'); }, 1000);
}

/* ---------- a scare nobody announced: on a random, calm line ---------- */
const ambush = { ci: -1, bi: -1 };
function pickAmbush(from) {
  // chapters I, II, IV or VI, on a line with no effect of its own
  const pool = [];
  CHAPTERS.forEach((ch, ci) => { if ([0, 1, 3, 5].includes(ci) && ci >= from) ch.beats.forEach((b, bi) => { if (!b.fx && !b.insert && bi > 0) pool.push([ci, bi]); }); });
  const [ci, bi] = pool[Math.floor(Math.random() * pool.length)] || [-1, -1];
  ambush.ci = ci; ambush.bi = bi;
}
async function deadAirAmbush() {
  await wait(rand(1400, 2600));
  if (state.phase !== 'film' || state.paused) return;
  audio.deadAir(true);
  await wait(rand(1500, 2300));
  if (state.phase !== 'film') { audio.deadAir(false); return; }
  hall.d = Math.max(hall.d, 0.45);
  jumpScare(['rot-face', 'hair', 'doll'][Math.floor(Math.random() * 3)]);
}

/* ---------- end credits, interrupted ---------- */
async function endCredits() {
  state.phase = 'credits';
  hall.show = false;
  hideStill();
  await hold(2500);
  const roll = $('#credits .roll');
  const n = esc(name());
  roll.innerHTML = `<h3>THE SILENCE</h3>
    <p>a MovieGen AI original</p><div class="gap"></div>
    <p>Mira ······ <b>herself</b></p><p>Agnes ······ <b>(forty days)</b></p>
    <p>The Woman in the Photographs ······ <b>herself</b></p><p>${n} ······ <b>the next one</b></p>
    <div class="gap"></div><p>Photography ······ <b>someone standing very close</b></p><p>Lullaby ······ <b>hummed by Agnes</b></p>
    <p>Sound ······ <b>forty radios, generated live, only for you</b></p>
    <div class="gap"></div><p>The spirit photographs in this film are real.</p><p>The people in them are not alive.</p>
    <div class="gap"></div><p>Photographs used under Creative Commons and public-domain terms.</p><p>Full credits in CREDITS.md</p>
    <div class="gap"></div><p>Thank you for watching.</p><p>You can stop making noise now.</p>`;
  $('#credits').classList.add('show');
  audio.hum(true);
  await hold(rand(11000, 14000));
  // …no. it isn't over.
  const r = $('#credits .roll');
  r.style.animationPlayState = 'paused';
  audio.hum(false);
  audio.deadAir(true);
  await sure(2600);
  $('#credits').classList.remove('show');
  audio.deadAir(false);
  showSub('You didn\'t think it was over?', true);
  audio.whisper();
  state.ghostCursor = true;
  await sure(3200);
  hideSub();
  // she takes your photograph
  audio.shutter();
  await sure(1000);
  const f = $('#flash'); f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop');
  hall.show = true; hall.d = 0.62; setHall('hall-long', { ghost: true });
  const now = new Date();
  showSub(`${n} · ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · <span class="red">the 41st</span>`, true);
  await sure(4200);
  hideSub();
  r.style.animationPlayState = '';
  $('#finale').classList.add('show');
  hall.show = false;
  $('#hud-ch').textContent = 'THE END?';
  state.phase = 'end';
  setTimeout(() => whisper(`Goodnight, ${name()}.`, 3000), 2500);
}

/* ---------- eyes in the dark ---------- */
const eyesBox = $('#eyes');
const pairs = [];
function spawnEyes() {
  if (state.phase !== 'film' || document.hidden || state.paused) return;
  if (pairs.length >= 1 + Math.floor(state.film * 4)) return;
  const s = rand(10, 22);
  let x, y, tries = 0;
  do { x = rand(20, innerWidth - 3 * s - 20); y = rand(innerHeight * 0.14, innerHeight * 0.72); tries++; }
  while ((Math.hypot(x - state.fx, y - state.fy) < state.fr * 1.8 || nearBlessing(x, y, 220)) && tries < 25);
  const el = document.createElement('div');
  el.className = 'eyes';
  el.style.cssText = `left:${x}px;top:${y}px;--s:${s}px;--gap:${(s * 0.8).toFixed(1)}px;--tilt:${rand(-12, 12).toFixed(1)}deg`;
  el.innerHTML = `<i class="eye" style="--bd:${rand(0, 5).toFixed(1)}s"></i><i class="eye" style="--bd:${rand(0, 5).toFixed(1)}s"></i>`;
  eyesBox.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  pairs.push({ el, x: x + s, y, born: performance.now(), life: rand(7000, 14000), dead: false });
}
// (the old cartoon eyes are retired — the photographs do the work now)
function updateEyes(now) {
  for (let i = pairs.length - 1; i >= 0; i--) {
    const p = pairs[i];
    if (p.dead) continue;
    const d = Math.hypot(p.x - state.fx, p.y - state.fy);
    const lit = d < state.fr * 0.9;
    if (lit || now - p.born > p.life) {
      p.dead = true;
      p.el.classList.add(lit ? 'flee' : 'x');
      p.el.classList.remove('on');
      if (lit && Math.random() < 0.35) audio.whisper();
      setTimeout(() => { p.el.remove(); pairs.splice(pairs.indexOf(p), 1); }, 1500);
      continue;
    }
    p.el.style.setProperty('--px', clamp(50 + ((state.fx - p.x) / innerWidth) * 60, 32, 68) + '%');
    p.el.style.setProperty('--py', clamp(50 + ((state.fy - p.y) / innerHeight) * 60, 35, 65) + '%');
  }
}

/* ---------- the blessing in the corner: nothing of hers goes near it ---------- */
const blessing = $('#blessing');
function nearBlessing(x, y, r = 160) {
  const b = blessing.getBoundingClientRect();
  return Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2)) < r;
}

/* ---------- hero letters + drips ---------- */
const title = $('#title');
title.innerHTML = [...title.textContent].map(c => c === ' ' ? '<span class="sp">&nbsp;</span>' : `<span>${c}</span>`).join('');
const letters = $$('span:not(.sp)', title);
setInterval(() => {
  if (Math.random() < 0.5) return;
  const l = letters[Math.floor(Math.random() * letters.length)];
  l.classList.add('off');
  setTimeout(() => l.classList.remove('off'), rand(60, 260));
}, 700);
const drips = $('#drips');
for (let i = 0; i < 16; i++) {
  const d = document.createElement('i');
  d.className = 'drip';
  d.style.left = rand(4, 96) + '%';
  d.style.setProperty('--w', rand(3, 8).toFixed(1) + 'px');
  d.style.setProperty('--h', rand(20, 140).toFixed(0) + 'px');
  d.style.setProperty('--d', rand(4, 12).toFixed(1) + 's');
  d.style.setProperty('--delay', rand(0.2, 4).toFixed(1) + 's');
  drips.appendChild(d);
}
const layers = $$('.hero .layer').map(el => ({ el, speed: +el.dataset.speed || 0, depth: +el.dataset.depth || 0 }));

/* ---------- ambient: the lights stutter, and each time she is a little closer ---------- */
(function ambient() {
  setTimeout(() => {
    if (state.phase === 'film' && !state.paused && !document.hidden && hall.show && !stillEl.classList.contains('show')) {
      Math.random() < 0.55 ? hallStep(rand(0.02, 0.05), rand(160, 420)) : pageFlicker(rand(400, 900));
    }
    ambient();
  }, rand(7000, 16000));
})();

/* =========================================================
   CONTROLS
   ========================================================= */
const ppBtn = $('#pp');
let pauseTrap = 0;
function setPaused(p) {
  if (state.phase === 'gate') return;
  state.paused = p;
  if (p) setHumming(false);
  body.classList.toggle('paused', p);
  ppBtn.textContent = p ? '▶' : '❚❚';
  ppBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
  if ('speechSynthesis' in window) p ? speechSynthesis.pause() : speechSynthesis.resume();
  clearTimeout(pauseTrap);
  if (p) {
    setTimeout(() => { if (state.paused) whisper('It is very quiet when you pause.', 3000); }, 4000);
    // TRAP: a paused film is a silent film. she likes silent films.
    pauseTrap = setTimeout(() => {
      if (!state.paused || state.phase !== 'film') return;
      showStill('veil', { pos: '50% 30%', origin: '50% 30%', zoom: 1.25, kb: '30s' });
      body.classList.add('pausetrap');
    }, 9000);
  } else if (body.classList.contains('pausetrap')) {
    body.classList.remove('pausetrap');
    hideStill();
    jumpScare('glass');
  }
}
ppBtn.addEventListener('click', () => setPaused(!state.paused));
// TRAP: skip too fast and she makes you pay
let skips = [];
$('#skip').addEventListener('click', () => {
  skipFlag = true;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const now = performance.now();
  skips = skips.filter(t => now - t < 6000).concat(now);
  if (skips.length >= 4 && state.phase === 'film') {
    skips = [];
    jumpScare('rot-face');
    setTimeout(() => whisper('Slow down. She likes slow readers.', 3200), 1100);
  }
});

/* =========================================================
   HIDDEN TRAPS
   ========================================================= */
// single subliminal frames
function subliminal(k) {
  if (reduceMotion) return;
  const s = $('#subframe');
  k = k || ['rot-face', 'doll', 'hair', 'ecto', 'glass'][Math.floor(Math.random() * 5)];
  s.style.setProperty('--sf', `url(${new URL(IMG(k), document.baseURI).href})`);
  s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
  audio.boom(undefined, 0.35);
}
(function subliminalLoop() {
  setTimeout(() => {
    if (state.phase === 'film' && !state.paused && !document.hidden && Math.random() < 0.55) subliminal();
    subliminalLoop();
  }, rand(22000, 45000));
})();

// lurkers: a face waits in the dark at the edge of the frame. hold your light on it and it lunges.
const lurker = $('#lurker');
const lurk = { active: false, x: 0, y: 0, lit: 0, count: 0 };
function spawnLurker() {
  if (lurk.active || state.phase !== 'film' || state.paused || lurk.count >= 5) return;
  lurk.active = true; lurk.lit = 0; lurk.count++;
  const side = Math.random() < 0.5 ? 'left' : 'right';
  const w = Math.min(260, innerWidth * 0.22);
  lurk.x = side === 'left' ? w * 0.35 : innerWidth - w * 0.35;
  // never in the blessed corner
  lurk.y = rand(innerHeight * (side === 'left' ? 0.38 : 0.2), innerHeight * 0.66);
  lurker.style.width = w + 'px';
  lurker.style.left = (lurk.x - w / 2) + 'px';
  lurker.style.top = (lurk.y - w * 0.6) + 'px';
  lurker.className = 'on ' + side;
  setTimeout(() => { if (lurk.active) { lurk.active = false; lurker.className = ''; } }, rand(9000, 15000));
}
setInterval(() => { if (Math.random() < 0.5) spawnLurker(); }, 16000);
function updateLurker(dt) {
  if (!lurk.active) return;
  const d = Math.hypot(lurk.x - state.fx, lurk.y - state.fy);
  if (d < state.fr * 0.75) {
    if (lurk.lit === 0) audio.whisper();
    lurk.lit += dt;
    lurker.classList.add('seen');
    if (lurk.lit > 0.7) { lurk.active = false; lurker.className = ''; jumpScare('hair'); }
  } else lurk.lit = Math.max(0, lurk.lit - dt * 0.5);
}

// the other cursor: it follows you, a second behind. sometimes it stops following.
const ghostCur = $('#ghostcursor');
const trail = [];
const gc = { x: -100, y: -100, frozen: 0, nextFreeze: performance.now() + 9000 };
function updateGhostCursor(now) {
  const on = state.ghostCursor && (state.phase === 'film' || state.phase === 'credits') && !isTouch;
  ghostCur.classList.toggle('on', on);
  if (!on) return;
  trail.push([now, state.tx, state.ty]);
  while (trail.length && now - trail[0][0] > 1300) trail.shift();
  if (now > gc.nextFreeze && !gc.frozen) { gc.frozen = now + rand(2500, 4500); gc.nextFreeze = now + rand(12000, 22000); }
  if (gc.frozen && now > gc.frozen) gc.frozen = 0;
  if (!gc.frozen && trail.length) { gc.x = trail[0][1]; gc.y = trail[0][2]; }
  // it will not go near the blessing
  if (nearBlessing(gc.x, gc.y, 140)) {
    const b = blessing.getBoundingClientRect();
    const ang = Math.atan2(gc.y - b.top, gc.x - b.left);
    gc.x = b.left + Math.cos(ang) * 150; gc.y = b.top + Math.sin(ang) * 150;
  }
  ghostCur.style.transform = `translate(${gc.x.toFixed(1)}px, ${gc.y.toFixed(1)}px)`;
}

addEventListener('keydown', e => {
  if (!state.entered || e.target.matches('input')) return;
  if (e.key === ' ' && !e.target.matches('button')) {
    e.preventDefault();
    if (humAllowed) { if (!e.repeat) setHumming(true); return; }
    setPaused(!state.paused);
  }
  if (e.key === 'ArrowRight') { skipFlag = true; }
});
addEventListener('keyup', e => { if (e.key === ' ') setHumming(false); });
const narrBtn = $('#narr');
narrBtn.addEventListener('click', () => {
  state.narrator = !state.narrator;
  narrBtn.setAttribute('aria-pressed', String(state.narrator));
  narrBtn.textContent = state.narrator ? '🎙 narrator on' : '🎙 narrator off';
  if (!state.narrator && 'speechSynthesis' in window) speechSynthesis.cancel();
});
const timeline = $('#timeline');
CHAPTERS.forEach((ch, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mk'; b.style.left = (i / N * 100) + '%';
  b.dataset.n = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i] || i + 1;
  b.title = ch.label; b.setAttribute('aria-label', 'Jump to ' + ch.label);
  b.addEventListener('click', e => { e.stopPropagation(); setPaused(false); window.speechSynthesis?.cancel(); state.film = state.filmTarget = i / N; run(i); });
  timeline.appendChild(b);
});

const soundBtn = $('#sound');
soundBtn.addEventListener('click', () => {
  const muted = !audio.muted;
  audio.setMuted(muted);
  if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  soundBtn.setAttribute('aria-pressed', String(!muted));
  soundBtn.textContent = muted ? '○ sound off' : '◉ sound on';
  // muting the film is the one thing you must never do
  if (muted && state.phase === 'film') setTimeout(() => { if (audio.muted) { whisper('Thank you for the quiet.', 3000); hallStep(0.12); } }, 2500);
});

/* ---------- finale ---------- */
$('#trailer').addEventListener('click', () => {
  jumpScare('rot-face');
  setTimeout(() => whisper("The trailer isn't ready. But she is.", 3200), 1100);
});
$('#lights').addEventListener('click', () => {
  audio.radio(0.6);
  whisper('Good. Never switch it off.', 2600);
  setTimeout(() => { audio.radio(0); audio.deadAir(true); }, 4200);
  setTimeout(() => { audio.deadAir(false); jumpScare('glass'); }, 6400);
});
$('#again').addEventListener('click', () => location.reload());

function tilt(el, max) {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
    el.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg');
  });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
}
$$('.polaroid').forEach(p => tilt(p, 22));
tilt($('#poster'), 16);

/* ---------- input ---------- */
addEventListener('pointermove', e => {
  state.tx = e.clientX; state.ty = e.clientY;
  if (e.pointerType === 'touch') state.lastTouch = performance.now();
}, { passive: true });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { state.tx = e.clientX; state.ty = e.clientY; state.lastTouch = performance.now(); } }, { passive: true });

/* ---------- leaving the tab ---------- */
const realTitle = document.title;
const AWAY = ['it\'s so quiet…', 'she can hear you now.', 'come back and make some noise', 'I can still hear you'];
let awayTimer = 0, autoPaused = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    let i = 0;
    document.title = AWAY[0];
    awayTimer = setInterval(() => { document.title = AWAY[++i % AWAY.length]; }, 2000);
    if (state.entered && !state.paused) { autoPaused = true; setPaused(true); }
    audio.suspend(true);
  } else {
    clearInterval(awayTimer);
    document.title = realTitle;
    audio.suspend(false);
    if (autoPaused) { autoPaused = false; setPaused(false); whisper('You came back. I moved while you were gone.', 3000); hallStep(0.1); }
  }
});

const ctxmsg = $('#ctxmsg');
const CTX = ['There is no menu in the silence.', 'Nice try.', 'She took the menu.', 'Shh.'];
addEventListener('contextmenu', e => {
  if (!state.entered) return;
  e.preventDefault();
  ctxmsg.textContent = CTX[Math.floor(Math.random() * CTX.length)];
  ctxmsg.style.left = e.clientX + 'px'; ctxmsg.style.top = e.clientY + 'px';
  ctxmsg.classList.add('show');
  audio.whisper();
  setTimeout(() => ctxmsg.classList.remove('show'), 1600);
});

/* =========================================================
   FRAME LOOP
   ========================================================= */
const cursor = $('#cursor');
const tlFill = $('#tl-fill');
const hudDist = $('#hud-dist');
const grain = $('#grain');
const grainTiles = Array.from({ length: 4 }, () => {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d'); const img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); return `url(${c.toDataURL()})`;
});
let frameN = 0, last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frameN++;

  if (isTouch && now - state.lastTouch > 2500) {
    state.tx = innerWidth * (0.5 + 0.3 * Math.sin(now * 0.00031));
    state.ty = innerHeight * (0.45 + 0.2 * Math.sin(now * 0.00047 + 1));
  }
  state.fx += (state.tx - state.fx) * Math.min(1, dt * 9);
  state.fy += (state.ty - state.fy) * Math.min(1, dt * 9);
  const jitter = Math.sin(now * 0.013) * 3 + Math.sin(now * 0.031) * 2;
  const baseR = isTouch ? 190 : 270;
  const targetR = state.quiet ? 120 + jitter : baseR + jitter;
  state.fr += (targetR - state.fr) * Math.min(1, dt * 3);

  if (!state.paused) state.film += (state.filmTarget - state.film) * Math.min(1, dt * 0.35);
  const inFilm = state.phase === 'film' || state.phase === 'credits' || state.phase === 'end';
  const dark = stillEl.classList.contains('show') ? 0.4 : inFilm ? 0.62 : 0.4;
  state.darkTarget += (dark - state.darkTarget) * Math.min(1, dt * 4);

  root.style.setProperty('--fx', state.fx.toFixed(1) + 'px');
  root.style.setProperty('--fy', state.fy.toFixed(1) + 'px');
  root.style.setProperty('--fr', state.fr.toFixed(1) + 'px');
  root.style.setProperty('--dark', state.darkTarget.toFixed(3));
  root.style.setProperty('--burn', state.film.toFixed(3));
  cursor.style.transform = `translate(${state.tx}px, ${state.ty}px)`;
  hallEl.style.visibility = inFilm ? 'visible' : 'hidden';
  tlFill.style.width = (state.film * 100).toFixed(2) + '%';

  // cold open: slow push-in on the house, with mouse parallax
  if (state.phase === 'open' || state.phase === 'gate') {
    const t = state.phase === 'open' ? clamp((now - state.heroStart) / 18000, 0, 1) : 0;
    const e = t * t * (3 - 2 * t);
    const mx = state.fx / innerWidth - 0.5, my = state.fy / innerHeight - 0.5;
    layers.forEach(l => {
      const s = 1 + e * l.depth * 0.006;
      l.el.style.transform = `translate3d(${(-mx * l.depth).toFixed(1)}px, ${(e * l.depth * 2.2 - my * l.depth * 0.5).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    });
  }

  if (inFilm) placeHall(now);
  if (state.entered) audio.setTension(Math.max(state.film, hall.d));
  updateEyes(now);
  updateLurker(dt);
  updateGhostCursor(now);

  if (frameN % 2 === 0) {
    grain.style.backgroundImage = grainTiles[(frameN / 2) % 4];
    grain.style.transform = `translate(${(Math.random() * 160) | 0}px, ${(Math.random() * 160) | 0}px)`;
  }

  if (frameN % 8 === 0) {
    const label = !inFilm ? 'the house is loud'
      : audio.dead || state.quiet ? 'SILENCE — she can hear you'
      : state.humming ? 'you are humming'
      : hall.d > 0.7 ? 'too quiet. she is close'
      : hall.d > 0.35 ? 'quiet' : 'the house is loud';
    hudDist.textContent = label;
    hudDist.classList.toggle('close', audio.dead || state.quiet || hall.d > 0.7);
  }
}
requestAnimationFrame(frame);

console.log('%cTHE SILENCE', 'font:900 40px serif;color:#c1121f;text-shadow:0 0 10px #f00');
console.log('%cYou opened the console. It is very quiet in here. She noticed.', 'font:16px serif;color:#999');
