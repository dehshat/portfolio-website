# Dehshat

Minimalist developer portfolio with a real-time 3D character that follows the visitor's cursor.

No build step and no CDN dependencies: every script, font and asset is served from this repository.

## Structure

| Path | What it does |
| --- | --- |
| `index.html`, `css/styles.css` | Page and styling |
| `js/main.js` | Intro, project browser, archive filters, menu, and where the character looks |
| `js/character.js` | 3D character: strand hair, skin shading, studio lighting, spring-driven head and neck |
| `js/projects.js` | All project content. Edit this to change projects |
| `js/visualizers.js` | The live diagram for each project |
| `assets/character.bin` | Character geometry and hair guides (gzip) |
| `assets/poster.webp` | Still shown when WebGL is unavailable |

## Run locally

ES modules need a server, so opening the file directly will not work:

```bash
npx serve .
```

## Tuning the character

In `js/main.js`, `layoutFor()` sets where he sits and how large he is, and `HERO_ACCENT` sets the rim light colour.
In `js/character.js`, the `Spring` values in the constructor control how quickly he turns and settles.

## Deploy

Pushing to `main` publishes to GitHub Pages through `.github/workflows/deploy.yml`.

## Credits

[Three.js](https://threejs.org) (MIT), [Geist](https://vercel.com/font) (OFL). The head is sculpted from the [MakeHuman](http://www.makehumancommunity.org) base mesh (CC0).
