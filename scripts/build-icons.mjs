// Genera los iconos de la extensión (16, 32, 48 y 128 px) a partir del sprite descargado de Pikachu:
// recorta el sprite a su contenido y lo escala para que llene el icono.
// Uso: node scripts/build-icons.mjs   (necesita haber ejecutado antes build-assets.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeIndexedPng, encodePng } from './lib/gba.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = decodeIndexedPng(fs.readFileSync(path.join(ROOT, 'sprites/static/25.png')));

// RGBA del sprite (la paleta indexada + su transparencia)
const alphaOf = (i) => (src.trns && i < src.trns.length ? src.trns[i] : 255);
const rgba = new Uint8Array(src.w * src.h * 4);
for (let i = 0; i < src.w * src.h; i++) {
  const k = src.idx[i];
  rgba.set([src.palette[k * 3], src.palette[k * 3 + 1], src.palette[k * 3 + 2], alphaOf(k)], i * 4);
}

// Caja que contiene los píxeles visibles
let x0 = src.w, y0 = src.h, x1 = -1, y1 = -1;
for (let y = 0; y < src.h; y++) {
  for (let x = 0; x < src.w; x++) {
    if (rgba[(y * src.w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
}
const bw = x1 - x0 + 1;
const bh = y1 - y0 + 1;

// Escala "size" píxeles de lado: ampliando se repiten píxeles (nítido); reduciendo se promedia el área.
function render(size) {
  const pad = Math.round(size * 0.04);
  const scale = (size - 2 * pad) / Math.max(bw, bh); // destino por píxel de origen
  const dw = Math.round(bw * scale), dh = Math.round(bh * scale);
  const ox = Math.floor((size - dw) / 2), oy = Math.floor((size - dh) / 2);
  const out = new Uint8Array(size * size * 4);
  for (let j = 0; j < dh; j++) {
    for (let i = 0; i < dw; i++) {
      // rango de origen que cubre este píxel de destino
      const sx0 = x0 + i / scale, sx1 = x0 + (i + 1) / scale, sy0 = y0 + j / scale, sy1 = y0 + (j + 1) / scale;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      const ix0 = Math.floor(sx0), ix1 = Math.max(ix0, Math.ceil(sx1) - 1), iy0 = Math.floor(sy0), iy1 = Math.max(iy0, Math.ceil(sy1) - 1);
      for (let y = iy0; y <= iy1; y++) {
        for (let x = ix0; x <= ix1; x++) {
          const o = (y * src.w + x) * 4, al = rgba[o + 3];
          r += rgba[o] * al; g += rgba[o + 1] * al; b += rgba[o + 2] * al; a += al; n++;
        }
      }
      const d = ((oy + j) * size + ox + i) * 4;
      if (a > 0) out.set([Math.round(r / a), Math.round(g / a), Math.round(b / a), Math.round(a / n)], d);
    }
  }
  return out;
}

fs.mkdirSync(path.join(ROOT, 'icons'), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  fs.writeFileSync(path.join(ROOT, `icons/icon${size}.png`), encodePng(size, size, render(size)));
}
console.log('Iconos generados: 16, 32, 48 y 128 px');
