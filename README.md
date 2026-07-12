# IOSIF GHIMPU — Working Drawings

Personal portfolio site, art-directed as a live drafting table: warm drafting paper,
ink-blue grid, redline-orange markup, engineering title blocks — and a WebGL layer
that turns the portrait photo into ~14,000 physics-simulated ink dots.

## Run it

```
npm install
npm run dev
```

Open **http://localhost:5317**

Production build: `npm run build`, then `npm run preview` (same URL).

## What's inside

- **Vite** + vanilla **Three.js** (custom GLSL point shaders, no helper libs)
- **GSAP ScrollTrigger** for scroll choreography, **Lenis** for smooth scroll
- Hero portrait: `poza.png` resampled into a particle relief — spring physics,
  cursor repulsion field, scroll-driven scatter
- Night-shift section: a procedural wireframe construction site (tower, scaffolding,
  crane) that plots itself line-by-line as you read
- Crosshair cursor with live coordinates, drafting rulers, film-grain overlay
- Reduced-motion support (`prefers-reduced-motion`, or append `?flat` to the URL)

## Structure

```
index.html            all content & copy
src/styles.css        the design system
src/main.js           loader, scroll choreography, cursor, counters
src/gl/experience.js  renderer + camera + pointer
src/gl/portrait.js    the particle portrait
src/gl/structure.js   the wireframe construction site
```
