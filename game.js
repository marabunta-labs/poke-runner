'use strict';

// ---------- Constantes ----------
const GROUND = 40;          // alto del suelo (px)
const RUNNER_X = 60;        // posición horizontal del corredor
const GRAVITY = 0.6;        // px/frame²  (a 60 fps)
const JUMP_V = 12.5;        // px/frame
const SPEED_START = 6;
const SPEED_MAX = 13;
const SPEED_ACC = 0.002;
const FLYERS_FROM_SCORE = 120;
// Dificultad del modo Libre; el modo Historia la sustituye por la de cada nivel.
const FREE_DIFF = { speedStart: SPEED_START, speedMax: SPEED_MAX, accel: SPEED_ACC, flyerChance: 0.3, flyersFrom: FLYERS_FROM_SCORE, cluster: 0 };
let diff = FREE_DIFF;
let mode = 'free'; // 'free' | 'story'
const storyOn = () => mode === 'story' && typeof Story !== 'undefined';
const currentBg = () => (storyOn() ? Story.level().bg : settings.bg);
const BG_PARALLAX = 0.25;   // el fondo avanza más lento que el suelo
const DECOR_PARALLAX = 0.6; // la decoración (casas, árboles...) avanza algo más lento que el suelo
const DUCK_RATIO = 0.65;    // al agacharse el corredor es una bola de este alto (relativo a su altura)
const ROLL_SPIN = 0.6;      // 1 = rueda sin deslizar sobre el suelo; menos = gira más tranquilo
const NICK_MAX = 20;
const STORE_KEY = 'pokedino:v1';
const DEFAULTS = {
  runner: 25, runnerRandom: false,
  ground: [74, 331, 43, 100], groundRandom: false,
  fly: [41, 142, 22], flyRandom: false,
  bg: 'route', hi: 0, nicks: {}, ambient: true,
  mode: 'free', story: { unlocked: 1, level: 1, stars: {} },
};

// Fondos de batalla (Pokémon Showdown). 'none' = estilo clásico del dinosaurio.
const BACKGROUNDS = [
  { id: 'none', key: 'bgNone' },
  { id: 'route', key: 'bgRoute', file: 'bg-route.png' },
  { id: 'meadow', key: 'bgMeadow', file: 'bg-meadow.png' },
  { id: 'forest', key: 'bgForest', file: 'bg-forest.png' },
  { id: 'beach', key: 'bgBeach', file: 'bg-beach.png' },
  { id: 'beachshore', key: 'bgBeachshore', file: 'bg-beachshore.png' },
  { id: 'desert', key: 'bgDesert', file: 'bg-desert.png' },
  { id: 'mountain', key: 'bgMountain', file: 'bg-mountain.png' },
  { id: 'city', key: 'bgCity', file: 'bg-city.png' },
  { id: 'river', key: 'bgRiver', file: 'bg-river.png' },
  { id: 'earthycave', key: 'bgEarthycave', file: 'bg-earthycave.png' },
  { id: 'dampcave', key: 'bgDampcave', file: 'bg-dampcave.png' },
  { id: 'volcanocave', key: 'bgVolcanocave', file: 'bg-volcanocave.png' },
  { id: 'icecave', key: 'bgIcecave', file: 'bg-icecave.png' },
  { id: 'deepsea', key: 'bgDeepsea', file: 'bg-deepsea.png' },
  { id: 'thunderplains', key: 'bgThunderplains', file: 'bg-thunderplains.png' },
  { id: 'space', key: 'bgSpace', file: 'bg-space.jpg' },
];

const TABS = {
  runner: { key: 'tabRunner', count: false },
  ground: { key: 'tabGround', count: true },
  fly: { key: 'tabFly', count: true },
  bg: { key: 'tabBg', count: false },
};
const RANDOM_HINT = { runner: 'randomRunner', ground: 'randomGround', fly: 'randomFly' };

const $ = (id) => document.getElementById(id);
const stageEl = $('stage');
const bgEl = $('bg');
const decorEl = $('decor');
const groundEl = $('ground');
const msgEl = $('msg');
const whoEl = $('who');
const nightEl = $('night');
const fxEl = $('fx');
const fxCtx = fxEl.getContext('2d');
const scoreEl = $('score');
const hiEl = $('hi');
const fmt = (n) => String(n).padStart(5, '0');
const aniSrc = (id) => `sprites/ani/${id}.gif`;
const staticSrc = (id) => `sprites/static/${id}.png`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- Idioma (el del navegador) ----------
// Los textos se leen directamente de _locales/<idioma>/messages.json (así no dependen de que el
// navegador haya registrado los idiomas de la extensión). Si falta una frase, se usa la inglesa.
const SUPPORTED_LANGS = ['en', 'es', 'fr', 'de', 'it', 'pt'];
const browserLang = () => {
  // ?lang=xx fuerza un idioma (útil para probar las traducciones)
  const raw =
    new URLSearchParams(location.search).get('lang') ||
    (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage?.()) ||
    navigator.language ||
    'en';
  const base = raw.split(/[-_]/)[0].toLowerCase();
  return SUPPORTED_LANGS.includes(base) ? base : 'en';
};
const UI_LANG = browserLang();
const NAME_LANG = ['es', 'fr', 'de', 'it'].includes(UI_LANG) ? UI_LANG : 'en'; // idiomas con nombres oficiales
let messages = {};
let fallbackMessages = {};
const t = (key, ...subs) => {
  const m = messages[key] ?? fallbackMessages[key];
  if (!m) return key;
  // $NOMBRE$ -> el parámetro que indica m.placeholders.nombre.content ("$1", "$2"...)
  return m.message.replace(/\$([A-Za-z0-9_]+)\$/g, (_, name) => {
    const content = m.placeholders?.[name.toLowerCase()]?.content;
    return subs[content ? Number(content.slice(1)) - 1 : 0] ?? '';
  });
};
async function loadMessages() {
  const read = (lang) => fetch(`_locales/${lang}/messages.json`).then((r) => r.json());
  fallbackMessages = await read('en');
  messages = UI_LANG === 'en' ? fallbackMessages : await read(UI_LANG);
}

function applyI18n() {
  document.documentElement.lang = UI_LANG;
  document.title = t('extName');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const pair of el.dataset.i18nAttr.split(',')) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  });
}
const bgName = (id) => t(BACKGROUNDS.find((b) => b.id === id).key);

// ---------- Datos y ajustes ----------
let pokemon = [];
let anims = {};
let ALL_IDS = [];
let FLY_IDS = [];
// Voladores cuyo sprite de vuelo los muestra posados (no hay otro en Black/White ni en Mystery Dungeon): no salen como voladores.
const PERCHED = new Set([16, 18, 198, 276, 277, 519, 520, 580, 581, 627]);
const byId = new Map();
let settings = structuredClone(DEFAULTS);

const officialName = (id) => byId.get(id).names[NAME_LANG] || byId.get(id).names.en;
const nameOf = (id) => settings.nicks[id] || officialName(id);
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const groundPool = () => (storyOn() ? Story.groundPool() : settings.groundRandom ? ALL_IDS : settings.ground);
const flyPool = () => (storyOn() ? Story.flyPool() : settings.flyRandom ? FLY_IDS : settings.fly);

// Progreso del modo historia (se valida por si el almacenamiento está corrupto).
function loadStory(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stars = {};
  for (const [k, v] of Object.entries(s.stars && typeof s.stars === 'object' ? s.stars : {})) {
    if (Number.isInteger(+k) && +k >= 1 && +k <= 16 && [1, 2, 3].includes(v)) stars[+k] = v;
  }
  const unlocked = Number.isInteger(s.unlocked) ? Math.min(16, Math.max(1, s.unlocked)) : 1;
  const level = Number.isInteger(s.level) ? Math.min(unlocked, Math.max(1, s.level)) : 1;
  return { unlocked, level, stars };
}

function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { /* ajustes corruptos: usar defaults */ }
  const valid = (id) => byId.has(id);
  const list = (arr, fallback) => {
    const ok = Array.isArray(arr) ? arr.filter(valid) : [];
    return ok.length ? ok : fallback;
  };
  const nicks = {};
  if (saved.nicks && typeof saved.nicks === 'object') {
    for (const [k, v] of Object.entries(saved.nicks)) {
      if (valid(Number(k)) && typeof v === 'string' && v.trim()) nicks[Number(k)] = v.trim().slice(0, NICK_MAX);
    }
  }
  settings = {
    runner: valid(saved.runner) ? saved.runner : DEFAULTS.runner,
    runnerRandom: saved.runnerRandom === true,
    ground: list(saved.ground, DEFAULTS.ground),
    groundRandom: saved.groundRandom === true,
    fly: Array.isArray(saved.fly) ? saved.fly.filter(valid) : DEFAULTS.fly, // puede estar vacío
    flyRandom: saved.flyRandom === true,
    bg: BACKGROUNDS.some((b) => b.id === saved.bg) ? saved.bg : DEFAULTS.bg,
    hi: Number.isFinite(saved.hi) ? saved.hi : 0,
    nicks,
    ambient: saved.ambient !== false,
    mode: saved.mode === 'story' ? 'story' : 'free',
    story: loadStory(saved.story),
  };
}
const saveSettings = () => localStorage.setItem(STORE_KEY, JSON.stringify(settings));

// ---------- Sprites ----------
// Las animaciones vienen de Pokémon Mystery Dungeon (hojas de sprites con 8 direcciones):
//   walk = andar/correr, fly = volar (Hover si existe).
// Si un Pokémon no la tiene, se usa su GIF de Black/White. Todo es DOM (<div>/<img>).
const GIF_FACES_RIGHT = new Set([16]); // GIF de Black/White que miran a la derecha (Pidgey)
const RIGHT_ROW = 2;
const LEFT_ROW = 6;
const specs = new Map();      // "id:kind" -> spec | null (ya cargado)
const loading = new Map();    // "id:kind" -> Promise

const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

// Caja mínima que contiene al Pokémon en todos los fotogramas (filas derecha e izquierda).
function measure(img, a) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const row of [RIGHT_ROW, LEFT_ROW]) {
    const { data, width } = ctx.getImageData(0, row * a.h, a.d.length * a.w, a.h);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] === 0) continue;
      const p = (i - 3) / 4;
      const fx = (p % width) % a.w;
      const fy = Math.floor(p / width);
      if (fx < x0) x0 = fx;
      if (fx > x1) x1 = fx;
      if (fy < y0) y0 = fy;
      if (fy > y1) y1 = fy;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

async function buildSpec(id, kind) {
  const a = anims[id]?.[kind];
  if (a) {
    const src = `sprites/pmd/${id}-${a.f}.png`;
    const img = await loadImage(src);
    const bbox = img && measure(img, a);
    if (bbox) return { pmd: true, src, sheetW: img.naturalWidth, sheetH: img.naturalHeight, fw: a.w, fh: a.h, d: a.d, bbox };
  }
  const img = await loadImage(aniSrc(id));
  return img ? { pmd: false, id, src: aniSrc(id), bbox: { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } } : null;
}

function ensureSprite(id, kind) {
  const key = `${id}:${kind}`;
  if (!loading.has(key)) loading.set(key, buildSpec(id, kind).then((s) => (specs.set(key, s), s)));
  return loading.get(key);
}
const getSpec = (id, kind) => specs.get(`${id}:${kind}`);

// Precarga algunos de la lista (el resto se carga al salir; así "Todos" no carga 649 hojas de golpe).
const sample = (arr, n) => (arr.length <= n ? arr : [...arr].sort(() => Math.random() - 0.5).slice(0, n));
const preloadSelection = () => {
  sample(settings.ground, 12).forEach((id) => ensureSprite(id, 'walk'));
  sample(settings.fly, 12).forEach((id) => ensureSprite(id, 'fly'));
};

// Altura en pantalla según la altura real del Pokémon (escala suave para que los gigantes
// no se salgan del juego pero sigan siendo claramente más grandes que los pequeños).
// Diglett (0,2 m) ≈ 26 px · Pikachu (0,4 m) ≈ 33 px · Charizard (1,7 m) ≈ 50 px · Onix (8,8 m) ≈ 90 px
const realHeightPx = (id) => 44 * Math.pow(Math.max(byId.get(id).h, 1) / 10, 0.33);
const SIZE = {
  runner: { min: 40, max: 90 },
  ground: { min: 30, max: 80 },
  fly: { min: 30, max: 80 },
};
const MAX_SPRITE_W = 120; // los muy largos (Onix, Wailord...) se acotan para que se puedan saltar

// Duración media de un fotograma (ticks de 1/60 s) -> velocidad de reproducción que lo deja en `target` ticks.
const rateFor = (spec, target, lo, hi) => {
  const avg = spec.d.reduce((a, b) => a + b, 0) / spec.d.length;
  return Math.min(hi, Math.max(lo, avg / target));
};

// Crea el elemento del sprite con la altura de pantalla `height` (acotada a [min, max]).
function makeSprite(spec, dir, { height, min, max }) {
  const { bbox } = spec;
  let s = Math.min(max, Math.max(min, height)) / bbox.h;
  if (bbox.w * s > MAX_SPRITE_W) s = MAX_SPRITE_W / bbox.w;
  const w = Math.round(bbox.w * s);
  const h = Math.round(bbox.h * s);

  let el;
  let anim = null;
  let flip = false;
  if (spec.pmd) {
    const y = -((dir === 'right' ? RIGHT_ROW : LEFT_ROW) * spec.fh + bbox.y) * s;
    const at = (i) => `${-(bbox.x + i * spec.fw) * s}px ${y}px`;
    el = document.createElement('div');
    el.style.backgroundImage = `url(${spec.src})`;
    el.style.backgroundSize = `${spec.sheetW * s}px ${spec.sheetH * s}px`;
    el.style.backgroundPosition = at(0);
    const total = spec.d.reduce((a, b) => a + b, 0);
    let acc = 0;
    const frames = spec.d.map((dur, i) => {
      const f = { backgroundPosition: at(i), offset: acc / total, easing: 'steps(1, end)' };
      acc += dur;
      return f;
    });
    frames.push({ backgroundPosition: at(0), offset: 1 });
    anim = el.animate(frames, { duration: (total / 60) * 1000, iterations: Infinity }); // 1 tick = 1/60 s
  } else {
    el = new Image();
    el.src = spec.src;
    el.alt = '';
    el.draggable = false;
    flip = (dir === 'right') === !GIF_FACES_RIGHT.has(spec.id); // los GIF suelen mirar a la izquierda
  }
  el.className = 'sprite';
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  return { el, w, h, anim, flip };
}

// ---------- Estado del juego ----------
let W = stageEl.clientWidth;
let state = 'idle'; // idle | running | dead
let speed, dist, score, y, vy, ducking, nextGap, diedAt;
let obstacles = [];
let runner = { el: null, w: 60, h: 64, anim: null, flip: false };
let currentRunnerId = null;
let runnerUsed = false;  // ¿ya se ha jugado una partida con el Pokémon que se ve? (para el modo aleatorio)
let starting = false;
let last = performance.now();
let runnerToken = 0;

const dialogOpen = () => $('settings').open || $('rename').open || $('levels').open;

async function setRunner(id) {
  const token = ++runnerToken;
  const flier = Boolean(byId.get(id).flying);
  const [spec, airSpec] = await Promise.all([ensureSprite(id, 'walk'), flier ? ensureSprite(id, 'fly') : null]);
  if (token !== runnerToken || !spec) return;
  runner.el?.remove();
  runner.air?.el.remove();
  runner = makeSprite(spec, 'right', { height: realHeightPx(id), ...SIZE.runner });
  runner.anim?.pause(); // se anima solo al correr
  runner.rate = spec.pmd ? rateFor(spec, 9, 0.5, 1.5) : 1;
  runner.el.classList.add('runner');
  stageEl.appendChild(runner.el);
  // Los voladores siguen batiendo las alas al saltar: con su animación de vuelo si es distinta a la
  // de andar (runner.air), o con la misma de andar si ya es un vuelo (runner.flier).
  runner.flier = flier;
  runner.air = null;
  if (flier && airSpec && airSpec.src !== spec.src) {
    runner.air = makeSprite(airSpec, 'right', { height: runner.h, min: runner.h, max: runner.h });
    runner.air.rate = airSpec.pmd ? rateFor(airSpec, 9, 0.5, 1.5) : 1;
    runner.air.el.classList.add('runner');
    runner.air.el.style.display = 'none';
    stageEl.appendChild(runner.air.el);
  }
  currentRunnerId = id;
  updateWho();
}
const randomRunnerId = () => pick(ALL_IDS);
const pickRunnerId = () => (settings.runnerRandom ? randomRunnerId() : settings.runner);
const updateWho = () => { whoEl.textContent = currentRunnerId ? nameOf(currentRunnerId) : ''; };

// ---------- Fondo ----------
let bgPeriod = 0;
let bgToken = 0;

// Color del suelo: el tono más frecuente de la franja inferior del fondo, un poco más oscuro.
function groundColor(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const rows = 8;
  const { data } = ctx.getImageData(0, canvas.height - rows, canvas.width, rows);
  const buckets = new Map(); // color cuantizado -> [suma r, g, b, nº]
  for (let i = 0; i < data.length; i += 4) {
    const key = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4);
    const b = buckets.get(key) ?? [0, 0, 0, 0];
    b[0] += data[i]; b[1] += data[i + 1]; b[2] += data[i + 2]; b[3]++;
    buckets.set(key, b);
  }
  const [r, g, b, n] = [...buckets.values()].sort((a, c) => c[3] - a[3])[0];
  const dark = (v) => Math.round((v / n) * 0.8);
  return `rgb(${dark(r)}, ${dark(g)}, ${dark(b)})`;
}

// ---------- Decoración del fondo (casas, árboles, Centro Pokémon...) ----------
let decor = [];

function addDecor(x) {
  const kinds = DECOR_THEMES[currentBg()];
  if (!kinds) return null;
  const spec = decorSpec(pick(kinds));
  const el = document.createElement('div');
  el.style.width = `${spec.w}px`;
  el.style.height = `${spec.h}px`;
  el.style.backgroundImage = spec.url;
  decorEl.appendChild(el);
  const d = { el, x, w: spec.w, gap: 60 + Math.random() * 260 };
  decor.push(d);
  return d;
}

function clearDecor() {
  decor.forEach((d) => d.el.remove());
  decor = [];
}

function fillDecor() {
  clearDecor();
  let x = Math.random() * 120;
  while (x < W + 200) {
    const d = addDecor(x);
    if (!d) return;
    x += d.w + d.gap;
  }
}

function moveDecor(dx) {
  if (!decor.length) return;
  for (const d of decor) d.x -= dx;
  while (decor.length && decor[0].x < -decor[0].w - 5) decor.shift().el.remove();
  const tail = decor[decor.length - 1];
  if (!tail || tail.x + tail.w + tail.gap < W + 20) addDecor(tail ? tail.x + tail.w + tail.gap : W + 20);
}

async function applyBg() {
  const token = ++bgToken;
  const def = BACKGROUNDS.find((b) => b.id === currentBg());
  bgEl.replaceChildren();
  clearDecor();
  bgPeriod = 0;
  bgEl.style.transform = '';
  stageEl.classList.toggle('has-bg', Boolean(def.file));
  if (!def.file) return;

  const img = await loadImage(`backgrounds/${def.file}`);
  if (token !== bgToken || !img) return;
  stageEl.style.setProperty('--ground-color', groundColor(img));
  // Se repite en espejo (normal, espejo, normal...) para que no se vea la unión al desplazarse.
  const h = bgEl.clientHeight;
  const tileW = Math.round((h * img.naturalWidth) / img.naturalHeight);
  const count = Math.ceil(stageEl.clientWidth / tileW) + 3;
  const tiles = Array.from({ length: count }, (_, i) => {
    const tile = new Image();
    tile.src = img.src;
    tile.alt = '';
    tile.draggable = false;
    tile.style.width = `${tileW}px`;
    tile.style.height = `${h}px`;
    if (i % 2) tile.style.transform = 'scaleX(-1)';
    return tile;
  });
  bgEl.replaceChildren(...tiles);
  bgPeriod = tileW * 2;
  fillDecor();
}

// ---------- Día, noche y lluvia ----------
// Todo depende de la puntuación (como en el juego original, donde la noche llega por puntos):
// un ciclo de día y noche cada CYCLE puntos y dos temporadas de lluvia (la segunda, tormenta).
const CYCLE = 1400;
const smooth = (x) => x * x * (3 - 2 * x);
const ramp = (x, a, b) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
const bump = (x, a1, a2, b1, b2) => ramp(x, a1, a2) * (1 - ramp(x, b1, b2));
function ambientAt(sc) {
  const c = sc % CYCLE;
  const r = sc % 2200;
  return {
    dark: bump(c, 560, 700, 1000, 1150),
    rain: Math.max(bump(r, 250, 330, 700, 800), 0.85 * bump(r, 1500, 1580, 1900, 2000)),
  };
}

const MAX_DROPS = 240;
const drops = Array.from({ length: MAX_DROPS }, () => ({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.6 }));
let flash = 0;

function resizeFx() {
  fxEl.width = stageEl.clientWidth;
  fxEl.height = stageEl.clientHeight;
}

function drawAmbient(f) {
  const { dark, rain } = settings.ambient ? (storyOn() ? Story.ambient(score) : ambientAt(score)) : { dark: 0, rain: 0 };
  const scene = stageEl.classList.contains('has-bg');
  nightEl.style.opacity = scene ? String(dark * 0.62 + rain * 0.2) : '0';
  stageEl.classList.toggle('dark', !scene && dark > 0.5);

  const w = fxEl.width;
  const h = fxEl.height;
  fxCtx.clearRect(0, 0, w, h);
  if (rain > 0.03) {
    const n = Math.round(MAX_DROPS * rain);
    const nightRain = scene || dark > 0.5;
    fxCtx.strokeStyle = nightRain ? 'rgba(200, 220, 255, 0.55)' : 'rgba(110, 130, 160, 0.6)';
    fxCtx.lineWidth = 1;
    fxCtx.beginPath();
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      d.y += (d.v * 14 * f) / h;
      if (d.y > 1) { d.y = -0.05; d.x = Math.random(); }
      const x = Math.round(d.x * w - d.y * 40); // algo inclinada
      const y = Math.round(d.y * h);
      fxCtx.moveTo(x, y);
      fxCtx.lineTo(x - 3, y + 10);
    }
    fxCtx.stroke();
    if (rain > 0.6 && Math.random() < 0.0012 * f) flash = 1; // relámpago en la tormenta
  }
  if (flash > 0.02) {
    fxCtx.fillStyle = `rgba(255, 255, 255, ${flash * 0.45})`;
    fxCtx.fillRect(0, 0, w, h);
    flash *= Math.pow(0.9, f);
  }
}

// ---------- Partida ----------
function clearObstacles() {
  obstacles.forEach((o) => o.el.remove());
  obstacles = [];
}

function resetRun() {
  clearObstacles();
  speed = diff.speedStart; dist = 0; score = 0; y = 0; vy = 0; ducking = false; nextGap = 0;
  scoreEl.textContent = fmt(0);
}

// Vuelve a la pantalla de inicio (al cambiar algún ajuste).
function showIdle() {
  state = 'idle';
  runnerUsed = false;
  resetRun();
  if (storyOn()) Story.onIdle();
  msgEl.textContent = storyOn() ? Story.introText() : t('msgStart');
}

async function start() {
  if (starting) return;
  // En modo aleatorio, cada partida (menos la primera tras elegir) es con un Pokémon distinto.
  if (settings.runnerRandom && runnerUsed) {
    starting = true;
    await setRunner(randomRunnerId());
    starting = false;
  }
  runnerUsed = true;
  W = stageEl.clientWidth;
  resetRun();
  if (storyOn()) Story.begin();
  state = 'running';
  msgEl.textContent = '';
}

function die() {
  state = 'dead';
  diedAt = performance.now();
  if (storyOn()) {
    Story.onDeath();
  } else if (score > settings.hi) {
    settings.hi = score;
    saveSettings();
    hiEl.textContent = fmt(settings.hi);
  }
  msgEl.textContent = t('msgOver');
}

function press() {
  if (state === 'idle') start();
  else if (state === 'dead') {
    if (performance.now() - diedAt > 400) {
      if (storyOn() && Story.won) Story.advance();
      else start();
    }
  }
  else if (y === 0 && vy === 0) vy = JUMP_V;
}

// ---------- Obstáculos ----------
// Altura del volador "medio": su caja queda justo por encima de la bola del corredor (se pasa
// agachado) y por debajo de su cabeza (de pie choca), sea cual sea el tamaño de ambos.
const midFlyerY = (runnerH, flyerH) =>
  Math.max(4, Math.min(Math.round(runnerH * DUCK_RATIO) + 2, Math.round(runnerH * 0.85 - flyerH * 0.15) - 2));

// Crea un obstáculo (volador o de suelo) en x; devuelve null si su sprite aún se está cargando.
function spawnObstacle(flying, x) {
  const id = pick(flying ? flyPool() : groundPool());
  const kind = flying ? 'fly' : 'walk';
  const spec = getSpec(id, kind);
  if (!spec) { ensureSprite(id, kind); return null; } // aún cargando: se reintenta en el siguiente frame

  const sprite = makeSprite(spec, 'left', { height: realHeightPx(id), ...(flying ? SIZE.fly : SIZE.ground) });
  // Más lentos que el corredor para que se aprecie la animación.
  if (sprite.anim) sprite.anim.playbackRate = flying ? rateFor(spec, 9, 0.5, 1.4) : rateFor(spec, 12, 0.4, 1.2);
  // Dos alturas de volador: bajo (se salta) y medio (hay que agacharse).
  const oy = flying ? pick([8, midFlyerY(runner.h, sprite.h)]) : 0;
  stageEl.appendChild(sprite.el);

  const o = { el: sprite.el, x, y: oy, w: sprite.w, h: sprite.h, flip: sprite.flip };
  obstacles.push(o);
  return o;
}

function trySpawn() {
  if (storyOn() && Story.blockSpawns()) return;
  const flyers = flyPool();
  const flying = flyers.length > 0 && score >= diff.flyersFrom && Math.random() < diff.flyerChance;
  const o = spawnObstacle(flying, W + 10);
  if (!o) return;
  let tail = o;
  // En niveles difíciles a veces vienen dos de suelo pegados (hay que saltar los dos de una vez).
  if (!flying && Math.random() < diff.cluster) tail = spawnObstacle(false, o.x + o.w + 6) ?? o;
  nextGap = (runner.w + tail.w) * 0.5 + speed * 30 * (1 + Math.random() * 0.8) + 40;
}

// ---------- Colisiones ----------
// Las cajas son más estrechas que el sprite (y con tope en los muy largos) para que sea justo.
function runnerBox() {
  const hw = Math.min(runner.w * 0.3, 30);
  const cx = RUNNER_X + runner.w / 2;
  return {
    l: cx - hw,
    r: cx + hw,
    b: y + runner.h * 0.05,
    t: y + runner.h * (ducking && y === 0 ? DUCK_RATIO : 0.85),
  };
}
const obstacleBox = (o) => {
  if (o.exact) return { l: o.x + 2, r: o.x + o.w - 2, b: o.y + 2, t: o.y + o.h - 2 }; // proyectiles del jefe
  const hw = Math.min(o.w * 0.3, 36);
  const cx = o.x + o.w / 2;
  return { l: cx - hw, r: cx + hw, b: o.y + o.h * 0.15, t: o.y + o.h * 0.85 };
};
const overlaps = (a, b) => a.l < b.r && a.r > b.l && a.b < b.t && a.t > b.b;

// ---------- Bucle ----------
function update(f) {
  speed = Math.min(diff.speedMax, speed + diff.accel * f);
  dist += speed * f;
  if (!(storyOn() && Story.freezeScore())) score = Math.floor(dist * 0.025);
  if (storyOn()) Story.update(f);

  if (y > 0 || vy > 0) {
    y += vy * f;
    vy -= GRAVITY * (ducking ? 3 : 1) * f; // agacharse en el aire = caída rápida
    if (y <= 0) { y = 0; vy = 0; }
  }

  moveDecor(speed * f * DECOR_PARALLAX);

  const tail = obstacles[obstacles.length - 1];
  if (!tail || tail.x + tail.w + nextGap < W) trySpawn();

  for (const o of obstacles) o.x -= (o.v ?? speed) * f;
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (obstacles[i].x < -obstacles[i].w - 10) obstacles.splice(i, 1)[0].el.remove();
  }

  const rb = runnerBox();
  if (obstacles.some((o) => overlaps(rb, obstacleBox(o)))) die();
}

// Transformación del corredor (el origen del elemento es el centro de su base).
// Rodando: se encoge para caber en una bola de diámetro DUCK_RATIO·alto (la misma altura que su
// hitbox agachado), apoyada en el suelo, y gira sobre su centro según lo que avanza el suelo.
function runnerTransform(r, x, yy, rolling, travelled) {
  const sx = r.flip ? -1 : 1;
  if (!rolling) return `translate(${x}px, ${-yy}px) scale(${sx}, 1)`;
  const d = r.h * DUCK_RATIO;
  const s = Math.min(0.85, d / Math.max(r.w, r.h));
  const spin = ((travelled * 360) / (Math.PI * d)) * ROLL_SPIN;
  // Si no es redondo (serpientes, ballenas...), el centro sube y baja según el ángulo, como la
  // elipse que lo envuelve, para que siempre toque el suelo sin hundirse ni quedarse flotando.
  const rad = (spin * Math.PI) / 180;
  const a = (r.w * s) / 2;
  const b = (r.h * s) / 2;
  const lift = Math.hypot(a * Math.sin(rad), b * Math.cos(rad));
  return (
    `translate(${x}px, ${-yy}px) translate(0, ${-lift}px) rotate(${spin}deg) ` +
    `translate(0, ${b}px) scale(${sx * s}, ${s})`
  );
}

// El corredor "corre" solo mientras pisa el suelo; en el aire, parado o con un menú abierto se congela
// (salvo los voladores, que siguen batiendo las alas).
function syncRunnerAnim() {
  const active = state === 'running' && !dialogOpen();
  const run = (a, rate, on) => {
    if (on) {
      a.playbackRate = rate;
      if (a.playState !== 'running') a.play();
    } else if (a.playState === 'running') {
      a.pause();
    }
  };
  const a = runner.anim;
  if (a) {
    const grounded = y === 0 && !ducking;
    const flapping = runner.flier && !runner.air && y > 0; // vuela con su propia animación de andar
    run(a, (runner.rate * speed) / SPEED_START, active && (grounded || flapping));
    if (ducking && y === 0) a.currentTime = 0; // en la bola, siempre el primer fotograma (postura neutra)
  }
  if (runner.air?.anim) run(runner.air.anim, (runner.air.rate * speed) / SPEED_START, active && y > 0);
}

function render(f = 1) {
  if (runner.el) {
    // En el aire, los voladores con animación de vuelo propia cambian a ella.
    const useAir = Boolean(runner.air) && y > 0;
    runner.el.style.display = useAir ? 'none' : '';
    if (runner.air) runner.air.el.style.display = useAir ? '' : 'none';
    const shown = useAir ? runner.air : runner;
    shown.el.style.transform = runnerTransform(shown, RUNNER_X, y, ducking && y === 0, dist);
  }
  for (const o of obstacles) o.el.style.transform = `translate(${o.x}px, ${-o.y}px)${o.flip ? ' scale(-1, 1)' : ''}`;
  for (const d of decor) d.el.style.transform = `translateX(${d.x}px)`;
  groundEl.style.setProperty('--scroll', `${-dist}px`);
  if (bgPeriod) bgEl.style.transform = `translateX(${-((dist * BG_PARALLAX) % bgPeriod)}px)`;
  scoreEl.textContent = fmt(score);
  if (storyOn()) Story.render();
  drawAmbient(f);
  syncRunnerAnim();
}

function tick(now) {
  requestAnimationFrame(tick);
  const f = Math.min((now - last) / (1000 / 60), 3);
  last = now;
  if (state === 'running' && !dialogOpen()) update(f);
  render(f);
}

// ---------- Entrada ----------
const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
const DUCK_KEYS = ['ArrowDown', 'KeyS'];

addEventListener('keydown', (e) => {
  if (dialogOpen()) return;
  if (JUMP_KEYS.includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) press();
  } else if (DUCK_KEYS.includes(e.code)) {
    e.preventDefault();
    ducking = true;
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space' && !dialogOpen()) e.preventDefault(); // evita "clic" en el botón con foco
  if (DUCK_KEYS.includes(e.code)) ducking = false;
});
stageEl.addEventListener('pointerdown', press);
addEventListener('resize', () => { W = stageEl.clientWidth; resizeFx(); applyBg(); });

// ---------- Barra de ajustes y diálogo ----------
const settingsDlg = $('settings');
const renameDlg = $('rename');
const tabsEl = $('tabs');
const gridEl = $('grid');
const chipsEl = $('chips');
const summaryEl = $('summary');
const toolbarEl = $('toolbar');
const randomRowEl = $('random-row');
const randomBtn = $('random');
const randomHintEl = $('random-hint');
const searchEl = $('search');
const onlyFlyingEl = $('only-flying');
const onlyFlyingLabel = $('only-flying-label');
const listButtons = $('list-buttons');
const selectAllBtn = $('select-all');
const selectNoneBtn = $('select-none');
const ambientLabel = $('ambient-label');
const ambientEl = $('ambient');

let tab = 'runner';
let query = '';

const diceLabel = () => `🎲 ${t('random')}`;

function renderBar() {
  $('bar-runner').textContent = settings.runnerRandom ? diceLabel() : nameOf(settings.runner);
  $('bar-ground').textContent = settings.groundRandom ? diceLabel() : String(settings.ground.length);
  $('bar-fly').textContent = settings.flyRandom ? diceLabel() : String(settings.fly.length);
  $('bar-bg').textContent = bgName(settings.bg);
}

const isSelected = (tb, id) => {
  if (tb === 'runner') return settings.runner === id;
  if (tb === 'bg') return settings.bg === id;
  return settings[tb].includes(id);
};

function renderTabs() {
  tabsEl.replaceChildren(
    ...Object.entries(TABS).filter(([key]) => !storyOn() || key === 'runner').map(([key, { key: msg, count }]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.role = 'tab';
      b.dataset.tab = key;
      b.setAttribute('aria-selected', String(key === tab));
      b.textContent = count ? `${t(msg)} (${settings[key].length})` : t(msg);
      return b;
    })
  );
}

function renderRandom() {
  const hasRandom = tab !== 'bg';
  randomRowEl.hidden = !hasRandom;
  toolbarEl.hidden = tab === 'bg';
  ambientLabel.hidden = tab !== 'bg';
  ambientEl.checked = settings.ambient;
  listButtons.hidden = tab === 'runner';
  selectNoneBtn.hidden = tab === 'ground'; // en el suelo siempre tiene que quedar alguno
  onlyFlyingLabel.hidden = tab !== 'fly';
  const on = hasRandom && settings[`${tab}Random`];
  gridEl.classList.toggle('dim', on);
  if (!hasRandom) return;
  randomBtn.setAttribute('aria-pressed', String(on));
  randomHintEl.textContent = t(RANDOM_HINT[tab]);
}

function renderSummary() {
  chipsEl.replaceChildren();
  if (tab === 'runner') {
    summaryEl.textContent = t('summaryRunner', nameOf(settings.runner));
    return;
  }
  if (tab === 'bg') {
    summaryEl.textContent = t('summaryBg', bgName(settings.bg));
    return;
  }
  const ids = settings[tab];
  summaryEl.textContent = ids.length ? t('summaryMulti') : t('summaryNoFly');
  chipsEl.replaceChildren(
    ...ids.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.id = id;
      b.title = t('removeChip', nameOf(id));
      const img = document.createElement('img');
      img.src = staticSrc(id);
      img.alt = '';
      b.append(img, nameOf(id));
      return b;
    })
  );
}

function pokemonCard(p) {
  const wrap = document.createElement('div');
  wrap.className = 'cardwrap';
  wrap.dataset.id = p.id;

  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'card';
  b.dataset.id = p.id;
  b.setAttribute('aria-pressed', String(isSelected(tab, p.id)));
  const img = document.createElement('img');
  img.src = staticSrc(p.id);
  img.alt = '';
  img.loading = 'lazy';
  const name = document.createElement('span');
  name.className = 'pname';
  name.textContent = nameOf(p.id);
  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = `#${String(p.id).padStart(3, '0')}`;
  b.append(img, name, num);

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'edit';
  edit.dataset.edit = p.id;
  edit.textContent = '✎';
  edit.title = edit.ariaLabel = t('editName', nameOf(p.id));

  wrap.append(b, edit);
  return wrap;
}

function backgroundCard(bg) {
  const wrap = document.createElement('div');
  wrap.className = 'cardwrap';
  const b = document.createElement('button');
  b.type = 'button';
  b.className = bg.file ? 'card bgcard' : 'card bgcard blank';
  b.dataset.id = bg.id;
  b.setAttribute('aria-pressed', String(isSelected('bg', bg.id)));
  const img = document.createElement('img');
  if (bg.file) img.src = `backgrounds/${bg.file}`;
  img.alt = '';
  img.loading = 'lazy';
  const name = document.createElement('span');
  name.textContent = t(bg.key);
  b.append(img, name);
  wrap.append(b);
  return wrap;
}

// Pokémon que se ven ahora en la lista (según el buscador y el filtro de voladores).
function visiblePokemon() {
  const q = fold(query.trim());
  const onlyFlying = tab === 'fly' && onlyFlyingEl.checked;
  return pokemon.filter(
    (p) =>
      (!onlyFlying || p.flying) &&
      (!q || String(p.id) === q || fold(`${nameOf(p.id)} ${Object.values(p.names).join(' ')}`).includes(q))
  );
}

function renderGrid() {
  gridEl.classList.toggle('bgs', tab === 'bg');
  if (tab === 'bg') {
    gridEl.replaceChildren(...BACKGROUNDS.map(backgroundCard));
    return;
  }
  const items = visiblePokemon();
  selectAllBtn.textContent = `${t('all')} (${items.length})`;
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = t('noResults');
    gridEl.replaceChildren(empty);
    return;
  }
  gridEl.replaceChildren(...items.map(pokemonCard));
}

function renderPicker() {
  renderTabs();
  renderRandom();
  renderSummary();
  renderGrid();
}

// Tras un cambio de selección: actualiza todo sin repintar la lista (se conserva el scroll).
function refreshSelection() {
  renderBar();
  renderTabs();
  renderRandom();
  renderSummary();
  gridEl.querySelectorAll('.card').forEach((c) => {
    const id = tab === 'bg' ? c.dataset.id : Number(c.dataset.id);
    c.setAttribute('aria-pressed', String(isSelected(tab, id)));
  });
}

function refreshNames() {
  gridEl.querySelectorAll('.cardwrap[data-id]').forEach((w) => {
    const id = Number(w.dataset.id);
    const label = t('editName', nameOf(id));
    w.querySelector('.pname').textContent = nameOf(id);
    const edit = w.querySelector('.edit');
    edit.title = edit.ariaLabel = label;
  });
  renderBar();
  renderSummary();
  updateWho();
}

function openSettings(which) {
  tab = storyOn() ? 'runner' : which; // en la historia solo se elige quién corre
  query = '';
  searchEl.value = '';
  ducking = false;
  renderPicker();
  settingsDlg.showModal();
}

function select(id) {
  if (tab === 'bg') {
    settings.bg = id;
    applyBg();
    saveSettings();
    refreshSelection();
    return;
  }
  if (tab === 'runner') {
    settings.runner = id;
    settings.runnerRandom = false;
    setRunner(id);
  } else {
    const list = settings[tab];
    const i = list.indexOf(id);
    if (i >= 0) {
      if (tab === 'ground' && list.length === 1) return; // siempre tiene que quedar uno
      list.splice(i, 1);
    } else {
      list.push(id);
    }
    settings[`${tab}Random`] = false; // elegir uno a mano desactiva el modo aleatorio
  }
  saveSettings();
  preloadSelection();
  showIdle(); // cambiar la selección reinicia la partida
  refreshSelection();
}

// Marca todos los Pokémon que se ven en la lista (o ninguno).
function setList(ids) {
  settings[tab] = ids;
  settings[`${tab}Random`] = false;
  saveSettings();
  preloadSelection();
  showIdle();
  refreshSelection();
}
const selectAll = () => setList([...new Set([...settings[tab], ...visiblePokemon().map((p) => p.id)])]);

function toggleRandom() {
  const key = `${tab}Random`;
  settings[key] = !settings[key];
  if (tab === 'runner') setRunner(pickRunnerId());
  saveSettings();
  showIdle();
  refreshSelection();
}

// ---------- Apodos ----------
let renameId = null;

function openRename(id) {
  renameId = id;
  $('rename-title').textContent = t('editName', nameOf(id));
  $('rename-hint').textContent = t('renameHint', officialName(id));
  const input = $('rename-input');
  input.value = settings.nicks[id] || '';
  input.placeholder = officialName(id);
  renameDlg.showModal();
  input.select();
}

$('rename-form').addEventListener('submit', () => {
  const value = $('rename-input').value.trim().slice(0, NICK_MAX);
  if (value && value !== officialName(renameId)) settings.nicks[renameId] = value;
  else delete settings.nicks[renameId];
  saveSettings();
  refreshNames();
});
$('rename-cancel').addEventListener('click', () => renameDlg.close());

// ---------- Eventos de la interfaz ----------
$('bar').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) openSettings(b.dataset.tab);
});
$('close').addEventListener('click', () => settingsDlg.close());
for (const dlg of [settingsDlg, renameDlg]) dlg.addEventListener('close', () => document.activeElement?.blur());

tabsEl.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  renderPicker();
});
randomBtn.addEventListener('click', toggleRandom);
selectAllBtn.addEventListener('click', selectAll);
selectNoneBtn.addEventListener('click', () => { if (tab === 'fly') setList([]); });
ambientEl.addEventListener('change', () => { settings.ambient = ambientEl.checked; saveSettings(); });
gridEl.addEventListener('click', (e) => {
  const edit = e.target.closest('.edit');
  if (edit) { openRename(Number(edit.dataset.edit)); return; }
  const c = e.target.closest('.card');
  if (c) select(tab === 'bg' ? c.dataset.id : Number(c.dataset.id));
});
chipsEl.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) select(Number(chip.dataset.id));
});
searchEl.addEventListener('input', () => { query = searchEl.value; renderGrid(); });
onlyFlyingEl.addEventListener('change', renderGrid);

// ---------- Aviso de "sin conexión" ----------
// Devuelve true si la página se abrió por un fallo de conexión (entonces siempre se juega en modo Libre).
function setupOffline() {
  const from = new URLSearchParams(location.search).get('from');
  let target;
  try {
    target = new URL(from);
    if (!['http:', 'https:'].includes(target.protocol)) return false;
  } catch { return false; }

  const go = () => { location.href = target.href; };
  $('offline-text').textContent = t('offlineText', target.host);
  $('offline').hidden = false;
  $('retry').addEventListener('click', go);
  addEventListener('online', go);
  return true;
}

// ---------- Inicio ----------
async function init() {
  const [list, animData, decorSizes] = await Promise.all([
    fetch('data/pokemon.json').then((r) => r.json()),
    fetch('data/anim.json').then((r) => r.json()),
    fetch('data/decor.json').then((r) => r.json()),
    loadMessages(),
  ]);
  applyI18n();
  Object.assign(DECOR_SIZES, decorSizes);
  pokemon = list;
  anims = animData;
  pokemon.forEach((p) => byId.set(p.id, p));
  ALL_IDS = pokemon.map((p) => p.id);
  FLY_IDS = pokemon.filter((p) => p.flying && !PERCHED.has(p.id)).map((p) => p.id);

  loadSettings();
  hiEl.textContent = fmt(settings.hi);
  const offline = setupOffline();
  mode = !offline && settings.mode === 'story' ? 'story' : 'free';
  if (typeof Story !== 'undefined') Story.init();
  resizeFx();
  renderBar();
  preloadSelection();
  showIdle();
  requestAnimationFrame(tick);
  setRunner(pickRunnerId());
  applyBg();
}

init();
