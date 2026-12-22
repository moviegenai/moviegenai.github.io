// HOLLOWMERE — a horror film that plays in your browser
import { HorrorAudio } from './audio.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(r => setTimeout(r, ms));

const root = document.documentElement;
const body = document.body;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const audio = new HorrorAudio();

let scene = null;
const state = {
  entered: false, visitor: '', film: 0, filmTarget: 0, phase: 'gate', heroStart: 0,
  tx: innerWidth / 2, ty: innerHeight / 2, fx: innerWidth / 2, fy: innerHeight / 2, fr: 220,
  lastTouch: 0, blackout: false, scareCount: 0, paused: false, narrator: false,
  mirrorFollow: false, darkTarget: 0.45,
};
const name = () => state.visitor || 'stranger';

/* =========================================================
   THE SCRIPT — read from the chapters in the page
   ========================================================= */
const CHAPTERS = $$('main .chapter').map(sec => ({
  num: $('.ch-num', sec).textContent,
  title: $('.ch-title', sec).textContent,
  label: sec.dataset.label,
  bg: sec.dataset.bg,
  beats: $$('.line', sec).map(el => ({
    el,
    fx: el.dataset.fx,
    insert: !el.matches('p'),
    big: el.classList.contains('big'),
  })),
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
  state.visitor = $('#visitor').value.trim().replace(/[<>]/g, '').slice(0, 24);
  $$('[data-name]').forEach(el => { el.textContent = el.closest('.billing') ? name().toUpperCase() : name(); });
  audio.bpm = 58;
  audio.creak();
  audio.startAmbience();
  gate.classList.remove('holding');
  gate.classList.add('opening');
  body.classList.remove('locked');
  loadScene();
  preloadStills();
  setTimeout(() => gate.remove(), 2600);
  run(-1);
}

/* =========================================================
   3D SCENE
   ========================================================= */
async function loadScene() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) throw new Error('no webgl');
    const m = await import('./scene.js');
    scene = await m.createScene($('#scene'), { onFlicker: pageFlicker });
  } catch (err) {
    console.warn('[hollowmere] 3D disabled:', err);
    body.classList.add('no-webgl');
  }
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
  cardEl.style.setProperty('--bg', ch.bg ? `url(${new URL(`assets/img/${ch.bg}.jpg`, document.baseURI).href})` : 'none');
  cardEl.classList.add('show');
  audio.boom(undefined, 0.5);
  setTimeout(() => audio.whisper(), 900);
  await hold(3400);
  cardEl.classList.remove('show');
  scene?.flicker(rand(500, 900));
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
    ms = { note: 5200, tally: 5200, photos: 9000, mirror: 3800, lullaby: 12000 }[b.fx] || 4000;
  } else {
    showSub(b.el.innerHTML, b.big);
    ms = 1900 + plain(b.el).length * 52 + (b.big ? 900 : 0);
  }
  if (b.el.dataset.still) showStill(b.el.dataset.still, KB[b.el.dataset.still]);
  const fx = b.fx && FX[b.fx] ? FX[b.fx](b.el) : null;
  const spoken = !b.insert || b.fx === 'note' ? narrate(plain(b.el)) : null;
  await hold(ms, spoken);
  if (b.fx && AFTER[b.fx]) await AFTER[b.fx]();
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
  ttl.innerHTML = '<span class="r">R</span><small>for sustained dread, something in the walls,<br>and one uncovered mirror</small>';
  cardEl.classList.add('show');
  await hold(4200);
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
  await hold(2600);
  body.classList.add('cinema');
  kicker.classList.add('on');
  await hold(2400);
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
  clearInsert(); hideSub(); hideStill(); body.classList.remove('pausetrap');
  choicesEl.classList.remove('show'); choicesEl.innerHTML = '';
  cardEl.classList.remove('show', 'ident', 'rating');
  $('.hero').style.opacity = '';
  $('#credits').classList.remove('show');
  $('#finale').classList.remove('show');
  body.classList.remove('blackout', 'flicker');
  state.blackout = false;
  scene?.setLights(true);
  audio.hum(false);
  if (from >= 0) {
    $('.hero').classList.add('gone');
    body.classList.add('cinema');
    $$('.hero-content > *').forEach(e => e.classList.add('on'));
  }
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
  note(el) { typeText($('[data-type]', el)); },
  hum() {
    audio.hum(true);
    showStill('mira', { pos: '45% 45%', origin: '40% 48%', zoom: 1.55, dx: '4%', kb: '26s' });
  },
  dead() { audio.stinger(); scene?.flicker(1000); },
  knock() {},
  async knockAfter() {
    hideSub();
    const c = await choose(['✊ Knock on the wall', 'Stay quiet'], 10000);
    if (c === 0) {
      [0, 0.35].forEach(d => audio.knock(d, 0.8));
      await hold(2200);
      [0, 0.32, 0.64].forEach(d => audio.knock(d, 0.9, -0.6));
      body.classList.add('wallshake'); setTimeout(() => body.classList.remove('wallshake'), 600);
      showSub('Something <span class="red">knocks back.</span>', true);
      await hold(3000);
      hideSub();
      const c2 = await choose(['Knock again', "Don't"], 8000);
      if (c2 === 0) {
        audio.knock(0, 0.8); audio.knock(0.35, 0.8);
        await hold(1800);
        audio.hum(false);
        [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].forEach(d => audio.knock(d, 1, 0.8));
        scene?.dash();
        showSub('It knocks from <em>behind you</em> now.', true);
        await hold(3200);
        audio.hum(true);
      } else {
        showSub('The humming changes key. As if she is smiling.');
        await hold(3400);
      }
    } else {
      audio.knock(1.2, 0.5, 0.7); audio.knock(1.55, 0.5, 0.7);
      showSub('You stay quiet. <span class="red">She knocks anyway.</span>');
      await hold(3400);
    }
    hideSub();
  },
  tally() { setTimeout(() => { $('#tally').classList.add('draw'); audio.scratch(2.6); }, 400); },
  forty() {
    $('#tally').classList.add('forty');
    setTimeout(() => audio.scratch(1.1), 200);
    scene?.flicker(1300);
  },
  nails() { audio.boom(undefined, 0.6); },
  photos() {
    $$('.polaroid:not(.last)').forEach((p, i) => setTimeout(() => p.classList.add('dev'), 600 + i * 900));
    setTimeout(() => showSub('<span class="hint">tap a photograph to turn it over</span>'), 3500);
  },
  lastphoto() {
    setTimeout(() => { $('.polaroid.last').classList.add('dev'); }, 600);
    setTimeout(() => { audio.stinger(); scene?.flicker(700); }, 2600);
  },
  blackout() { startBlackout(); },
  silence() { audio.hum(false); },
  feet() { audio.footsteps(9); },
  async feetAfter() {
    hideSub();
    const btn = $('#match');
    btn.classList.add('ready');
    const lit = await new Promise(resolve => {
      const tok = token;
      const on = () => { btn.removeEventListener('click', on); resolve(true); };
      btn.addEventListener('click', on);
      (async () => { let t = 0; while (t < 11000) { await wait(100); if (tok !== token) break; if (!state.paused) t += 100; } btn.removeEventListener('click', on); resolve(false); })();
    });
    btn.classList.remove('ready');
    if (lit) {
      audio.match();
      await hold(250);
      scene?.pullCloser(2.2);
      scene?.match(1700);
      body.classList.add('matchlit');
      audio.stinger();
      showSub('The match flares. <span class="red">She is at the bottom of the stairs.</span>', true);
      await hold(1700);
      body.classList.remove('matchlit');
      showSub('The match goes out. Her footsteps do not stop.');
      audio.footsteps(5);
      await hold(3600);
    } else {
      audio.footsteps(4);
      showSub('You wait in the dark. <span class="red">The footsteps stop right in front of you.</span>');
      await hold(4200);
    }
    hideSub();
    await endBlackout();
  },
  mirror() { $('#mirror').classList.add('on'); state.mirrorFollow = true; },
  freeze() { setTimeout(() => { state.mirrorFollow = false; }, 1200); },
  past() {
    state.mirrorFollow = false;
    $('#mirror').classList.add('her');
    audio.whisper(); setTimeout(() => audio.whisper(), 900);
  },
  async pastAfter() {
      hideSub();
      const c = await choose(['Turn around', "Don't turn around"], 9000);
      if (c === 0) {
        scene?.flicker(500);
        showSub('Mira turns around. The hallway is <em>empty</em>.');
        await hold(3400);
        showSub('Slowly, she looks back at the mirror.');
        await hold(3000);
      } else {
        showSub('Mira doesn\'t move. Neither does the thing behind her.');
        await hold(3600);
      }
      hideSub();
  },
  smile() {
    $('#mirror').classList.add('smile');
    setTimeout(() => jumpScare(), 900);
  },
  lullaby() { audio.hum(true); },
  name() {
    speak(`${name()}… ${name()}… I can see you.`, true);
    whisper(`${name()}…`, 2600);
  },
  knows() {
    audio.hum(false);
    audio.silence(6);
    scene?.setTargetDistance(1.1);
    state.filmTarget = 1;
    setTimeout(() => scene?.flicker(1400), 900);
    setTimeout(() => whisper('She is right behind you.', 3000), 3200);
  },
  async knowsAfter() {
    // final shot: her face slowly fills the screen… then she lunges
    hideSub(); clearInsert();
    showStill('lady', { pos: '50% 20%', origin: '50% 24%', zoom: 1.9, kb: '14s' });
    audio.stinger();
    await hold(5200);
    showSub(`Goodnight, <span class="red">${name().replace(/[<>&]/g, '')}</span>.`, true);
    await hold(3400);
    hideSub();
    jumpScare();
    await hold(1600);
    hideStill();
    await hold(1200);
  },
  herface() {
    showStill('lady', { pos: '50% 18%', origin: '50% 22%', zoom: 1.5, kb: '12s' });
    setTimeout(() => { audio.stinger(); subliminal(); }, 1400);
  },
  freezeAfter() {},
};

// a photographic shot that fills the screen behind the subtitles
const stillEl = $('#still');
const STILLS = { mira: 'assets/img/mira-window.jpg', lady: 'assets/img/lady.jpg' };
function showStill(key, o = {}) {
  const img = $('img', stillEl);
  stillEl.classList.remove('show');
  stillEl.className = key;
  img.src = STILLS[key] || `assets/img/${key}.jpg`;
  stillEl.style.setProperty('--pos', o.pos || '50% 40%');
  stillEl.style.setProperty('--origin', o.origin || '50% 50%');
  stillEl.style.setProperty('--zoom', o.zoom || 1.3);
  stillEl.style.setProperty('--kb', o.kb || '22s');
  stillEl.style.setProperty('--dx', o.dx || '0');
  void stillEl.offsetWidth;
  stillEl.classList.add('show');
}
function hideStill() { stillEl.classList.remove('show'); }
// how the camera drifts over each photograph
const KB = {
  'rain-path': { pos: '50% 60%', origin: '45% 45%', zoom: 1.35, kb: '20s' },
  mansion: { pos: '50% 45%', origin: '42% 88%', zoom: 1.4, kb: '18s' },
  'door-light': { pos: '50% 40%', origin: '75% 25%', zoom: 1.3, kb: '20s' },
  skull: { pos: '50% 45%', origin: '50% 40%', zoom: 1.6, kb: '10s' },
  'factory-chair': { pos: '55% 60%', origin: '56% 72%', zoom: 1.45, kb: '24s' },
  cloister: { pos: '50% 50%', origin: '52% 58%', zoom: 1.6, kb: '24s' },
  'church-night': { pos: '50% 40%', origin: '75% 20%', zoom: 1.35, kb: '22s' },
  'hands-house': { pos: '50% 45%', origin: '50% 70%', zoom: 1.4, kb: '16s' },
};
// warm the cache so every cut is instant
function preloadStills() {
  [...Object.keys(KB), 'lady', 'mira-window', 'brick-house', 'spire', 'chapel', 'forest-house'].forEach(k => { const i = new Image(); i.src = `assets/img/${k}.jpg`; });
}

const AFTER = { knock: FX.knockAfter, feet: FX.feetAfter, past: FX.pastAfter, knows: FX.knowsAfter };

/* ---------- polaroids ---------- */
function lady(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-13 0 L-6 -108 L6 -108 L13 0Z" fill="#e8e1d2"/>
    <path d="M-6 -104 L-17 -22 M6 -104 L17 -22" stroke="#e8e1d2" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="-2.5" y="-122" width="5" height="16" fill="#e8e1d2"/>
    <ellipse cx="0" cy="-133" rx="9" ry="13" fill="#efe9dd"/>
    <path d="M-10 -136 C -10 -152 10 -152 10 -136 L 12 -96 L 7 -96 L 6 -128 C 3 -134 -3 -134 -6 -128 L -7 -96 L -12 -96Z" fill="#111"/>
    <ellipse cx="-3.4" cy="-134" rx="2.2" ry="3" fill="#000"/><ellipse cx="3.4" cy="-134" rx="2.2" ry="3" fill="#000"/>
  </g>`;
}
function person(x, h, w, c) {
  return `<g fill="${c}"><circle cx="${x}" cy="${200 - h - w * 0.55}" r="${w * 0.42}"/><rect x="${x - w / 2}" y="${200 - h}" width="${w}" height="${h}" rx="${w / 3}"/></g>`;
}
function photo(i) {
  const bg = `<defs><linearGradient id="pg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cbbd9e"/><stop offset=".62" stop-color="#9b8a6c"/><stop offset=".63" stop-color="#5b4f3c"/><stop offset="1" stop-color="#3a3226"/></linearGradient></defs>
    <rect width="200" height="200" fill="url(#pg${i})"/>
    <path d="M120 124 L120 84 L150 62 L180 84 L180 124Z" fill="#6e624d"/><rect x="142" y="98" width="12" height="26" fill="#3b3427"/>`;
  const fam = [person(46, 62, 22, '#2a241c'), person(78, 78, 26, '#1f1a14'), person(108, 40, 18, '#30291f')].join('');
  if (i === 0) return bg + lady(170, 128, 0.32) + fam;
  if (i === 1) return bg + lady(150, 140, 0.55) + fam;
  if (i === 2) return bg + fam + lady(128, 210, 1.05);
  return `<rect width="200" height="200" fill="#0e0c0a"/>
    <image href="assets/img/lady.jpg" x="-170" y="-70" width="540" height="667" preserveAspectRatio="xMidYMid slice"/>`;
}
const captions = ['Summer, 1961', 'Christmas, 1979', "Agnes' 70th, 1998", 'no date'];
const backs = ['who is the lady at the back?', 'she is closer. nobody saw her.', 'Agnes circled her face. Then scratched it out.', 'WHO TOOK THIS PHOTO?'];
$('#photos').innerHTML = captions.map((c, i) =>
  `<figure class="polaroid${i === 3 ? ' last' : ''}" style="--r:${[-4, 3, -2, 5][i]}deg"><svg viewBox="0 0 200 200" aria-hidden="true">${photo(i)}</svg><figcaption>${c}</figcaption><div class="back">${backs[i]}</div></figure>`
).join('');
$$('.polaroid').forEach(p => p.addEventListener('click', () => {
  p.classList.toggle('flip');
  audio.scratch(0.15);
  if (p.classList.contains('last') && p.classList.contains('flip') && !p.dataset.trapped) { p.dataset.trapped = '1'; setTimeout(jumpScare, 700); }
}));

/* ---------- tally marks ---------- */
(function buildTally() {
  let html = '';
  for (let i = 0; i < 40; i++) {
    const group = Math.floor(i / 5), k = i % 5;
    const gx = (group % 4) * 120 + 22, gy = Math.floor(group / 4) * 110 + 12;
    let x1, y1, x2, y2;
    if (k < 4) { x1 = gx + k * 19 + rand(-3, 3); y1 = gy + rand(-4, 4); x2 = gx + k * 19 + rand(-6, 6); y2 = gy + 84 + rand(-4, 4); }
    else { x1 = gx - 10 + rand(-3, 3); y1 = gy + 70; x2 = gx + 72; y2 = gy + 12 + rand(-4, 4); }
    const cx = (x1 + x2) / 2 + rand(-5, 5), cy = (y1 + y2) / 2 + rand(-5, 5);
    html += `<path class="mark${i === 39 ? ' m40' : ''}" style="--i:${i}" d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
  }
  $('#tally').innerHTML = html;
})();

/* =========================================================
   EFFECTS
   ========================================================= */
let flickerTimer = 0;
function pageFlicker(ms = 800) {
  audio.buzz(ms);
  if (reduceMotion) return;
  body.classList.add('flicker');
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
function jumpScare() {
  state.scareCount++;
  audio.screech();
  scene?.scare(1100);
  scene?.pullCloser(1.6);
  navigator.vibrate?.([90, 40, 220]);
  if (reduceMotion) { whisper('SHE IS BEHIND YOU', 2500); return; }
  scareEl.classList.remove('show');
  void scareEl.offsetWidth;
  scareEl.classList.add('show');
  body.classList.add('shake');
  setTimeout(() => { scareEl.classList.remove('show'); body.classList.remove('shake'); }, 1000);
}

async function startBlackout() {
  state.blackout = true;
  body.classList.add('blackout');
  audio.hum(false);
  audio.powerDown();
  audio.silence(12);
  scene?.setLights(false);
  await wait(1400);
  if (!state.blackout) return;
  strike(); audio.thunder();
  await wait(3800);
  if (state.blackout) strike();
}
async function endBlackout() {
  pageFlicker(900);
  await hold(900);
  scene?.setLights(true);
  scene?.pullCloser(3);
  body.classList.remove('blackout');
  state.blackout = false;
}
function strike() {
  if (reduceMotion) return;
  const l = $('#lightning');
  l.classList.remove('strike'); void l.offsetWidth; l.classList.add('strike');
}

/* ---------- end credits ---------- */
async function endCredits() {
  state.phase = 'credits';
  await hold(2500);
  const roll = $('#credits .roll');
  const n = name();
  roll.innerHTML = `<h3>HOLLOWMERE</h3>
    <p>a MovieGen AI original</p><div class="gap"></div>
    <p>Mira ······ <b>herself</b></p><p>Agnes ······ <b>(deceased)</b></p>
    <p>The Lady in the Wall ······ <b>herself</b></p><p>${n.replace(/[<>&]/g, '')} ······ <b>the next one</b></p>
    <div class="gap"></div><p>Written ······ <b>in the walls</b></p><p>Lullaby ······ <b>hummed by Agnes</b></p>
    <p>Sound ······ <b>generated live, only for you</b></p><p>Lighting ······ <b>failed at 3:07 a.m.</b></p>
    <div class="gap"></div><p>No mirrors were uncovered during production.</p><p>Except one.</p>
    <div class="gap"></div><p>She is still humming.</p>`;
  $('#credits').classList.add('show');
  audio.hum(true);
  await hold(24000);
  audio.hum(false);
  $('#credits').classList.remove('show');
  $('#finale').classList.add('show');
  $('#hud-ch').textContent = 'THE END?';
  state.phase = 'end';
  setTimeout(() => whisper(`Goodnight, ${n}.`, 3000), 2500);
}

/* ---------- eyes in the dark ---------- */
const eyesBox = $('#eyes');
const pairs = [];
function spawnEyes() {
  if (state.phase !== 'film' || document.hidden || state.paused) return;
  if (pairs.length >= 1 + Math.floor(state.film * 5)) return;
  const s = rand(10, 24);
  let x, y, tries = 0;
  do { x = rand(20, innerWidth - 3 * s - 20); y = rand(innerHeight * 0.12, innerHeight * 0.72); tries++; }
  while (Math.hypot(x - state.fx, y - state.fy) < state.fr * 1.8 && tries < 25);
  const el = document.createElement('div');
  el.className = 'eyes';
  el.style.cssText = `left:${x}px;top:${y}px;--s:${s}px;--gap:${(s * 0.8).toFixed(1)}px;--tilt:${rand(-12, 12).toFixed(1)}deg`;
  el.innerHTML = `<i class="eye" style="--bd:${rand(0, 5).toFixed(1)}s"></i><i class="eye" style="--bd:${rand(0, 5).toFixed(1)}s"></i>`;
  eyesBox.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  pairs.push({ el, x: x + s, y, born: performance.now(), life: rand(7000, 14000), dead: false });
}
setInterval(spawnEyes, 2400);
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

/* ---------- hero letters + drips ---------- */
const title = $('#title');
title.innerHTML = [...title.textContent].map(c => `<span>${c}</span>`).join('');
const letters = $$('span', title);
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

/* ---------- ambient flickers + dashes ---------- */
(function ambient() {
  setTimeout(() => {
    if (state.phase === 'film' && !state.blackout && !state.paused && !document.hidden && scene) {
      Math.random() < 0.3 && state.film > 0.2 ? scene.dash() : scene.flicker(rand(400, 900));
    }
    ambient();
  }, rand(9000, 18000));
})();

/* =========================================================
   CONTROLS
   ========================================================= */
const ppBtn = $('#pp');
function setPaused(p) {
  if (state.phase === 'gate') return;
  state.paused = p;
  body.classList.toggle('paused', p);
  ppBtn.textContent = p ? '▶' : '❚❚';
  ppBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
  if ('speechSynthesis' in window) p ? speechSynthesis.pause() : speechSynthesis.resume();
  clearTimeout(pauseTrap);
  if (p) {
    setTimeout(() => { if (state.paused) whisper('Why did you stop?', 3000); }, 4000);
    // TRAP: stay paused and she fades in behind the pause screen
    pauseTrap = setTimeout(() => {
      if (!state.paused || state.phase !== 'film') return;
      showStill('lady', { pos: '50% 20%', origin: '50% 24%', zoom: 1.25, kb: '30s' });
      body.classList.add('pausetrap');
      audio.hum(true);
    }, 9000);
  } else if (body.classList.contains('pausetrap')) {
    body.classList.remove('pausetrap');
    hideStill();
    audio.hum(false);
    jumpScare();
  }
}
let pauseTrap = 0;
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
    jumpScare();
    setTimeout(() => whisper("Stop rushing. She likes slow readers.", 3200), 1100);
  }
});

/* =========================================================
   HIDDEN TRAPS
   ========================================================= */
// subliminal single frames of her face
function subliminal() {
  if (reduceMotion) return;
  const s = $('#subframe');
  s.style.backgroundImage = `url(assets/img/${Math.random() < 0.4 ? 'skull' : 'lady'}.jpg)`;
  s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
  audio.boom(undefined, 0.35);
}
(function subliminalLoop() {
  setTimeout(() => {
    if (state.phase === 'film' && !state.paused && !document.hidden && Math.random() < 0.55) subliminal();
    subliminalLoop();
  }, rand(25000, 50000));
})();

// lurkers: her face waits in the dark at the edge of the frame.
// you only see it in your flashlight — hold the light on her and she lunges.
const lurker = $('#lurker');
const lurk = { active: false, x: 0, y: 0, lit: 0, count: 0 };
function spawnLurker() {
  if (lurk.active || state.phase !== 'film' || state.paused || state.blackout || lurk.count >= 5) return;
  lurk.active = true; lurk.lit = 0; lurk.count++;
  const side = Math.random() < 0.5 ? 'left' : 'right';
  const w = Math.min(260, innerWidth * 0.22);
  lurk.x = side === 'left' ? w * 0.35 : innerWidth - w * 0.35;
  lurk.y = rand(innerHeight * 0.2, innerHeight * 0.6);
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
    if (lurk.lit > 0.7) {
      lurk.active = false; lurker.className = '';
      jumpScare();
    }
  } else lurk.lit = Math.max(0, lurk.lit - dt * 0.5);
}
addEventListener('keydown', e => {
  if (!state.entered || e.target.matches('input')) return;
  if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); setPaused(!state.paused); }
  if (e.key === 'ArrowRight') { skipFlag = true; }
});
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
});

/* ---------- finale ---------- */
$('#trailer').addEventListener('click', () => {
  jumpScare();
  setTimeout(() => whisper("The trailer isn't ready. But she is.", 3200), 1100);
});
$('#lights').addEventListener('click', () => {
  if (reduceMotion) { whisper('No.', 2000); return; }
  body.classList.add('whiteout');
  setTimeout(() => { body.classList.remove('whiteout'); pageFlicker(1000); whisper('No.', 2200); audio.boom(); }, 2200);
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
const AWAY = ['come back…', "she's waiting.", "don't leave me in the dark", 'I can still see you'];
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
    if (autoPaused) { autoPaused = false; setPaused(false); whisper('You came back.', 2500); }
  }
});

const ctxmsg = $('#ctxmsg');
const CTX = ['There is no escape from Hollowmere.', 'Nice try.', 'She took the menu.', 'Nothing to inspect here. Only her.'];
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
const canvas3d = $('#scene');
const tlFill = $('#tl-fill');
const hudDist = $('#hud-dist');
const refYou = $('.ref-you');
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
  const baseR = isTouch ? 170 : 240;
  const targetR = state.blackout ? 75 + Math.sin(now * 0.04) * 8 + Math.random() * 8 : baseR + jitter;
  state.fr += (targetR - state.fr) * Math.min(1, dt * (state.blackout ? 12 : 3));

  // the film's own clock walks the camera forward
  if (!state.paused) state.film += (state.filmTarget - state.film) * Math.min(1, dt * 0.35);
  const inFilm = state.phase === 'film' || state.phase === 'credits' || state.phase === 'end';
  const dark = state.blackout ? 0.985 : stillEl.classList.contains('show') ? 0.42 : inFilm ? 0.72 : 0.4;
  state.darkTarget += (dark - state.darkTarget) * Math.min(1, dt * 4);

  root.style.setProperty('--fx', state.fx.toFixed(1) + 'px');
  root.style.setProperty('--fy', state.fy.toFixed(1) + 'px');
  root.style.setProperty('--fr', state.fr.toFixed(1) + 'px');
  root.style.setProperty('--dark', state.darkTarget.toFixed(3));
  root.style.setProperty('--burn', state.film.toFixed(3));
  cursor.style.transform = `translate(${state.tx}px, ${state.ty}px)`;
  canvas3d.style.opacity = inFilm ? '1' : '0';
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

  // the reflection copies you… until it doesn't
  if (state.mirrorFollow && refYou) {
    const mx = state.fx / innerWidth - 0.5;
    refYou.style.transform = `translateX(${(-mx * 60).toFixed(1)}px)`;
  }

  if (scene) {
    scene.setProgress(state.film);
    scene.setMouse(state.fx / innerWidth * 2 - 1, state.fy / innerHeight * 2 - 1);
    if (state.filmTarget < 0.99) scene.setTargetDistance(1.6 + 24 * Math.pow(1 - state.film, 1.3));
  }
  if (state.entered) audio.setTension(state.film);
  updateEyes(now);
  updateLurker(dt);

  if (frameN % 2 === 0) {
    grain.style.backgroundImage = grainTiles[(frameN / 2) % 4];
    grain.style.transform = `translate(${(Math.random() * 160) | 0}px, ${(Math.random() * 160) | 0}px)`;
  }

  if (frameN % 8 === 0) {
    const dist = scene ? scene.getDistance() : 1.6 + 24 * Math.pow(1 - state.film, 1.3);
    const close = inFilm && (dist < 2.2 || (state.scareCount > 0 && state.film > 0.95));
    hudDist.textContent = !inFilm ? 'she is far away' : close ? 'she is behind you' : `she is ${dist.toFixed(1)} m away`;
    hudDist.classList.toggle('close', close);
  }
}
requestAnimationFrame(frame);

console.log('%cHOLLOWMERE', 'font:900 40px serif;color:#c1121f;text-shadow:0 0 10px #f00');
console.log('%cYou opened the console. She noticed.', 'font:16px serif;color:#999');
