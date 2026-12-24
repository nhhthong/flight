<h1 align="center">Nine companies, nine interfaces</h1>

<p align="center">
  Nine landing pages for nine invented companies.<br />
  Each one has its own typography, colour, layout and way of moving.
</p>

<p align="center">
  <a href="https://github.com/nhhthong/flight/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/nhhthong/flight/actions/workflows/deploy.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca.svg" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-38bdf8.svg" />
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r187-000000.svg" />
</p>

<p align="center">
  <a href="https://nhhthong.github.io/flight/"><strong>Live demo</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/hub-hero.jpg" alt="Home page listing the nine sites" width="860" />
</p>

## The nine sites

Every company, person, product and figure is fictional. The contact forms are simulations and send nothing.

### Nortiq: software outsourcing

A Swiss poster grid. A city of 148 blocks, one for each engineer, rises and falls beside the headline and stands up under the pointer. Flat colour fields carry the sections, and a live calculator prices a team as you move a slider.

<p>
  <img src="docs/screenshots/nortiq-hero.jpg" alt="Nortiq hero" width="49%" />
  <img src="docs/screenshots/nortiq-scene.jpg" alt="Nortiq rate calculator" width="49%" />
</p>

### Orvo: smartphones

A phone built in code with three.js, in the proportions of phones on sale: the body of a Galaxy S25+, with a camera bar, aerial strips and keys after the iPhone 17 Pro. It turns from screen to back to edge as you scroll, comes apart down to the circuit board, vapour chamber and charging coil, and spins when you change its colour. In between, a camera zooms from 0.6x to 10x onto a lighthouse.

<p>
  <img src="docs/screenshots/orvo-hero.jpg" alt="Orvo hero" width="49%" />
  <img src="docs/screenshots/orvo-scene.jpg" alt="The Orvo N9 taken apart" width="49%" />
</p>

### Gravon: industrial robots

A blueprint sheet. The arm on it starts as a line drawing and is then built, from the floor up, into the painted machine; it solves its own joints to follow your pointer. Its shapes are those of a real ABB IRB 120. Further down, a flat elevation moves between three jobs as you scroll. A payback calculator and an install-day timeline follow.

<p>
  <img src="docs/screenshots/gravon-hero.jpg" alt="Gravon hero" width="49%" />
  <img src="docs/screenshots/gravon-scene.jpg" alt="Gravon pinned robot scene" width="49%" />
</p>

### Hinoma: ceramics, in English and Japanese

Pottery rendered with three.js. A grid of 1,400 dots stands for a full kiln, with about one in nine burning. Change the glaze of a jar, pick pieces from a shelf, and follow one bowl through wedging, throwing, glazing and firing as the page scrolls. A toggle switches the whole page between English and Japanese.

<p>
  <img src="docs/screenshots/hinoma-hero.jpg" alt="Hinoma hero" width="49%" />
  <img src="docs/screenshots/hinoma-scene.jpg" alt="Hinoma firing scene" width="49%" />
</p>

### Sootfox: game studio

Die-cut stickers you can drag, a playable round of the studio's game, a glossy vinyl fox that watches the pointer and leaps when clicked, and a crew shown as a party of adventurers.

<p>
  <img src="docs/screenshots/sootfox-hero.jpg" alt="Sootfox hero" width="49%" />
  <img src="docs/screenshots/sootfox-scene.jpg" alt="The Sootfox vinyl figure" width="49%" />
</p>

### Corsara: supercars

Full-bleed photographs and wide type on black. A showroom you walk through sideways as you scroll, a head-to-head that sets any two cars against each other on the makers' published figures, a car that appears out of its own laser scan and then opens its doors, bonnet and engine cover, and a loan calculator that reprices as you move the sliders. Phones get the stock as a plain list.

<p>
  <img src="docs/screenshots/corsara-hero.jpg" alt="Corsara hero" width="49%" />
  <img src="docs/screenshots/corsara-scene.jpg" alt="Corsara, a car appearing out of its laser scan" width="49%" />
</p>

### Shiosai: Japanese restaurant

An eight-seat counter in Kanazawa. A full-screen season section that opens on today's season, with blossom, fireflies, maple leaves or snow in the air, vertical Japanese script, a sideways strip of dishes, moonrise over a sea of dots, and a booking form where you choose seats at the counter.

<p>
  <img src="docs/screenshots/shiosai-hero.jpg" alt="Shiosai hero" width="49%" />
  <img src="docs/screenshots/shiosai-scene.jpg" alt="Shiosai, the moon over a sea of dots" width="49%" />
</p>

### Sekitei: karesansui gardens

Dry stone gardens, designed, built and kept. The first screen is a bed of gravel lit from the side by a WebGL shader: drag to rake it, double-click for a ring. Below it, stone, a lot of empty space, and an estimator with a 3D model of the garden that follows the sliders.

<p>
  <img src="docs/screenshots/sekitei-hero.jpg" alt="Sekitei hero" width="49%" />
  <img src="docs/screenshots/sekitei-scene.jpg" alt="Sekitei, the three materials" width="49%" />
</p>

### Zenkai: radio-controlled cars

The first screen is a three.js yard. Press Take the wheel and drive the car with W A S D, the arrow keys or the on-screen pad: knock cones over, slide on the handbrake, collect the green cells, and go round the white line to set a lap time. Each of the three models has its own shell, wheels, speed and grip. Below the yard, the chosen car comes apart as you scroll.

<p>
  <img src="docs/screenshots/zenkai-hero.jpg" alt="Zenkai hero" width="49%" />
  <img src="docs/screenshots/zenkai-scene.jpg" alt="Zenkai, driving the car" width="49%" />
</p>

## Stack

- [React](https://react.dev) 19 and [Vite](https://vitejs.dev) in multi-page mode
- [Tailwind CSS](https://tailwindcss.com) 4
- [Motion](https://motion.dev) for scroll and layout animation
- [three.js](https://threejs.org) with [React Three Fiber](https://r3f.docs.pmnd.rs) for a scene on every company page
- Self-hosted fonts through [Fontsource](https://fontsource.org)

## Getting started

Requires Node 20 or newer.

```bash
npm install
npm run dev
```

Build and preview the production site:

```bash
npm run build
npm run preview
```

The build is a static site in `dist/`. Asset paths are relative, so it works under any base path.

## Project structure

```
index.html              Home page
<company>/index.html    One HTML entry per company
src/pages/<company>/    App.jsx, theme.css, main.jsx
src/pages/orvo/         Also phone.jsx, the N9 and its scenes, and colours.js
src/pages/nortiq/       Also blocks.jsx, the city of 148 blocks
src/pages/gravon/       Also arm.jsx, the robot as drawing and as machine
src/pages/sootfox/      Also fox.jsx, the vinyl figure
src/pages/corsara/      Also scan.jsx, the car and its point cloud
src/pages/hinoma/       Also scene.jsx, the three.js scenes
src/pages/shiosai/      Also drift.jsx, the falling petals, leaves and snow, and tide.jsx, the dot sea
src/pages/sekitei/      Also sand.js, the gravel bed and its shader, and garden.jsx, the estimator's model
src/pages/zenkai/       Also scene.jsx, the drivable yard and the teardown, and cars.jsx, the three cars
src/shared/             Shared hooks, site switcher, Photo component and base styles
src/shared/stage.jsx    Loads a 3D scene near the viewport and stops it off screen
src/shared/gl.jsx       Shared three.js parts: canvas, studio light, dot sea
src/shared/dots.jsx     The 2D dot field
src/shared/models/      Two 3D models made by others, with their credits
src/shared/photos/      One manifest per site: sizes, placeholder colour, credits
public/photos/          The photographs, as AVIF and WebP
public/previews/        Home page previews, cut from the screenshots
public/og/              Social cards, one per page
scripts/photos.py       Fetches and resizes the photographs
scripts/models.mjs      Cleans and compresses the two downloaded 3D models
scripts/previews.py     Rebuilds public/previews and public/og
scripts/wordmarks.py    Cuts each company's typeface down to its name, for the home page
docs/screenshots/       Images used in this README
```

Each company is its own Vite entry with its own stylesheet and fonts, so no page pays for another page's code.

## Loading fast

- three.js is never in a page's first bundle. Each scene is a separate chunk that loads after the text has painted, and only when the reader comes near it. The two downloaded models are 1.9 MB (car) and 390 kB (robot). A canvas only renders while it is on screen.
- The Japanese typefaces are loaded after first paint, so their `@font-face` rules do not block rendering.
- Photographs are AVIF at up to four widths (480, 800, 1200 and 1600 px), with a WebP fallback at two. Each file has a byte budget: detailed pictures step down in quality until they fit or reach a floor. A typical 1600 px AVIF is about 90 kB; the gravel gardens compress worst and reach 260 kB. Every photo reserves its box and shows its average colour until it arrives, and all but the first screen load lazily.

## Photographs

The photographs come from [Wikimedia Commons](https://commons.wikimedia.org) in the public domain or under CC0, CC BY and CC BY-SA licences. Each page lists its photographers in the footer under Photo credits. They show real cars, food and gardens, not the invented companies. Orvo, Gravon and Sootfox use no photographs.

`scripts/photos.src.json` lists every file with its author and licence. To add or change one, edit that list and run:

```bash
python3 scripts/photos.py
```

It needs Python 3 with a Pillow build that can write AVIF (the wheels from PyPI can, from 11.3). Downloads are spaced 20 seconds apart, because Commons refuses faster scripts. Originals are cached in `.cache/photos`.

After replacing a `docs/screenshots/<site>-hero.jpg`, run `python3 scripts/previews.py` to refresh the home page previews and social cards.

## 3D models

Most are built in code. Two come from others: the car on Corsara, also the shell of Zenkai's Kite, is [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) by Khronos Group and Unity Fan (CC BY 4.0), and the Gravon arm is the ABB IRB 120 from [ROS-Industrial](https://github.com/ros-industrial/abb) (Apache-2.0). [`src/shared/models/CREDITS.md`](src/shared/models/CREDITS.md) lists what was changed.

## Deployment

`.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages on every push. Before the first run, set **Settings → Pages → Source** to **GitHub Actions**.

## Accessibility

- Every control is reachable by keyboard and shows a visible focus ring.
- Animations respect `prefers-reduced-motion`.
- Contact forms use visible labels and announce their result.

## License

[MIT](LICENSE)
