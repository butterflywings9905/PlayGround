# Butterfly World — A Naturalist’s Atelier

A playable Victorian botanical-conservatory game: describe any butterfly in words, watch it appear in a glass jar, pin it in a 12-mount black cabinet, and keep its colors, story and symbolism forever in the *Butterflies of the World* Encyclopedia.

![Butterfly World](assets/greenhouse.webp)

## Play

```bash
bash start.sh
# open http://localhost:3000
```

The app is a static site with a tiny Node.js server (`server.mjs`, zero dependencies) that also proxies AI portraits through the Studio API. Set `PORT` to change the port, or `BUTTERFLY_AI_BASE` to point at another compatible image endpoint.

## How it works

1. **Dream it** — enter a prompt (colors, patterns, mood, a whole scene) or tap a prompt spark. Press **Bring to Life**.
2. **Watch it take wing** — a procedural butterfly is painted instantly on canvas from the parsed palette, silhouette, pattern and edges. When the AI studio is reachable, a realistic portrait is painted in the background (normally 30–60 seconds) and replaces the local preview in the jar, cabinet and Encyclopedia automatically.
3. **Catch it in glass** — **Collect & Pin to Cabinet** sends the resting specimen fluttering into the first free mount of the 12-slot Black Cabinet.
4. **Keep its meaning** — every creation is logged permanently in the Encyclopedia with a Latin name, palette, pattern, prompt, and bespoke symbolism. Search by name or meaning, read any specimen’s page, move loose specimens back to the jar, or release a pinned specimen to make room. Logged species are never removed.

Your cabinet, Encyclopedia, sound preference and in-progress AI jobs are saved to `localStorage`. Pending portraits resume after a refresh. If the AI studio is offline or a portrait fails, the local painting is kept and the game remains fully playable; if storage runs out of room, heavy portraits are downscaled to local paintings while the collection is preserved.

## Controls

| Action | Input |
| --- | --- |
| Create from prompt | `Enter` in the prompt box, or **Bring to Life** |
| Focus the prompt | `/` |
| Close any dialog | `Esc` |
| Random prompt spark | **Surprise me** |
| Sound on/off | Speaker button in the header |
| Mobile navigation | Atelier · Cabinet · Encyclopedia bar |

## Project map

| File | Purpose |
| --- | --- |
| `index.html` | App shell: studio, glass jar, cabinet, modals, SVG sprite |
| `styles.css`, `styles-overlays.css` | Conservatory theme, layout, responsive phone/tablet/desktop rules |
| `app.js` | Game state, persistence, AI portrait lifecycle, rendering and events |
| `engine-core.js` | Prompt → palette/shape/pattern/name/Latin/symbolism engine |
| `engine-paint.js` | Procedural canvas butterfly painter |
| `image-tools.js` | AI image processing (background clean-up, WebP encoding, trim) |
| `fx.js`, `audio.js` | Fireflies, sparkles, flight transitions; synthesised chimes |
| `starter.js` | Prompt sparks and the four founding specimens |
| `server.mjs` | Static server + `/api/generate`, `/api/generate/:id`, `/api/image/:id` proxy |
| `assets/` | Greenhouse scene, founding butterfly portraits, fonts |

No build step and no dependencies beyond Node.js 18+ (for `fetch`, `FormData` and `Blob` on the server).
