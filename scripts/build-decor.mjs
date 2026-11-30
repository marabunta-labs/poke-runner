// Extrae la decoración (casas, Centro Pokémon, Tienda, árboles, sombrillas, rocas...) de los mapas
// reales de Pokémon Rojo Fuego / Verde Hoja y Esmeralda. Descarga los datos de los proyectos
// pret/pokefirered y pret/pokeemerald, dibuja los mapas tal y como se ven en el juego y recorta cada
// pieza, quitando el suelo que la rodea.
// Uso: node scripts/build-decor.mjs   (genera decor/*.png y data/decor.json)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMap, encodePng, FRLG, EMERALD } from './lib/gba.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(os.tmpdir(), 'pokedino-decomp');

// Juegos: repositorio, tamaño de la parte primaria de los tilesets y paletas de cada parte.
const GAMES = {
  frlg: { repo: 'pret/pokefirered', cfg: FRLG, primaryPals: [0, 1, 2, 3, 4, 5, 6], secondaryPals: [7, 8, 9, 10, 11, 12] },
  emerald: { repo: 'pret/pokeemerald', cfg: EMERALD, primaryPals: [0, 1, 2, 3, 4, 5], secondaryPals: [6, 7, 8, 9, 10, 11, 12] },
};

// Mapa -> [juego, ancho, alto (en metatiles), tileset secundario]
const MAPS = {
  PalletTown: ['frlg', 24, 20, 'pallet_town'],
  ViridianCity: ['frlg', 48, 40, 'viridian_city'],
  Route109: ['emerald', 40, 63, 'slateport'],
  Route111: ['emerald', 40, 140, 'mauville'],
  MtChimney: ['emerald', 40, 47, 'lavaridge'],
  GraniteCave_B1F: ['emerald', 32, 26, 'cave'],
  MauvilleCity: ['emerald', 40, 20, 'mauville'],
  MossdeepCity: ['emerald', 80, 40, 'mossdeep'],
};

// Piezas: nombre -> [mapa, x, y, ancho, alto, opciones] en píxeles del mapa (16 = 1 metatile).
// opciones.main: solo se queda con el elemento más grande (edificios); opciones.pad: margen extra
// permitido alrededor del rectángulo (tejados que sobresalen); opciones.freq: ignora como suelo los
// colores poco frecuentes del borde (por si asoma un objeto vecino).
export const PIECES = {
  // Rojo Fuego / Verde Hoja
  houseRed: ['PalletTown', 80, 48, 80, 80, { main: true, pad: 6 }],
  lab: ['PalletTown', 208, 144, 112, 80, { main: true, pad: 6 }],
  fence: ['PalletTown', 80, 176, 64, 16],
  flowers: ['PalletTown', 80, 192, 64, 32],
  signWood: ['PalletTown', 80, 224, 16, 16],
  pokecenter: ['ViridianCity', 384, 352, 80, 80, { main: true, pad: 6 }],
  pokemart: ['ViridianCity', 544, 256, 64, 64, { main: true, pad: 6 }],
  houseGreen: ['ViridianCity', 384, 128, 80, 80, { main: true, pad: 6 }],
  houseGreen2: ['ViridianCity', 384, 240, 80, 80, { main: true, pad: 6 }],
  pine: ['ViridianCity', 192, 368, 32, 48, { main: true, pad: 4 }],
  bush: ['ViridianCity', 304, 112, 16, 16, { main: true }],
  signGray: ['ViridianCity', 320, 256, 16, 16, { main: true }],
  // Esmeralda
  parasolRed: ['Route109', 144, 96, 32, 48, { main: true, pad: 4, freq: 0.04 }],
  parasolBlue: ['Route109', 288, 64, 32, 48, { main: true, pad: 4, freq: 0.04 }],
  parasolGreen: ['Route109', 208, 224, 32, 48, { main: true, pad: 4, freq: 0.04 }],
  beachChairs: ['Route109', 224, 144, 32, 32, { main: true, freq: 0.04 }],
  towel: ['Route109', 144, 144, 16, 48, { main: true, freq: 0.04 }],
  seashore: ['Route109', 160, 32, 80, 64, { main: true, pad: 6, freq: 0.04 }],
  rockCone: ['Route111', 176, 720, 32, 32, { main: true, pad: 2, freq: 0.04 }],
  rockCone2: ['Route111', 288, 672, 32, 32, { main: true, pad: 2, freq: 0.04 }],
  caveRock: ['GraniteCave_B1F', 336, 64, 16, 16, { main: true, freq: 0.04 }],
  caveRocks: ['GraniteCave_B1F', 336, 192, 32, 16, { main: true, freq: 0.04 }],
  ashPine: ['MtChimney', 128, 432, 16, 32, { main: true, pad: 4, freq: 0.04 }],
  cableStation: ['MtChimney', 224, 512, 96, 80, { main: true, pad: 6, freq: 0.04 }],
  mauGym: ['MauvilleCity', 80, 16, 96, 80, { main: true, pad: 2, freq: 0.04 }],
  mauGameCorner: ['MauvilleCity', 80, 160, 112, 80, { main: true, pad: 2, freq: 0.04 }],
  mauHouse: ['MauvilleCity', 288, 176, 64, 64, { main: true, pad: 2, freq: 0.04 }],
  spaceCenter: ['MossdeepCity', 960, 32, 160, 224, { main: true, pad: 6, freq: 0.02 }],
  roundTree: ['MossdeepCity', 672, 192, 48, 48, { main: true, pad: 4, freq: 0.04 }],
  hoennHouse: ['MossdeepCity', 288, 112, 64, 64, { main: true, pad: 6, freq: 0.04 }],
  hoennCenter: ['MossdeepCity', 432, 208, 64, 64, { main: true, pad: 6, freq: 0.04 }],
  hoennMart: ['MossdeepCity', 576, 240, 64, 64, { main: true, pad: 6, freq: 0.04 }],
};

async function get(url) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === 3) throw e;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}
async function cached(game, rel, out) {
  const file = path.join(CACHE, game, out);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await get(`https://raw.githubusercontent.com/${GAMES[game].repo}/master/${rel}`));
  }
}

async function fetchTileset(game, dir, name, pals) {
  await cached(game, `data/tilesets/${dir}/tiles.png`, `${name}/tiles.png`);
  await cached(game, `data/tilesets/${dir}/metatiles.bin`, `${name}/metatiles.bin`);
  for (const p of pals) {
    const n = String(p).padStart(2, '0');
    await cached(game, `data/tilesets/${dir}/palettes/${n}.pal`, `${name}/pal${n}.pal`);
  }
}

async function fetchData() {
  for (const [game, g] of Object.entries(GAMES)) await fetchTileset(game, 'primary/general', 'general', g.primaryPals);
  for (const [m, [game, , , sec]] of Object.entries(MAPS)) {
    await fetchTileset(game, `secondary/${sec}`, sec, GAMES[game].secondaryPals);
    await cached(game, `data/layouts/${m}/map.bin`, `maps/${m}.bin`);
  }
}

const same = (a, b, i, j) => a[i] === b[j] && a[i + 1] === b[j + 1] && a[i + 2] === b[j + 2];

// Recorta una pieza y quita el suelo: se parte de un recorte con 1 metatile de margen (solo suelo)
// y se borra todo lo conectado al borde que tenga los colores del suelo.
function extract(img, x, y, w, h, { main = false, pad = 0, freq = 0 } = {}) {
  const M = 16;
  const x0 = Math.max(0, x - M), y0 = Math.max(0, y - M);
  const x1 = Math.min(img.W, x + w + M), y1 = Math.min(img.H, y + h + M);
  const W = x1 - x0, H = y1 - y0;
  const px = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) px.set(img.rgba.subarray(((y0 + j) * img.W + x0) * 4, ((y0 + j) * img.W + x1) * 4), j * W * 4);

  const key = (i) => (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
  // Colores del suelo: los más frecuentes en el borde del recorte (así un objeto vecino que asome
  // por el margen no se confunde con el suelo).
  const counts = new Map();
  let ringTotal = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (i < 2 || j < 2 || i >= W - 2 || j >= H - 2) {
      const o = (j * W + i) * 4;
      if (px[o + 3]) { counts.set(key(o), (counts.get(key(o)) ?? 0) + 1); ringTotal++; }
    }
  }
  // freq = 0: todos los colores del borde; freq > 0: solo los que ocupan esa fracción del borde.
  const ground = new Set([...counts].filter(([, n]) => n >= Math.max(1, ringTotal * freq)).map(([k]) => k));
  const seen = new Uint8Array(W * H);
  const stack = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (i === 0 || j === 0 || i === W - 1 || j === H - 1) stack.push(j * W + i);
  while (stack.length) {
    const p = stack.pop();
    if (seen[p]) continue;
    seen[p] = 1;
    const o = p * 4;
    if (px[o + 3] && !ground.has(key(o))) continue;
    px[o + 3] = 0;
    const i = p % W, j = (p / W) | 0;
    if (i > 0) stack.push(p - 1);
    if (i < W - 1) stack.push(p + 1);
    if (j > 0) stack.push(p - W);
    if (j < H - 1) stack.push(p + W);
  }
  // quita los restos pequeños de suelo (matas de hierba...) y, en edificios, todo lo que no sea el edificio
  const comp = new Int32Array(W * H).fill(-1);
  const sizes = [];
  for (let start = 0; start < W * H; start++) {
    if (comp[start] >= 0 || !px[start * 4 + 3]) continue;
    const id = sizes.length;
    let n = 0;
    const st = [start];
    comp[start] = id;
    while (st.length) {
      const p = st.pop();
      n++;
      const i = p % W, j = (p / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const q = nj * W + ni;
        if (comp[q] < 0 && px[q * 4 + 3]) { comp[q] = id; st.push(q); }
      }
    }
    sizes.push(n);
  }
  const biggest = sizes.indexOf(Math.max(...sizes));
  const minSize = 14;
  // rectángulo permitido (en coordenadas del recorte)
  const rx0 = x - x0 - pad, ry0 = y - y0 - pad, rx1 = x - x0 + w + pad, ry1 = y - y0 + h + pad;
  for (let p = 0; p < W * H; p++) {
    if (!px[p * 4 + 3]) continue;
    const i = p % W, j = (p / W) | 0;
    const drop = (main ? comp[p] !== biggest : sizes[comp[p]] < minSize) || i < rx0 || j < ry0 || i >= rx1 || j >= ry1;
    if (drop) px[p * 4 + 3] = 0;
  }

  // ajusta el recorte a lo que queda
  let a = W, b = H, c = -1, d = -1;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (px[(j * W + i) * 4 + 3]) { a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); d = Math.max(d, j); }
  if (c < 0) throw new Error('pieza vacía');
  const ow = c - a + 1, oh = d - b + 1;
  const out = new Uint8Array(ow * oh * 4);
  for (let j = 0; j < oh; j++) out.set(px.subarray(((b + j) * W + a) * 4, ((b + j) * W + a + ow) * 4), j * ow * 4);
  return { w: ow, h: oh, rgba: out };
}

await fetchData();
const maps = Object.fromEntries(
  Object.entries(MAPS).map(([name, [game, w, h, sec]]) => [
    name,
    renderMap(path.join(CACHE, game, `maps/${name}.bin`), w, h, path.join(CACHE, game, 'general'), path.join(CACHE, game, sec), GAMES[game].cfg),
  ])
);
fs.mkdirSync(path.join(ROOT, 'decor'), { recursive: true });
const sizes = {};
for (const [name, [map, x, y, w, h, opts]] of Object.entries(PIECES)) {
  try {
    const p = extract(maps[map], x, y, w, h, opts);
    fs.writeFileSync(path.join(ROOT, `decor/${name}.png`), encodePng(p.w, p.h, p.rgba));
    sizes[name] = { w: p.w, h: p.h };
  } catch (e) {
    console.warn(`  (se omite ${name}: ${e.message})`);
  }
}
fs.writeFileSync(path.join(ROOT, 'data/decor.json'), JSON.stringify(sizes));
console.log(`${Object.keys(sizes).length} piezas en decor/`, JSON.stringify(sizes));
