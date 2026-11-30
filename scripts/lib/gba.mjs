// Renderiza mapas de los juegos de GBA (Rojo Fuego/Verde Hoja, Esmeralda) desde los datos de los
// proyectos pret/pokefirered y pret/pokeemerald (sin dependencias).
import fs from 'node:fs';
import zlib from 'node:zlib';

// ---------- PNG ----------
export function decodeIndexedPng(buf) {
  let pos = 8, w, h, depth, ctype, plte = null, trns = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    pos += len + 12;
  }
  if (ctype !== 3) throw new Error('solo PNG indexados');
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = Math.ceil((w * depth) / 8);
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x > 0 ? px[y * stride + x - 1] : 0, b = y > 0 ? px[(y - 1) * stride + x] : 0, c = x > 0 && y > 0 ? px[(y - 1) * stride + x - 1] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = v & 255;
    }
  }
  const idx = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bit = x * depth, byte = px[y * stride + (bit >> 3)];
    idx[y * w + x] = depth === 8 ? byte : (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
  }
  return { w, h, idx, palette: plte, trns }; // palette: RGB; trns: alfa por índice (si lo hay)
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function encodePng(w, h, rgba) {
  const chunk = (type, data) => { const t = Buffer.from(type); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- Tilesets y mapas ----------
// Tamaño de la parte "primaria" de los tilesets de cada juego (include/fieldmap.h)
export const FRLG = { tiles: 640, metatiles: 640, pals: 7, totalPals: 13 };
export const EMERALD = { tiles: 512, metatiles: 512, pals: 6, totalPals: 13 };
function loadPal(file) {
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n').slice(3);
  return lines.map((l) => l.trim().split(/\s+/).map(Number));
}
function loadTileset(dir, firstPal, palCount) {
  return {
    tiles: decodeIndexedPng(fs.readFileSync(`${dir}/tiles.png`)),
    meta: fs.readFileSync(`${dir}/metatiles.bin`),
    pals: Array.from({ length: palCount }, (_, i) => loadPal(`${dir}/pal${String(firstPal + i).padStart(2, '0')}.pal`)),
  };
}

export function renderMap(mapFile, w, h, primaryDir, secondaryDir, game = FRLG) {
  const NUM_PRIMARY_TILES = game.tiles, NUM_PRIMARY_METATILES = game.metatiles, NUM_PRIMARY_PALS = game.pals;
  const P = loadTileset(primaryDir, 0, NUM_PRIMARY_PALS);
  const S = loadTileset(secondaryDir, NUM_PRIMARY_PALS, game.totalPals - NUM_PRIMARY_PALS);
  const map = fs.readFileSync(mapFile);
  const W = w * 16, H = h * 16;
  const out = new Uint8Array(W * H * 4);
  const tilePx = (set, tile, x, y) => set.tiles.idx[(((tile >> 4) * 8 + y) * set.tiles.w) + (tile & 15) * 8 + x];
  for (let my = 0; my < h; my++) for (let mx = 0; mx < w; mx++) {
    const block = map.readUInt16LE((my * w + mx) * 2);
    const id = block & 0x3ff;
    const set = id < NUM_PRIMARY_METATILES ? P : S;
    const mid = id < NUM_PRIMARY_METATILES ? id : id - NUM_PRIMARY_METATILES;
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 4; i++) {
      const e = set.meta.readUInt16LE(mid * 16 + (layer * 4 + i) * 2);
      const tile = e & 0x3ff, hf = (e >> 10) & 1, vf = (e >> 11) & 1, pal = e >> 12;
      const tset = tile < NUM_PRIMARY_TILES ? P : S;
      const t = tile < NUM_PRIMARY_TILES ? tile : tile - NUM_PRIMARY_TILES;
      const colors = pal < NUM_PRIMARY_PALS ? P.pals[pal] : S.pals[pal - NUM_PRIMARY_PALS];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const c = tilePx(tset, t, hf ? 7 - x : x, vf ? 7 - y : y);
        if (c === 0) continue;
        const X = mx * 16 + (i % 2) * 8 + x, Y = my * 16 + (i >> 1) * 8 + y, o = (Y * W + X) * 4;
        out[o] = colors[c][0]; out[o + 1] = colors[c][1]; out[o + 2] = colors[c][2]; out[o + 3] = 255;
      }
    }
  }
  return { W, H, rgba: out };
}

// Recorta un rectángulo (en píxeles) y escala `scale` veces (para verlo mejor).
export function crop(img, x, y, w, h, scale = 1, bg = null) {
  const out = new Uint8Array(w * scale * h * scale * 4);
  for (let j = 0; j < h * scale; j++) for (let i = 0; i < w * scale; i++) {
    const s = ((y + ((j / scale) | 0)) * img.W + x + ((i / scale) | 0)) * 4, o = (j * w * scale + i) * 4;
    if (img.rgba[s + 3] === 0 && bg) { out.set(bg, o); continue; }
    out.set(img.rgba.subarray(s, s + 4), o);
  }
  return { W: w * scale, H: h * scale, rgba: out };
}
export const savePng = (img, file) => fs.writeFileSync(file, encodePng(img.W, img.H, img.rgba));
