# 🦖⚡ Poké Runner

**Chrome's "no internet" dinosaur game, but with Pokémon.** A Chrome extension that opens a Pokémon runner by itself when you lose your connection, and that you can also play any time you like.

> By [Marabunta Labs](https://github.com/marabunta-labs).
> Unofficial fan project. Not affiliated with, endorsed by or sponsored by Nintendo, Game Freak or The Pokémon Company. See [Credits and legal](#credits-and-legal).

## Features

- **Opens when you're offline.** If a page fails to load because you have no connection, the tab turns into the game (with a banner and a *Retry* button; it goes back to the page by itself when you're online again).
- **Choose who runs**, which Pokémon you have to jump over and which ones fly at you. 649 Pokémon (generations 1-5), animated, drawn at a size that follows their real height. Or pick **random** for any of them, or the **All** button.
- **Jump, and roll into a ball** to dodge flyers. Flying Pokémon keep flapping their wings in the air.
- **Free mode**: your own settings, 16 backgrounds, scenery that passes by (houses, Pokémon Centers, trees, beach umbrellas, rocks...), and day, night and rain cycles. This is the mode that opens when you're offline.
- **Story mode**: 16 levels, one per background, in order. Each one brings the Pokémon of that scenery's types and the difficulty grows. Reach the score and a **legendary Pokémon** appears and throws attacks at you: dodge enough of them to beat it, get up to 3 ★ and unlock the next level.
- **Nicknames** for any Pokémon.
- Available in **English, Spanish, French, German, Italian and Portuguese**, following your browser's language. No tracking, no accounts, nothing leaves your computer.

Controls: `Space` / `↑` jump · `↓` roll into a ball (also falls faster in the air). You can also click the game area to jump.

## Install

This repository contains **only the code**. The Pokémon sprites, backgrounds and scenery are not included: a setup script downloads them from their public sources onto your computer (about 40 MB).

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/marabunta-labs/poke-runner.git
cd poke-runner
npm run setup        # downloads and prepares the game material (a couple of minutes)
```

Then, in Chrome (or any Chromium browser):

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `poke-runner` folder.
3. Click the extension's icon to play, or turn your Wi‑Fi off and open any website.

## How it works

- `background.js` listens (`webNavigation`) for navigation errors caused by a missing connection and sends that tab to `game.html`. It is the only permission used.
- `game.js` is the game: DOM sprites animated with the Web Animations API, no frameworks and no dependencies.
- `story.js` holds the 16 levels, the legendary fights and the saved progress. `decor.js` lists what scenery appears on each background.
- `_locales/` has the six translations. `scripts/` are the Node scripts that build the material:
  - `build-assets.mjs`: Pokémon data (names, types, heights), sprites, animations and backgrounds.
  - `build-decor.mjs`: renders the original game maps and cuts out the scenery pieces.
  - `build-icons.mjs`: the extension's icons.

Settings and story progress are saved in the browser (`localStorage`), only on your computer.

## Credits and legal

Poké Runner is a non-commercial fan project made for fun. **Pokémon and all related names, characters and graphics are © Nintendo, Creatures Inc. and GAME FREAK inc.** This repository does not contain or redistribute any of that material; the setup script downloads it for your personal use from:

| Material | Source |
| :--- | :--- |
| Pokémon names, types, heights, still and animated sprites | [PokeAPI](https://pokeapi.co) ([data](https://github.com/PokeAPI/pokeapi), [sprites](https://github.com/PokeAPI/sprites)) |
| Walk and flying animations | [PMDCollab SpriteCollab](https://github.com/PMDCollab/SpriteCollab), by its many artists ([credits](https://sprites.pmdcollab.org)), under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| Battle backgrounds | [Pokémon Showdown](https://play.pokemonshowdown.com) |
| Houses, Pokémon Centers, trees, rocks... | Map data of the [pokefirered](https://github.com/pret/pokefirered) and [pokeemerald](https://github.com/pret/pokeemerald) decompilation projects, rendered by `scripts/build-decor.mjs` |

Use it only for personal, non-commercial purposes and respect the rights of their owners and the laws of your country. If you are a rights holder and want something removed, please [open an issue](https://github.com/marabunta-labs/poke-runner/issues).

The source code of this repository is under the [MIT license](LICENSE) (that license does not cover the material listed above). The privacy statement is in [PRIVACY.md](PRIVACY.md).

---

## 🇪🇸 Resumen en español

**El juego del dinosaurio de Chrome (el de cuando no hay internet), pero con Pokémon.** Es una extensión que, cuando te quedas sin conexión, convierte la pestaña en el juego, y que puedes abrir cuando quieras con su icono.

- Eliges quién corre, cuáles te salen como obstáculos y cuáles vuelan; saltas y te haces bola para esquivar.
- **Modo Libre** (el que se abre sin internet): 16 fondos con decoración de los juegos, ciclo de día, noche y lluvia, y apodos.
- **Modo Historia**: 16 niveles ordenados con jefe legendario, estrellas y niveles que se desbloquean.
- Seis idiomas según el idioma del navegador. No recoge datos.

**Instalación:** hace falta Node.js 18+. Ejecuta `git clone https://github.com/marabunta-labs/poke-runner.git`, entra en la carpeta y lanza `npm run setup` (descarga los sprites y fondos desde sus fuentes, unos 40 MB). Después, en `chrome://extensions`, activa el *modo desarrollador* y pulsa *Cargar descomprimida* eligiendo la carpeta.

El repositorio no incluye ningún material de Nintendo: es un proyecto de fans, sin ánimo de lucro, y los sprites se descargan en tu ordenador desde sus fuentes públicas (créditos arriba).
