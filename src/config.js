// Central config. Edit this file to white-label the tool (logo text, colours,
// contact, CTA copy) or to adjust the product model without touching scene code.
export const CONFIG = {
  brand: {
    name: 'Teevko',
    logoText: 'Teevko.',          // shown in the UI header and printed on the pod glass
    tagline: 'Visualise Teevko One in your space',
    website: 'https://www.teevko.com/en',
    email: 'hello@teevko.com',
    // Palette taken from teevko.com CSS variables
    colors: {
      paper: '#f4efe6',
      paper2: '#fbf9f4',
      beige: '#e6decc',
      hairline: '#dbd3c2',
      ink: '#0e0e0e',
      body: '#2a2926',
      muted: '#7a7368',
      accent: '#0e0e0e',
    },
    // Logo files (relative to /public). Swap these for a white-label build.
    // Generated from assets/brand/teevko-logo-source.png by scripts/logo.py.
    logo: {
      dark: 'brand/teevko-logo-dark.svg',      // UI header (on light backgrounds)
      light: 'brand/teevko-logo-white.png',    // export / video watermark (on dark pill)
      podGlass: 'brand/teevko-logo-white.png', // printed on the pod glass, top of the door
      aspect: 1621 / 368,                      // width / height of the trimmed logo
      podGlassWidth: 0.3,                      // metres; matches the reference renders (~25% of door width)
      podGlassTint: '#ececec',                 // light grey print, like the renders
      podGlassOpacity: 0.95,
    },
    watermark: 'One · teevko.com', // text after the logo on exports ('' and logo.light null to disable)
  },

  cta: {
    title: 'Get a quote',
    subtitle: 'Teevko One from €4,900 delivered · install < 2 h · 3-year warranty · next delivery batch: February 2027',
    button: 'Get a quote',
    // Quote requests are emailed through Web3Forms, the same service as the forms on teevko.com.
    // The key is public by design; set VITE_WEB3FORMS_KEY in Vercel (see README).
    web3formsKey: import.meta.env?.VITE_WEB3FORMS_KEY || '',
    // Set to an origin (e.g. 'https://www.teevko.com') to also postMessage sent leads to the embedding page.
    postMessageOrigin: null,
  },

  // Exterior 120 × 120 × 225 cm (confirmed by Teevko, 22 Dec 2026), interior height 204 cm.
  pod: {
    name: 'Teevko One',
    width: 1.2,
    depth: 1.2,
    height: 2.25,
    interiorHeight: 2.04,
    specLine: '120 × 120 × 225 cm · 30 dB · 4000K LED',
    exteriorFinishes: [
      { id: 'silver', label: 'Silver (standard)', color: '#d2d5d9', metalness: 0.75, roughness: 0.38 },
      { id: 'graphite', label: 'Graphite', color: '#55585d', metalness: 0.6, roughness: 0.42 },
      { id: 'white', label: 'Signal white', color: '#e9e8e4', metalness: 0.1, roughness: 0.45 },
      { id: 'sand', label: 'Sand (RAL custom)', color: '#cdbf9f', metalness: 0.15, roughness: 0.5, custom: true },
      { id: 'forest', label: 'Forest (RAL custom)', color: '#3f5547', metalness: 0.15, roughness: 0.5, custom: true },
      { id: 'navy', label: 'Navy (RAL custom)', color: '#2c3a52', metalness: 0.2, roughness: 0.45, custom: true },
    ],
    feltFinishes: [
      { id: 'charcoal', label: 'Dark charcoal felt', color: '#2f2f31', accent: '#ebe7df' },
      { id: 'lightgrey', label: 'Light grey felt', color: '#a2a2a0', accent: '#f1eee8' },
      { id: 'oat', label: 'Oat felt', color: '#bfb29a', accent: '#f3efe6' },
      { id: 'slate', label: 'Slate blue felt', color: '#46546a', accent: '#e9e6df' },
    ],
    woodFinishes: [
      { id: 'oak', label: 'Oak', color: '#c99a62' },
      { id: 'walnut', label: 'Walnut', color: '#6e4a31' },
    ],
    defaults: { exterior: 'silver', felt: 'charcoal', wood: 'oak', ledStrip: false, doorOpen: false },
  },

  scene: {
    snapStep: 0.1,          // metres; grid snapping when dragging
    rotateStep: 15,         // degrees per R press
    defaultRoom: 'office',
    // "Your room": sizes in metres. The booth needs its own height plus some air, see the hint in the panel.
    customRoom: {
      defaults: { W: 5, D: 4, H: 2.7 },
      limits: { W: [1.5, 20], D: [1.5, 20], H: [2, 6] },
    },
    defaultLighting: 'day',
  },

  lighting: {
    day: { label: 'Daylight', exposure: 0.82, env: 0.55, sun: 4.0, sunColor: '#fff3e2', ceiling: 1.0, ceilingColor: '#f4f6ff', sky: 'day', podLight: 5 },
    evening: { label: 'Evening', exposure: 0.95, env: 0.22, sun: 0.0, sunColor: '#ff9a55', ceiling: 1.0, ceilingColor: '#ffd9a8', sky: 'evening', podLight: 10 },
  },
};
