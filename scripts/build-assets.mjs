// Descarga los datos y sprites de Pokémon (gen 1-5) para que la extensión
// funcione sin internet. Uso: node scripts/build-assets.mjs
// Fuentes: PokeAPI/pokeapi (CSV) y PokeAPI/sprites (Black/White animados).
import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_ID = 649;
// Idiomas de PokeAPI (local_language_id) para los nombres de los Pokémon.
const LANGS = { 9: 'en', 7: 'es', 5: 'fr', 6: 'de', 8: 'it' };
const TYPE_FLYING = '3';
// Tipos de PokeAPI (type_id -> nombre), para elegir los Pokémon de cada nivel del modo historia.
const TYPE_NAMES = { 1: 'normal', 2: 'fighting', 3: 'flying', 4: 'poison', 5: 'ground', 6: 'rock', 7: 'bug', 8: 'ghost', 9: 'steel', 10: 'fire', 11: 'water', 12: 'grass', 13: 'electric', 14: 'psychic', 15: 'ice', 16: 'dragon', 17: 'dark', 18: 'fairy' };
const CSV = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const SPRITES =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white';

// El GIF de Black/White de estos voladores los muestra posados; usamos las animaciones de Pokémon Showdown,
// donde van volando con las alas abiertas (miran a la izquierda, como los GIF de B/W).
const FLYING_GIFS = { 12: 'butterfree', 17: 'pidgeotto', 18: 'pidgeot', 267: 'beautifly', 277: 'swellow', 520: 'tranquill', 581: 'swanna' };

const exists = (p) => access(p).then(() => true, () => false);

async function get(url, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (i === tries) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

async function download(url, file) {
  if (await exists(file)) return false;
  await writeFile(file, await get(url));
  return true;
}

async function pool(items, size, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) await fn(items[next++]);
    })
  );
}

async function buildData() {
  const names = (await get(`${CSV}/pokemon_species_names.csv`)).toString().split('\n');
  const types = (await get(`${CSV}/pokemon_types.csv`)).toString().split('\n');
  const sizes = (await get(`${CSV}/pokemon.csv`)).toString().split('\n');

  // pokemon.csv: id,identifier,species_id,height(dm),weight,...  (las formas base tienen id <= 649)
  const heights = new Map();
  for (const line of sizes.slice(1)) {
    const [id, , , height] = line.split(',');
    if (Number(id) <= MAX_ID) heights.set(Number(id), Number(height));
  }

  const byId = new Map();
  for (const line of names.slice(1)) {
    // el nombre no lleva comas; genus sí podría, pero solo usamos las 3 primeras columnas
    const [id, lang, name] = line.split(',');
    const n = Number(id);
    if (!LANGS[lang] || n > MAX_ID) continue;
    if (!byId.has(n)) byId.set(n, { id: n, names: {}, flying: false, h: heights.get(n) }); // h = altura en decímetros
    byId.get(n).names[LANGS[lang]] = name;
  }
  for (const line of types.slice(1).sort((a, b) => Number(a.split(',')[2]) - Number(b.split(',')[2]))) {
    const [id, type] = line.split(',');
    const p = byId.get(Number(id));
    if (!p || !TYPE_NAMES[type]) continue;
    (p.types ??= []).push(TYPE_NAMES[type]); // en orden de slot: el primero es el tipo principal
    if (type === TYPE_FLYING) p.flying = true;
  }

  const list = [...byId.values()].sort((a, b) => a.id - b.id);
  if (list.length !== MAX_ID) throw new Error(`Esperaba ${MAX_ID} Pokémon y hay ${list.length}`);
  await mkdir(join(ROOT, 'data'), { recursive: true });
  await writeFile(join(ROOT, 'data/pokemon.json'), JSON.stringify(list));
  return list;
}

// ---- Animaciones de Pokémon Mystery Dungeon (PMDCollab/SpriteCollab) ----
// Walk = correr (y andar de los obstáculos de suelo). Hover/FlapAround = volar.
const PMD = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';
const FLY_ANIMS = ['Hover']; // si no hay, se usa la de andar
// FlapAround es una animación "dando vueltas" (el bicho gira en todas las direcciones), no sirve
// para ver un vuelo de lado: esos Pokémon usan su GIF de Black/White al volar (fly = null).
// Su "Walk" es solo un montón de tierra (van bajo tierra): usamos Idle, donde se les ve asomar.
const WALK_OVERRIDE = { 50: 'Idle', 51: 'Idle' };

function parseAnims(xml) {
  const anims = {};
  for (const m of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)) {
    const body = m[1];
    const name = body.match(/<Name>(.*?)<\/Name>/)[1];
    const copyOf = body.match(/<CopyOf>(.*?)<\/CopyOf>/)?.[1];
    if (copyOf) {
      anims[name] = { copyOf };
    } else {
      anims[name] = {
        f: name,
        w: Number(body.match(/<FrameWidth>(\d+)</)[1]),
        h: Number(body.match(/<FrameHeight>(\d+)</)[1]),
        d: [...body.matchAll(/<Duration>(\d+)</g)].map((x) => Number(x[1])),
      };
    }
  }
  const resolve = (name) => {
    const a = anims[name];
    return a?.copyOf ? resolve(a.copyOf) : a;
  };
  return { resolve, own: (name) => (anims[name]?.copyOf ? undefined : anims[name]) };
}

async function buildAnimations(list) {
  await mkdir(join(ROOT, 'sprites/pmd'), { recursive: true });
  const anims = {};
  const missing = [];
  let done = 0;
  await pool(list, 12, async ({ id }) => {
    const dir = String(id).padStart(4, '0');
    try {
      const { resolve, own } = parseAnims((await get(`${PMD}/${dir}/AnimData.xml`)).toString());
      const walk = resolve(WALK_OVERRIDE[id] ?? 'Walk');
      // Solo un Hover propio (si es copia de otra animación, no es de vuelo); si no, Walk.
      const hover = FLY_ANIMS.map(own).find(Boolean);
      const fly = hover ?? (own('FlapAround') ? null : walk);
      for (const a of new Set([walk, fly].filter(Boolean))) {
        await download(`${PMD}/${dir}/${a.f}-Anim.png`, join(ROOT, `sprites/pmd/${id}-${a.f}.png`));
      }
      anims[id] = { walk, fly };
    } catch {
      missing.push(id); // sin sprites PMD: el juego usará el GIF de Black/White
    }
    if (++done % 100 === 0) console.log(`  PMD ${done}/${list.length}`);
  });
  await writeFile(join(ROOT, 'data/anim.json'), JSON.stringify(anims));
  console.log(`PMD: ${Object.keys(anims).length} con animación, ${missing.length} sin ella`, missing.join(','));
  return anims;
}

// ---- Fondos de batalla (Pokémon Showdown) ----
const BACKDROPS = ['route', 'meadow', 'forest', 'beach', 'beachshore', 'desert', 'mountain', 'city', 'river', 'earthycave', 'dampcave', 'volcanocave', 'icecave', 'deepsea', 'thunderplains', 'space'];

async function buildBackgrounds() {
  await mkdir(join(ROOT, 'backgrounds'), { recursive: true });
  let fresh = 0;
  for (const name of BACKDROPS) {
    const ext = name === 'space' ? 'jpg' : 'png';
    if (await download(`https://play.pokemonshowdown.com/fx/bg-${name}.${ext}`, join(ROOT, `backgrounds/bg-${name}.${ext}`))) fresh++;
  }
  console.log(`Fondos: ${BACKDROPS.length} (nuevos: ${fresh})`);
}

async function main() {
  await mkdir(join(ROOT, 'sprites/ani'), { recursive: true });
  await mkdir(join(ROOT, 'sprites/static'), { recursive: true });

  const list = await buildData();
  console.log(`data/pokemon.json: ${list.length} Pokémon, ${list.filter((p) => p.flying).length} voladores`);

  let done = 0;
  let fresh = 0;
  await pool(list, 12, async ({ id }) => {
    if (await download(`${SPRITES}/animated/${id}.gif`, join(ROOT, `sprites/ani/${id}.gif`))) fresh++;
    if (await download(`${SPRITES}/${id}.png`, join(ROOT, `sprites/static/${id}.png`))) fresh++;
    if (++done % 100 === 0) console.log(`  ${done}/${list.length}`);
  });
  console.log(`Listo. Archivos nuevos descargados: ${fresh}`);

  for (const [id, name] of Object.entries(FLYING_GIFS)) {
    await writeFile(join(ROOT, `sprites/ani/${id}.gif`), await get(`https://play.pokemonshowdown.com/sprites/ani/${name}.gif`));
  }

  await buildBackgrounds();
  const anims = await buildAnimations(list);
  const flyKinds = {};
  for (const a of Object.values(anims)) flyKinds[a.fly?.f ?? 'GIF'] = (flyKinds[a.fly?.f ?? 'GIF'] || 0) + 1;
  console.log('Animación de vuelo usada:', JSON.stringify(flyKinds));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
