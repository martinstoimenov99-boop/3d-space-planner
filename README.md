# Teevko One · 3D Space Planner (MVP)

Interactive Three.js lead magnet: drop a **Teevko One** acoustic focus booth into a furnished office (or hotel room), move it around on a snapping grid, try finishes and lighting, then download a high-res render or a short orbit video, and request a quote.

Static Vite app with no backend. Deploys to Vercel as-is and can be embedded in teevko.com via an iframe.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # -> dist/
npm run preview    # serve dist on :4173
npm run verify     # headless Chrome: preview.png + PNG export check (needs Chrome; set CHROME=/path if not /usr/bin/google-chrome)
```

## Features
- Procedural open-plan office: light grey carpet, black-framed glass meeting rooms with herringbone oak, window walls with day and evening skyline, linear LED ceiling strips, oak slat accent wall, desks, mesh chairs, plants, sofa corner. Walls facing the camera cut away automatically (dollhouse view).
- **Teevko One** model built from the official dimensions (120 × 120 × 245 cm, 2.04 m interior height): brushed silver shell, rounded aluminium corner profiles with polished caps, dark bezel, frameless rounded glass door (3 hinges, bar handles, opens/closes), "Teevko." logo on the glass, charcoal or light felt interior with a cream back panel, 4000K ceiling LED, wall-mounted oak desk on a curved bracket, black tulip stool with chrome foot ring, vent, outlets, coat hook and shelf, levelling feet.
- Finishes: exterior (silver/graphite/white + custom RAL examples), felt (dark charcoal, light grey, oat, slate), desk (oak/walnut), video LED strips (One+). Add several pods; each pod keeps its own finish.
- Furniture library: desk, chair, sofa, armchair, plant, shelf, meeting table (6 seats), coffee table, floor lamp, bed, nightstand.
- Interaction: click to select; drag on the floor to move, with grid snapping (5/10/25/50 cm) and room-bounds clamping. `R`/`Shift+R` rotates 15°, arrow keys nudge, `D` duplicates, `Del` deletes, `Esc` deselects.
- Lighting presets: **Daylight** (sun through the windows with shadows) and **Evening** (dusk skyline, warm ceiling, glowing pod).
- Camera: OrbitControls + presets (Pod, Front, Eye level, Overview, Plan).
- Rendering: ACES tone mapping, RoomEnvironment IBL, soft PCF shadows, rect area lights, GTAO ambient occlusion (off by default on touch devices; force with `?ao=1` or `?ao=0`).
- Export: **Download image** at 1×/2×/4× (capped by GPU limits, 8192 px max) with a watermark. **Record video** makes a 6 s orbit as WebM (MediaRecorder).
- Lead capture: "Get a quote" form. It's a placeholder: leads (with the layout and finishes) go to `localStorage['teevko.leads']` and the console. Nothing is sent. Optionally `postMessage` to the embedding page (`CONFIG.cta.postMessageOrigin`).

## White-label / config
Everything brand-specific lives in `src/config.js`: logo files, logo text (fallback), palette, tagline, watermark, CTA copy, pod dimensions, finish lists, lighting presets, snap step.

Logo files (`CONFIG.brand.logo`, paths relative to `public/`):
- `dark`: UI header (default `brand/teevko-logo-dark.svg`)
- `light`: export and video watermark (default `brand/teevko-logo-white.png`)
- `podGlass`: printed on the pod glass header (default `brand/teevko-logo-white.png`), plus `podGlassWidth` (m), `podGlassTint` and `podGlassOpacity`

If a file is missing, the app falls back to `logoText`. To regenerate the variants from a new source logo (dark on white), replace `assets/brand/teevko-logo-source.png` and run `python3 scripts/logo.py` (needs `numpy`, `Pillow`, `potracer`). It writes trimmed transparent dark/white PNGs and potrace SVGs to `public/brand/`.

## URL parameters
`?room=office|hotel`, `?light=day|evening`, `?finish=silver|graphite|white|sand|forest|navy`, `?felt=charcoal|lightgrey|oat|slate`, `?wood=oak|walnut`, `?embed=1` (compact), `?ui=0` (panel collapsed), `?ao=0|1`.

## Embedding on teevko.com
```html
<div style="position:relative;aspect-ratio:16/9;min-height:520px">
  <iframe src="https://<your-vercel-app>.vercel.app/?embed=1" title="Teevko One 3D planner"
          style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="fullscreen" loading="lazy"></iframe>
</div>
```
`vercel.json` sets `frame-ancestors` to allow teevko.com (+ subdomains, localhost). Add any other domains there. See `public/embed-example.html`.

## Deploy (Vercel)
Import the repo in Vercel (framework: Vite) or run `vercel --prod` in this folder. Build `npm run build`, output `dist`.

## Structure
```
index.html            UI markup
src/config.js         branding + product + lighting config (white-label here)
src/main.js           renderer, scene, interaction, UI wiring, public API (window.teevko)
src/pod.js            parametric Teevko One
src/furniture.js      procedural furniture library
src/room.js           office + hotel rooms (walls, windows, glass partitions, lights)
src/brand.js          logo loading (header, pod glass texture, watermark)
src/textures.js       procedural canvas textures (felt, carpet, wood, herringbone, sky, logo)
src/export.js         hi-res PNG export + orbit video recorder
scripts/verify.mjs    headless screenshot / export / drag test
assets/               official product photos from teevko.com (reference only)
research.md           product research + sources
```

## Known gaps / next steps
- The pod is procedural. An official GLB/CAD export (Teevko offers "3D models for your visualisations" on request) would replace `createPod()` 1:1.
- No collision between items, only room bounds.
- WebM durations aren't written into the file header (a MediaRecorder limitation; players still handle it). Safari records MP4 when WebM isn't available.
- No real lead backend yet. Next: Vercel function or form service + email to hello@teevko.com.
