# 🦖⚡ Poké Runner

**Chrome's "no internet" dinosaur game, but with Pokémon.** A Chrome extension that opens a Pokémon runner by itself when you lose your connection, and that you can also play any time you like.

> By [Marabunta Labs](https://github.com/marabunta-labs). For personal use.
> Unofficial fan project. Not affiliated with, endorsed by or sponsored by Nintendo, Game Freak or The Pokémon Company. See [Credits and legal](#credits-and-legal).
>
> 🇪🇸 [Guía de instalación en español](#-en-español)


> 🎮 **[Play it online right now](https://marabunta-labs.github.io/poke-runner/)** — Try the full game in your browser without installing anything.
> ⬇️ **[Download Poké Runner v1.3.0 (ZIP)](https://github.com/marabunta-labs/poke-runner/releases/download/v1.3.0/poke-runner-v1.3.0.zip)** — Ready to load in Chrome, Edge, Brave, Opera or Vivaldi.

## Features

- **Opens when you're offline.** If a page fails to load because you have no connection, the tab turns into the game (with a banner and a *Retry* button; it goes back to the page by itself when you're online again).
- **Choose who runs**, which Pokémon you have to jump over and which ones fly at you. 649 Pokémon (generations 1-5), animated, drawn at a size that follows their real height. Or pick **random** for any of them, or the **All** button.
- **Jump, and roll into a ball** to dodge flyers. Flying Pokémon keep flapping their wings in the air.
- **Free mode**: your own settings, 16 backgrounds, scenery that passes by (houses, Pokémon Centers, trees, beach umbrellas, rocks...), and day, night and rain cycles. This is the mode that opens when you're offline.
- **Story mode**: 16 levels, one per background, in order. Each one brings the Pokémon of that scenery's types and the difficulty grows. Reach the score and a **legendary Pokémon** appears and throws attacks at you: dodge enough of them to beat it, get up to 3 ★ and unlock the next level.
- **Nicknames** for any Pokémon.
- Available in **English, Spanish, French, German, Italian and Portuguese**, following your browser's language. No tracking, no accounts, nothing leaves your computer.

Controls: `Space` / `↑` jump · `↓` roll into a ball (also falls faster in the air). You can also click the game area to jump.

## Install, step by step

Everything the game needs (sprites, animations, backgrounds, scenery, icons and data, about 40 MB) is already in this repository: there is nothing to build or download. You only need Chrome, or another Chromium browser (Edge, Brave, Opera, Vivaldi...).

### 1. Get the folder

- Download **[poke-runner-v1.3.0.zip](https://github.com/marabunta-labs/poke-runner/releases/download/v1.3.0/poke-runner-v1.3.0.zip)** from the [latest release](https://github.com/marabunta-labs/poke-runner/releases/latest) and unzip it *(or clone the repository if you want the build scripts: `git clone https://github.com/marabunta-labs/poke-runner.git`)*.
- Leave the `poke-runner` folder somewhere permanent (for example `Documents/poke-runner`). Chrome runs the extension from that folder: if you delete it the extension stops working, and if you move it you will have to load it again (and your settings and story progress start from zero).

### 2. Turn on Developer mode and load the extension

1. Type `chrome://extensions` in the address bar (in Edge it is `edge://extensions`, in Brave `brave://extensions`...).
2. Turn on **Developer mode**, top right ①.
3. Click **Load unpacked** ② and choose the `poke-runner` folder (the one that contains `manifest.json`) — or simply **drag and drop** the unzipped `poke-runner` folder anywhere onto the extensions page.

![chrome://extensions with Developer mode turned on and the Load unpacked button](docs/screenshots/en/1-developer-mode.png)

Poké Runner appears in the list. Leave its switch on: that's all it needs to replace the dinosaur.

![The Poké Runner card in chrome://extensions, enabled](docs/screenshots/en/2-extension-loaded.png)

### 3. Pin it to the toolbar (and allow it in Incognito, optional)

Click **Details** on the Poké Runner card:

1. Turn on **Pin to toolbar** ①. Its icon stays next to the address bar, and one click on it opens the game whenever you want to play.
2. *Optional:* turn on **Allow in Incognito** ② if you also want the game instead of the dinosaur in Incognito windows.

![Details of the extension: Pin to toolbar and Allow in Incognito](docs/screenshots/en/3-pin-and-incognito.png)

> Chrome lists the permission as *"Read your browsing history"*: that is how it describes `webNavigation`, which Poké Runner only uses to notice when a page fails because there is no connection. Nothing is saved or sent anywhere ([privacy](PRIVACY.md)).

### 4. Done: no more dinosaur

From now on, when a page can't load because you are offline, the tab turns into Poké Runner instead of Chrome's dinosaur. The banner shows which page failed: **Retry** takes you back to it, and the tab also goes back by itself as soon as you are online again.

![A page opened without connection turns into the game, with the No connection banner and the Retry button](docs/screenshots/en/4-offline.png)

To try it, turn your Wi‑Fi off and open any website.

- Pages that fail for any other reason (a mistyped address, a website that is down) keep Chrome's usual error page.
- `chrome://dino` still opens Chrome's own dinosaur: Chrome doesn't let extensions replace its internal pages. To play Poké Runner at any time, use its toolbar icon.

### 5. Choose what you get when you're offline

The game that opens by itself always starts in **Free** mode, with your Free mode settings. Open the game with the toolbar icon and set them with the buttons under the game:

- **You**: who runs (🎲 *Random* for a different Pokémon every run).
- **Ground**: the Pokémon you have to jump over.
- **Flyers**: the ones that fly at you (you can leave none).
- **Background**: the scenery, and whether there are day, night and rain cycles.

Everything is saved by itself in the browser and is used the next time the game opens because there is no connection.

![The Settings window to choose the runner, the ground obstacles, the flyers and the background](docs/screenshots/en/5-settings.png)

### Update or uninstall

- **Update**: `git pull` in the folder (or unzip the new ZIP over the same folder), then click the ⟳ reload button on the Poké Runner card in `chrome://extensions`.
- **Uninstall**: **Remove** on the card. You can then delete the folder.

## How it works

- `background.js` listens (`webNavigation`) for navigation errors caused by a missing connection and sends that tab to `game.html`. It is the only permission used.
- `game.js` is the game: DOM sprites animated with the Web Animations API, no frameworks and no dependencies.
- `story.js` holds the 16 levels, the legendary fights and the saved progress. `decor.js` lists what scenery appears on each background.
- `sprites/`, `backgrounds/`, `decor/`, `icons/` and `data/` are the game material, already built.
- `_locales/` has the six translations. `scripts/` are the Node scripts that built the material from its sources; `npm run setup` ([Node.js](https://nodejs.org) 18+, needs an internet connection) builds it again:
  - `build-assets.mjs`: Pokémon data (names, types, heights), sprites, animations and backgrounds.
  - `build-decor.mjs`: renders the original game maps and cuts out the scenery pieces.
  - `build-icons.mjs`: the extension's icons.

Settings and story progress are saved in the browser (`localStorage`), only on your computer.

## Credits and legal

Poké Runner is a non-commercial fan project made for fun. **Pokémon and all related names, characters and graphics are © Nintendo, Creatures Inc. and GAME FREAK inc.** This repository includes a copy of that material, downloaded with `npm run setup` from the sources below, only so the extension can be installed directly for personal use. That material is not ours to share.

| Material | Source |
| :--- | :--- |
| Pokémon names, types, heights, still and animated sprites | [PokeAPI](https://pokeapi.co) ([data](https://github.com/PokeAPI/pokeapi), [sprites](https://github.com/PokeAPI/sprites)) |
| Walk and flying animations | [PMDCollab SpriteCollab](https://github.com/PMDCollab/SpriteCollab), by its many artists ([credits](https://sprites.pmdcollab.org)), under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| Battle backgrounds | [Pokémon Showdown](https://play.pokemonshowdown.com) |
| Houses, Pokémon Centers, trees, rocks... | Map data of the [pokefirered](https://github.com/pret/pokefirered) and [pokeemerald](https://github.com/pret/pokeemerald) decompilation projects, rendered by `scripts/build-decor.mjs` |

Use it only for personal, non-commercial purposes and respect the rights of their owners and the laws of your country.

The source code of this repository is under the [MIT license](LICENSE) (that license does not cover the material listed above). The privacy statement is in [PRIVACY.md](PRIVACY.md).

---

## 🇪🇸 En español

> 🎮 **[Pruébalo online ahora mismo](https://marabunta-labs.github.io/poke-runner/)** — Juega directamente en tu navegador sin instalar nada.
> ⬇️ **[Descargar Poké Runner v1.3.0 (ZIP)](https://github.com/marabunta-labs/poke-runner/releases/download/v1.3.0/poke-runner-v1.3.0.zip)** — Listo para cargar en Chrome, Edge, Brave, Opera o Vivaldi.

**El juego del dinosaurio de Chrome (el de cuando no hay internet), pero con Pokémon.** Es una extensión que, cuando te quedas sin conexión, convierte la pestaña en el juego, y que puedes abrir cuando quieras con su icono.

- Eliges quién corre, cuáles te salen como obstáculos y cuáles vuelan; saltas y te haces bola para esquivar.
- **Modo Libre** (el que se abre sin internet): 16 fondos con decoración de los juegos, ciclo de día, noche y lluvia, y apodos.
- **Modo Historia**: 16 niveles ordenados con jefe legendario, estrellas y niveles que se desbloquean.
- Seis idiomas según el idioma del navegador. No recoge datos.

### Instalación paso a paso

Todo lo que necesita el juego (sprites, animaciones, fondos, decorado, iconos y datos, unos 40 MB) ya está en este repositorio: no hay que compilar ni descargar nada. Solo necesitas Chrome u otro navegador basado en Chromium (Edge, Brave, Opera, Vivaldi...).

#### 1. Consigue la carpeta

- Descarga **[poke-runner-v1.3.0.zip](https://github.com/marabunta-labs/poke-runner/releases/download/v1.3.0/poke-runner-v1.3.0.zip)** desde la [última versión publicada](https://github.com/marabunta-labs/poke-runner/releases/latest) y descomprímelo *(o clona el repositorio si quieres los scripts de construcción: `git clone https://github.com/marabunta-labs/poke-runner.git`)*.
- Deja la carpeta `poke-runner` en un sitio fijo (por ejemplo `Documentos/poke-runner`). Chrome ejecuta la extensión desde esa carpeta: si la borras deja de funcionar, y si la mueves tendrás que volver a cargarla (y tus ajustes y tu progreso del modo Historia empiezan de cero).

#### 2. Activa el modo desarrollador y carga la extensión

1. Escribe `chrome://extensions` en la barra de direcciones (en Edge es `edge://extensions`, en Brave `brave://extensions`...).
2. Activa **Modo Desarrollador**, arriba a la derecha ①.
3. Pulsa **Cargar descomprimida** ② y elige la carpeta `poke-runner` (la que contiene `manifest.json`) — o simplemente **arrastra y suelta** la carpeta `poke-runner` descomprimida directamente encima de la página.

![chrome://extensions con el Modo Desarrollador activado y el botón Cargar descomprimida](docs/screenshots/es/1-developer-mode.png)

Poké Runner aparece en la lista. Deja su interruptor activado: con eso ya sustituye al dinosaurio.

![La tarjeta de Poké Runner en chrome://extensions, activada](docs/screenshots/es/2-extension-loaded.png)

#### 3. Fíjala en la barra (y permítela en incógnito, opcional)

Pulsa **Detalles** en la tarjeta de Poké Runner:

1. Activa **Fijar en la barra de herramientas** ①. Su icono se queda junto a la barra de direcciones, y con un clic abres el juego cuando quieras jugar.
2. *Opcional:* activa **Permitir en incógnito** ② si también quieres el juego en lugar del dinosaurio en las ventanas de incógnito.

![Detalles de la extensión: Fijar en la barra de herramientas y Permitir en incógnito](docs/screenshots/es/3-pin-and-incognito.png)

> Chrome muestra el permiso como *"Leer tu historial de navegación"*: es como describe `webNavigation`, que Poké Runner solo usa para darse cuenta de que una página ha fallado por falta de conexión. No se guarda ni se envía nada ([privacidad](PRIVACY.md)).

#### 4. Listo: adiós al dinosaurio

A partir de ahora, cuando una página no carga porque no tienes conexión, la pestaña se convierte en Poké Runner en lugar del dinosaurio de Chrome. El aviso indica qué página falló: **Reintentar** te devuelve a ella, y también vuelve sola en cuanto recuperas la conexión.

![Una página abierta sin conexión se convierte en el juego, con el aviso Sin conexión y el botón Reintentar](docs/screenshots/es/4-offline.png)

Para probarlo, desactiva el wifi y abre cualquier web.

- Las páginas que fallan por otros motivos (una dirección mal escrita, una web caída) siguen mostrando el error normal de Chrome.
- `chrome://dino` sigue abriendo el dinosaurio de Chrome: Chrome no deja que las extensiones sustituyan sus páginas internas. Para jugar a Poké Runner cuando quieras, usa su icono de la barra.

#### 5. Elige qué te sale cuando no hay conexión

El juego que se abre solo empieza siempre en modo **Libre**, con tus ajustes del modo Libre. Abre el juego con el icono de la barra y cámbialos con los botones de debajo del juego:

- **Tú**: quién corre (🎲 *Aleatorio* para un Pokémon distinto en cada partida).
- **Suelo**: los Pokémon que tienes que saltar.
- **Voladores**: los que vienen volando (puedes no dejar ninguno).
- **Fondo**: el escenario, y si hay ciclo de día, noche y lluvia.

Todo se guarda solo en el navegador y se usa la próxima vez que el juego se abra por falta de conexión.

![La ventana de Ajustes para elegir quién corre, los obstáculos de suelo, los voladores y el fondo](docs/screenshots/es/5-settings.png)

#### Actualizar o desinstalar

- **Actualizar**: `git pull` en la carpeta (o descomprime el ZIP nuevo encima de la misma carpeta) y pulsa el botón ⟳ de recargar en la tarjeta de Poké Runner en `chrome://extensions`.
- **Desinstalar**: **Quitar** en la tarjeta. Después puedes borrar la carpeta.

### Material de terceros

Pokémon y todos sus nombres, personajes y gráficos son © Nintendo, Creatures Inc. y GAME FREAK inc. Este repositorio incluye una copia de ese material, descargada con `npm run setup` desde las fuentes de los [créditos](#credits-and-legal), solo para poder instalar la extensión directamente, para uso personal. Ese material no es nuestro para compartirlo.
