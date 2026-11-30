'use strict';

// Decoración de los fondos: piezas recortadas de los mapas reales de Pokémon Rojo Fuego / Verde
// Hoja y Esmeralda (casas, Centro Pokémon, Tienda, árboles, sombrillas, rocas...).
// Se generan con scripts/build-decor.mjs.
const DECOR_MAX_H = 200;  // alto máximo en pantalla de una pieza
const DECOR_SIZES = {};   // nombre -> { w, h } en píxeles originales; se rellena desde data/decor.json

// Qué sale en cada fondo (las repeticiones hacen más frecuente a esa pieza).
// Los fondos que no aparecen aquí no llevan decoración (no hay pieza real que encaje).
const DECOR_THEMES = {
  route: ['pine', 'pine', 'roundTree', 'signWood', 'fence', 'bush', 'flowers', 'houseRed'],
  meadow: ['roundTree', 'pine', 'flowers', 'flowers', 'houseGreen', 'houseRed', 'fence', 'bush', 'hoennHouse'],
  forest: ['pine', 'pine', 'pine', 'roundTree', 'bush', 'signWood'],
  city: ['pokecenter', 'pokemart', 'houseRed', 'houseGreen', 'houseGreen2', 'lab', 'signGray', 'pine', 'fence', 'hoennCenter', 'hoennMart', 'hoennHouse'],
  river: ['pine', 'roundTree', 'bush', 'fence', 'signWood', 'flowers'],
  mountain: ['pine', 'pine', 'signWood', 'fence', 'rockCone'],
  beach: ['parasolRed', 'parasolBlue', 'parasolGreen', 'beachChairs', 'towel', 'seashore'],
  beachshore: ['parasolRed', 'parasolGreen', 'beachChairs', 'towel', 'seashore'],
  desert: ['rockCone', 'rockCone2', 'rockCone', 'rockCone2'],
  earthycave: ['caveRocks', 'caveRock', 'caveRocks'],
  dampcave: ['caveRocks', 'caveRock'],
  volcanocave: ['ashPine', 'ashPine', 'ashPine', 'cableStation'],
  thunderplains: ['mauGym', 'mauGameCorner', 'mauHouse'],
  space: ['spaceCenter'],
};

// Devuelve { w, h (px en pantalla), url } de una pieza: el doble de grande si cabe, si no tamaño real.
function decorSpec(kind) {
  const s = DECOR_SIZES[kind];
  const scale = s.h * 2 <= DECOR_MAX_H ? 2 : 1;
  return { w: s.w * scale, h: s.h * scale, url: `url("decor/${kind}.png")` };
}
