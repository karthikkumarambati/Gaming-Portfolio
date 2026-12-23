# Neon City Rider — Karthik Ambati's Game Portfolio

A 3D street-racing motorcycle game that doubles as a developer portfolio. Ride a **5.7 km street circuit** through seven districts, chase lap records, hit speed traps, and stop at five glowing shops to unlock the portfolio sections: About Me, Experience, Skills, Projects and Contact.

Built with plain HTML, CSS and JavaScript plus [Three.js](https://threejs.org/) r128 (loaded from a CDN). No build step and no server are required.

## Run
1. Open `index.html` in Chrome, Edge or Safari (internet needed once for the Three.js CDN).
2. Pick a bike paint, press **Enter the city**, then **Start engine** (`I`).

## The circuit
| District | What's there |
| --- | --- |
| Downtown Neon | Start/finish line, glass towers, vertical neon signs, animated LED screens — **About Me Studio** |
| Market Street | Brick shop-houses, awnings, string lights over the street — **Career Garage** |
| Harbor Bridge | Suspension bridge 10 m over the water, lit cables, speed trap |
| Dockyard | Warehouses, container stacks, gantry cranes — **Skill Armory** |
| Hill Tunnel | 330 m tiled tunnel with light strips and a speed trap |
| Old Town Hills | Rolling 6 m hill, houses with pitched roofs, trees — **Project Mall** |
| Sunset Highway | Palm-lined straight, giant billboards, speed trap — **Contact Hub** |

## Features
- **Graphics:** bloom post-processing, ACES tone mapping, reflective wet roads with puddles, real-time shadows, clear-coat paint, reflective water, procedural building facades with lit windows, instanced city (trees, lamps, containers).
- **Weather & time (V):** Night, Rain (wet roads, rain streaks, lightning and thunder) and Dusk.
- **Nitro (SHIFT / N, or 🔥 N₂O on touch):** boost to ~300 km/h with flames, speed lines, radial blur and FOV kick. Refills slowly, plus from orbs and near misses.
- **Street-racing scoring:** near-miss combos, three speed traps with saved records, lap timer with saved best lap, red-light penalties, XP and levels.
- **Crashes respawn you** a few metres back with 2.5 s of ghost mode (−20 XP) instead of restarting the whole game. Barriers on the bridge and in the tunnel make you scrape (sparks) rather than crash.
- **Maps:** heading-up GPS radar with route line, traffic, signals and speed traps; full **City Map (M)** with districts, GPS selection and fast travel.
- **Camera modes (C):** chase, far chase, cockpit, cinematic.
- **Analog speedometer** with RPM, gear and nitro gauges; skid marks, tyre smoke, exhaust, sparks.
- **Graphics quality (⚙):** High (bloom + shadows), Medium (bloom, phones default) and Low.

## Controls
| Action | Keyboard | Touch |
| --- | --- | --- |
| Engine on / off | `I` | Engine button |
| Throttle / brake | `W` `S` or arrows | GAS / BRAKE pedals |
| Steer | `A` `D` or arrows | ◀ ▶ |
| Nitro | `Shift` or `N` (hold) | 🔥 N₂O (hold) |
| Gear forward / reverse | `G` | D / R buttons |
| Horn | `Space` (hold) | 📯 |
| Parking lights | `H` | Park Lights button |
| Enter a shop | `E` | tap the prompt |
| Camera / weather / map | `C` / `V` / `M` | 🎥 / 🌙 / 🗺 |
| Pause / restart | `P` / `R` | top-bar buttons |

Reverse gear plays a short music loop. The GPS panel is draggable (double-click resets it) and has a **STOPS** list with distance, GPS and fast travel. Best lap, speed-trap records, paint, camera, weather and graphics choices are saved in the browser.

## Project structure
```
index.html          markup only
css/style.css       all styles (desktop + mobile layouts)
js/utils.js         DOM helper, maths, storage, procedural noise
js/images.js        photos embedded as data URIs
js/data.js          portfolio content (edit this to update the portfolio)
js/audio.js         engine, wind, nitro, horn, swoosh, shutter, thunder, rain, reverse music
js/world.js         renderer, circuit, districts, elevation, road, city, bridge, tunnel, sky, shops
js/traffic.js       vehicle models, two-way lanes, brake lights, traffic signals
js/bike.js          player bike, rider, steering assembly, lights, nitro flames
js/fx.js            bloom & grading, weather, particles, rain, speed lines, skid marks
js/game.js          state, input, physics, HUD, speedometer, GPS radar, city map, cameras, main loop
assets/images/      the original optimised photos
```
Scripts are plain `<script>` tags (not ES modules) and must stay in the order listed in `index.html`, because they share global scope.

## Notes
- **Why the photos are in `js/images.js`:** the banners draw photos onto canvas textures. Browsers block that for image files opened from `file://`, so the same photos are embedded as data URIs. `assets/images/` holds the originals for reference.
- The post-processing scripts load from jsDelivr. If they fail to load, the game still runs without bloom.
- To change content, edit `js/data.js`. To change the track, edit the `CP` control points in `js/world.js` (district ranges are fractions of the lap in `ZONES`).
- Portfolio content is based on https://karthikkumarambati.github.io/karthik_kumar/

## License
MIT — see `LICENSE`.
