'use strict';

// Modo Historia: 16 niveles ordenados (uno por fondo). En cada uno salen Pokémon de los tipos del
// escenario, la dificultad sube, hay que llegar a una puntuación y, al lograrlo, aparece un legendario
// que lanza ataques: si esquivas los suficientes, lo vences y se desbloquea el siguiente nivel.
// Usa funciones y variables de game.js (se llaman siempre en tiempo de ejecución, nunca al cargar).

const LEGENDARY = new Set([
  144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494,
  638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649,
]);

// Color de los ataques del jefe según su tipo principal.
const TYPE_COLORS = {
  normal: '#a8a77a', fighting: '#c22e28', flying: '#a98ff3', poison: '#a33ea1', ground: '#e2bf65', rock: '#b6a136',
  bug: '#a6b91a', ghost: '#735797', steel: '#b7b7ce', fire: '#ee8130', water: '#6390f0', grass: '#7ac74c',
  electric: '#f7d02c', psychic: '#f95587', ice: '#96d9d6', dragon: '#6f35fc', dark: '#705746', fairy: '#d685ad',
};

// ambient: 'auto' (día, noche y lluvia según la puntuación), 'clear' (siempre despejado) o { dark, rain } fijo.
const LEVELS = [
  { bg: 'route', types: ['normal', 'flying'], boss: 144, ambient: 'auto' },                    // Kanto: Articuno
  { bg: 'meadow', types: ['grass', 'bug'], boss: 640, ambient: 'auto' },                      // Teselia: Virizion
  { bg: 'forest', types: ['bug', 'poison', 'grass'], boss: 251, ambient: 'auto' },            // Johto: Celebi
  { bg: 'river', types: ['water'], boss: 245, ambient: 'auto' },                              // Johto: Suicune
  { bg: 'beach', types: ['water', 'flying'], boss: 380, ambient: 'clear' },                   // Hoenn: Latias
  { bg: 'beachshore', types: ['water', 'rock'], boss: 382, ambient: 'auto' },                 // Hoenn: Kyogre
  { bg: 'city', types: ['normal', 'electric'], boss: 151, ambient: 'auto' },                  // Kanto: Mew
  { bg: 'thunderplains', types: ['electric'], boss: 145, ambient: { dark: 0.25, rain: 0.9 } }, // Kanto: Zapdos
  { bg: 'desert', types: ['ground', 'rock'], boss: 645, ambient: 'clear' },                   // Teselia: Landorus
  { bg: 'mountain', types: ['rock', 'fighting'], boss: 639, ambient: 'auto' },                // Teselia: Terrakion
  { bg: 'earthycave', types: ['rock', 'ground'], boss: 377, ambient: { dark: 0.35, rain: 0 } }, // Hoenn: Regirock
  { bg: 'dampcave', types: ['poison', 'water', 'rock'], boss: 481, ambient: { dark: 0.45, rain: 0 } }, // Sinnoh: Mesprit
  { bg: 'icecave', types: ['ice'], boss: 378, ambient: { dark: 0.2, rain: 0 } },              // Hoenn: Regice
  { bg: 'volcanocave', types: ['fire', 'rock'], boss: 485, ambient: { dark: 0.35, rain: 0 } }, // Sinnoh: Heatran
  { bg: 'deepsea', types: ['water', 'dragon'], boss: 249, ambient: { dark: 0.5, rain: 0 } },  // Johto: Lugia
  { bg: 'space', types: ['psychic', 'ghost', 'dragon'], boss: 493, ambient: { dark: 0.55, rain: 0 } }, // Sinnoh: Arceus
];

const Story = (() => {
  const st = {
    level: 1, goal: 300, phase: 'run', // run | clearing | bossLoad | bossIn | fight | finishing | defeat
    deaths: 0, won: false, checkpoint: false,
    dodged: 0, fired: 0, need: 0, pending: [], clock: 0, cooldown: 0, timer: 0, boss: null, frames: 0,
  };
  const goalOf = (n) => 300 + 100 * (n - 1);
  const needOf = (n) => 8 + n;                 // ataques que hay que esquivar para vencer al jefe
  const worldSpeed = (n) => 8 + 0.15 * n;      // velocidad del escenario durante el combate
  const difficultyOf = (n) => ({
    speedStart: 6 + 0.2 * (n - 1),
    speedMax: 11 + 0.25 * (n - 1),
    accel: 0.002 + 0.00008 * (n - 1),
    flyerChance: Math.min(0.5, 0.2 + 0.02 * n),
    flyersFrom: Math.max(40, 130 - 6 * n),
    cluster: Math.min(0.4, 0.02 * (n - 1)),
  });
  const lv = () => LEVELS[st.level - 1];
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  // ---------- Pokémon de cada nivel ----------
  const pools = new Map();
  function poolsOf(n) {
    if (!pools.has(n)) {
      const base = pokemon.filter((p) => !LEGENDARY.has(p.id) && p.types.some((tp) => LEVELS[n - 1].types.includes(tp)));
      let ground = base.filter((p) => !p.flying).map((p) => p.id);
      if (ground.length < 6) ground = base.map((p) => p.id);
      let fly = base.filter((p) => p.flying && !PERCHED.has(p.id)).map((p) => p.id);
      if (fly.length < 3) fly = pokemon.filter((p) => p.flying && !PERCHED.has(p.id) && !LEGENDARY.has(p.id)).map((p) => p.id);
      pools.set(n, { ground, fly });
    }
    return pools.get(n);
  }

  // ---------- Elementos de la interfaz ----------
  // Se enlazan en init() (este archivo se carga antes que game.js).
  let goalEl, bossEl, bossNameEl, bossHpEl, levelsDlg, levelsGrid;
  let goalText = '';

  function clearBoss() {
    st.boss?.el.remove();
    st.boss = null;
    bossEl.hidden = true;
  }

  function applyModeUi() {
    const on = storyOn();
    document.body.classList.toggle('story-mode', on);
    document.querySelectorAll('.modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    goalEl.hidden = !on;
    if (!on) bossEl.hidden = true;
  }

  function updateBar() {
    $('bar-level').textContent = `${st.level}/16`;
  }

  // Prepara el nivel n (dificultad, Pokémon, jefe) sin tocar el estado de la partida.
  function prepareLevel(n) {
    st.level = n;
    st.goal = goalOf(n);
    st.need = needOf(n);
    diff = difficultyOf(n);
    const p = poolsOf(n);
    sample(p.ground, 10).forEach((id) => ensureSprite(id, 'walk'));
    sample(p.fly, 6).forEach((id) => ensureSprite(id, 'fly'));
    const boss = byId.get(lv().boss);
    ensureSprite(boss.id, boss.flying ? 'fly' : 'walk');
    updateBar();
    renderLevels();
  }

  function selectLevel(n) {
    prepareLevel(n);
    settings.story.level = n;
    saveSettings();
    applyBg();
    showIdle();
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    settings.mode = m;
    saveSettings();
    clearBoss();
    if (m === 'story') prepareLevel(settings.story.level);
    else diff = FREE_DIFF;
    applyModeUi();
    applyBg();
    showIdle();
  }

  // ---------- Mapa de niveles ----------
  function renderLevels() {
    levelsGrid.replaceChildren(
      ...LEVELS.map((l, i) => {
        const n = i + 1;
        const locked = n > settings.story.unlocked;
        const done = settings.story.stars[n] || 0;
        const bg = BACKGROUNDS.find((b) => b.id === l.bg);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'levelcard';
        b.dataset.level = n;
        b.setAttribute('aria-disabled', String(locked));
        b.setAttribute('aria-pressed', String(n === st.level));
        if (bg.file) b.style.setProperty('--bg-img', `url("backgrounds/${bg.file}")`);
        const title = document.createElement('strong');
        title.textContent = t('levelName', n, bgName(l.bg));
        const boss = document.createElement('span');
        boss.className = 'levelboss';
        const icon = document.createElement('img');
        icon.src = staticSrc(l.boss);
        icon.alt = '';
        boss.append(icon, t('levelBoss', nameOf(l.boss)));
        const goal = document.createElement('span');
        goal.textContent = t('levelGoal', goalOf(n));
        const status = document.createElement('span');
        status.className = 'levelstars';
        status.textContent = locked ? `🔒 ${t('levelLocked')}` : stars(done);
        b.append(title, boss, goal, status);
        return b;
      })
    );
  }

  // ---------- Combate contra el legendario ----------
  async function enterBoss() {
    st.phase = 'bossLoad';
    const n = st.level;
    diff = { ...difficultyOf(n), accel: 0, speedMax: worldSpeed(n) };
    speed = worldSpeed(n);
    const id = lv().boss;
    const p = byId.get(id);
    const spec = await ensureSprite(id, p.flying ? 'fly' : 'walk');
    if (st.phase !== 'bossLoad' || !spec) return; // se reinició mientras cargaba
    const sprite = makeSprite(spec, 'left', { height: 118, min: 118, max: 118 });
    sprite.el.classList.add('boss-sprite');
    stageEl.appendChild(sprite.el);
    st.boss = { ...sprite, x: W + 20, color: TYPE_COLORS[p.types[0]] ?? '#ddd' };
    bossNameEl.textContent = nameOf(id);
    bossHpEl.style.width = '100%';
    bossEl.hidden = false;
    msgEl.textContent = t('bossAppears', nameOf(id));
    st.timer = 110;
    st.phase = 'bossIn';
  }

  // Un patrón de ataques: lista de { t (fotogramas desde el inicio), k (tipo de ataque) }.
  function patternFor(n) {
    const kinds = ['low', 'mid'];
    if (n >= 3) kinds.push('pair');
    if (n >= 6) kinds.push('beam');
    if (n >= 9) kinds.push('triple');
    if (n >= 12) kinds.push('burst');
    const sep = Math.max(26, 38 - n); // fotogramas entre ataques de un combo
    const kind = pick(kinds);
    if (kind === 'pair') {
      const [a, b] = Math.random() < 0.5 ? ['low', 'mid'] : ['mid', 'low'];
      return [{ t: 0, k: a }, { t: sep, k: b }];
    }
    if (kind === 'triple') return [{ t: 0, k: 'low' }, { t: sep, k: 'mid' }, { t: sep * 2, k: 'low' }];
    if (kind === 'burst') {
      const k = pick(['low', 'mid']);
      return [{ t: 0, k }, { t: 10, k }, { t: 20, k }];
    }
    return [{ t: 0, k: kind }];
  }

  function fire(k) {
    const boss = st.boss;
    const beam = k === 'beam';
    const w = beam ? 70 : 24;
    const h = beam ? 16 : 24;
    const el = document.createElement('div');
    el.className = beam ? 'sprite proj beam' : 'sprite proj';
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.setProperty('--c', boss.color);
    stageEl.appendChild(el);
    const oy = k === 'low' ? 6 : k === 'mid' ? midFlyerY(runner.h, h) : 0;
    obstacles.push({ el, x: boss.x + 6, y: oy, w, h, flip: false, proj: true, exact: true, v: worldSpeed(st.level) * 1.35 });
    st.fired++;
  }

  function hurtBoss() {
    st.dodged++;
    bossHpEl.style.width = `${Math.max(0, 100 - (st.dodged / st.need) * 100)}%`;
    if (st.boss) {
      st.boss.el.classList.add('hit');
      setTimeout(() => st.boss?.el.classList.remove('hit'), 140);
    }
  }

  function win() {
    const earned = st.deaths === 0 ? 3 : st.deaths <= 2 ? 2 : 1;
    const prev = settings.story.stars[st.level] || 0;
    settings.story.stars[st.level] = Math.max(prev, earned);
    if (st.level < 16) settings.story.unlocked = Math.max(settings.story.unlocked, st.level + 1);
    saveSettings();
    st.won = true;
    st.checkpoint = false;
    state = 'dead';
    diedAt = performance.now();
    msgEl.textContent = st.level < 16 ? t('msgLevelClear', stars(earned)) : t('msgStoryDone', stars(earned));
    renderLevels();
  }

  return {
    get won() { return st.won; },
    get phase() { return st.phase; },
    get progress() { return { dodged: st.dodged, need: st.need, deaths: st.deaths, goal: st.goal, n: st.level }; },
    level: lv,

    init() {
      goalEl = $('goal');
      bossEl = $('boss');
      bossNameEl = $('boss-name');
      bossHpEl = $('boss-hp');
      levelsDlg = $('levels');
      levelsGrid = $('levels-grid');
      // Botones de modo, nivel y mapa
      document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
      $('levels-btn').addEventListener('click', () => { renderLevels(); levelsDlg.showModal(); });
      $('levels-close').addEventListener('click', () => levelsDlg.close());
      levelsDlg.addEventListener('close', () => document.activeElement?.blur());
      levelsGrid.addEventListener('click', (e) => {
        const card = e.target.closest('.levelcard');
        if (!card || card.getAttribute('aria-disabled') === 'true') return;
        levelsDlg.close();
        selectLevel(Number(card.dataset.level));
      });
      st.level = settings.story.level;
      if (storyOn()) prepareLevel(st.level);
      applyModeUi();
      updateBar();
    },

    groundPool: () => poolsOf(st.level).ground,
    flyPool: () => poolsOf(st.level).fly,
    blockSpawns: () => st.phase !== 'run',
    freezeScore: () => st.phase !== 'run',

    ambient(sc) {
      const a = lv().ambient;
      if (a === 'clear') return { dark: 0, rain: 0 };
      return a === 'auto' ? ambientAt(sc) : { dark: a.dark, rain: a.rain };
    },

    introText: () => t('msgStoryStart', st.level, bgName(lv().bg), st.goal),

    // Se llama al volver a la pantalla de inicio (cambio de nivel, de ajustes o de modo).
    onIdle() {
      clearBoss();
      st.phase = 'run';
      st.deaths = 0;
      st.won = false;
      st.checkpoint = false;
      st.pending = [];
    },

    // Se llama al empezar cada intento (después de reiniciar la partida).
    begin() {
      clearBoss();
      st.won = false;
      st.dodged = 0;
      st.fired = 0;
      st.pending = [];
      st.clock = 0;
      st.cooldown = 30;
      diff = difficultyOf(st.level);
      if (st.checkpoint) {
        // Si caíste contra el jefe, reintentas directamente el combate.
        score = st.goal;
        dist = st.goal / 0.025;
        enterBoss();
      } else {
        st.phase = 'run';
      }
    },

    onDeath() {
      st.deaths++;
      st.checkpoint = st.phase !== 'run';
      st.pending = [];
      bossEl.hidden = true;
      st.boss?.el.remove();
      st.boss = null;
    },

    advance() {
      selectLevel(Math.min(16, st.level + (st.level < 16 ? 1 : 0)));
    },

    update(f) {
      st.frames += f;
      switch (st.phase) {
        case 'run':
          if (score >= st.goal) st.phase = 'clearing';
          break;
        case 'clearing':
          if (obstacles.length === 0) enterBoss(); // cuando se ha ido el último obstáculo
          break;
        case 'bossIn': {
          const b = st.boss;
          const target = W - b.w - 14;
          if (b.x > target) b.x = Math.max(target, b.x - 5 * f);
          st.timer -= f;
          if (st.timer <= 0 && b.x <= target) {
            st.phase = 'fight';
            msgEl.textContent = '';
            st.cooldown = 30;
          }
          break;
        }
        case 'fight': {
          st.clock += f;
          while (st.pending.length && st.pending[0].t <= st.clock) fire(st.pending.shift().k);
          if (!st.pending.length) {
            st.cooldown -= f;
            if (st.cooldown <= 0) {
              if (st.fired >= st.need) { st.phase = 'finishing'; break; }
              const n = st.level;
              st.pending = patternFor(n).slice(0, st.need - st.fired);
              st.clock = 0;
              st.cooldown = Math.max(34, 74 - 2 * n) + Math.random() * 22; // pausa tras el último ataque
            }
          }
          break;
        }
        case 'finishing':
          if (!obstacles.some((o) => o.proj)) {
            st.phase = 'defeat';
            st.timer = 80;
            if (st.boss) st.boss.el.style.opacity = '0';
          }
          break;
        case 'defeat':
          st.timer -= f;
          if (st.timer <= 0) win();
          break;
        default:
      }
      // Cada ataque que pasa de largo sin darte cuenta como esquivado y le quita vida al jefe.
      for (const o of obstacles) {
        if (o.proj && !o.counted && o.x + o.w < RUNNER_X + 6) {
          o.counted = true;
          hurtBoss();
        }
      }
    },

    render() {
      const text = `${t('levelName', st.level, bgName(lv().bg))} · ${Math.min(score, st.goal)}/${st.goal}`;
      if (text !== goalText) { goalText = text; goalEl.textContent = text; }
      const b = st.boss;
      if (b) {
        const lift = st.phase === 'defeat' ? (80 - st.timer) * 1.2 : 0;
        const by = 14 + Math.sin(st.frames * 0.06) * 8 + lift;
        b.el.style.transform = `translate(${b.x}px, ${-by}px)${b.flip ? ' scale(-1, 1)' : ''}`;
      }
    },
  };
})();
