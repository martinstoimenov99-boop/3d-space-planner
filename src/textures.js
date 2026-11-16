import * as THREE from 'three';

// Deterministic PRNG so textures look the same every load
function rng(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function finish(c, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const cache = new Map();
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// Fine speckled fibre noise (felt / carpet). Greyscale, multiply with material colour.
export function feltTexture(scale = 1) {
  return cached('felt' + scale, () => {
    const c = canvas(512), g = c.getContext('2d'), r = rng(7);
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      const v = 150 + r() * 105 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      const x = r() * 512, y = r() * 512, a = r() * Math.PI;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillRect(-2, 0, 3 + r() * 4, 1);
      g.restore();
    }
    return finish(c, { repeat: [scale, scale] });
  });
}

export function carpetTexture(repeat = 6) {
  return cached('carpet' + repeat, () => {
    const c = canvas(512), g = c.getContext('2d'), r = rng(3);
    g.fillStyle = '#c9c9c7'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 60000; i++) {
      const v = 160 + r() * 80 | 0;
      g.fillStyle = `rgba(${v},${v},${v - 4},0.55)`;
      g.fillRect(r() * 512, r() * 512, 1.5, 1.5);
    }
    // subtle loop-pile rows
    g.globalAlpha = 0.06; g.fillStyle = '#000';
    for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 512, 1);
    return finish(c, { repeat: [repeat, repeat] });
  });
}

function woodGrain(g, x, y, w, h, base, r, vertical = false) {
  g.fillStyle = base; g.fillRect(x, y, w, h);
  const lines = 30;
  for (let i = 0; i < lines; i++) {
    const p = r();
    g.strokeStyle = `rgba(60,35,15,${0.05 + r() * 0.12})`;
    g.lineWidth = 0.5 + r() * 1.6;
    g.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const wob = Math.sin(t * 6 + p * 20) * 2 + Math.sin(t * 17 + p * 5) * 0.8;
      if (vertical) g.lineTo(x + p * w + wob, y + t * h); else g.lineTo(x + t * w, y + p * h + wob);
    }
    g.stroke();
  }
}

// Light/neutral wood grain, multiply by material colour
export function woodTexture() {
  return cached('wood', () => {
    const c = canvas(512), g = c.getContext('2d'), r = rng(11);
    woodGrain(g, 0, 0, 512, 512, '#f0f0f0', r);
    return finish(c);
  });
}

// Plank floor (oak), ~ 18 cm planks
export function plankFloorTexture(repeat = [4, 4]) {
  return cached('planks' + repeat, () => {
    const c = canvas(1024), g = c.getContext('2d'), r = rng(5);
    const rows = 8, ph = 1024 / rows;
    for (let row = 0; row < rows; row++) {
      let x = -r() * 400;
      while (x < 1024) {
        const len = 300 + r() * 400;
        const tone = 0.88 + r() * 0.2;
        const cr = 205 * tone | 0, cg = 165 * tone | 0, cb = 118 * tone | 0;
        woodGrain(g, x, row * ph, len, ph, `rgb(${cr},${cg},${cb})`, r);
        g.fillStyle = 'rgba(40,25,10,0.35)';
        g.fillRect(x, row * ph, 2, ph);
        x += len;
      }
      g.fillStyle = 'rgba(40,25,10,0.35)';
      g.fillRect(0, row * ph, 1024, 2);
    }
    return finish(c, { repeat });
  });
}

// Vertical wood slats (accent wall)
export function slatTexture(repeat = [6, 1]) {
  return cached('slat' + repeat, () => {
    const c = canvas(256, 512), g = c.getContext('2d'), r = rng(9);
    woodGrain(g, 0, 0, 256, 512, '#b98a5a', r, true);
    g.fillStyle = 'rgba(25,15,5,0.85)';
    for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 14, 512);
    return finish(c, { repeat });
  });
}

// Fine horizontal brushed-metal streaks (used as roughness/bump variation)
export function brushedTexture() {
  return cached('brushed', () => {
    const c = canvas(512), g = c.getContext('2d'), r = rng(13);
    g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3000; i++) {
      const v = 100 + r() * 60 | 0;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(0, r() * 512, 512, 0.6 + r());
    }
    return finish(c, { srgb: false });
  });
}

// Outdoor backdrop seen through the windows (day / evening)
export function skyTexture(mode = 'day') {
  return cached('sky' + mode, () => {
    const c = canvas(2048, 512), g = c.getContext('2d'), r = rng(21);
    const grad = g.createLinearGradient(0, 0, 0, 512);
    if (mode === 'day') {
      grad.addColorStop(0, '#9cc4ea'); grad.addColorStop(0.65, '#dfeefa'); grad.addColorStop(1, '#f2f6f8');
    } else {
      grad.addColorStop(0, '#1b2140'); grad.addColorStop(0.55, '#5a4a6e'); grad.addColorStop(0.85, '#e0875a'); grad.addColorStop(1, '#f2b27a');
    }
    g.fillStyle = grad; g.fillRect(0, 0, 2048, 512);
    // city silhouette
    let x = 0;
    while (x < 2048) {
      const w = 60 + r() * 140, h = 90 + r() * 260;
      const tone = mode === 'day' ? `rgba(${150 + r() * 40 | 0},${165 + r() * 35 | 0},${180 + r() * 30 | 0},0.9)` : `rgba(${25 + r() * 20 | 0},${25 + r() * 20 | 0},${40 + r() * 20 | 0},1)`;
      g.fillStyle = tone; g.fillRect(x, 512 - h, w, h);
      // windows
      for (let wy = 512 - h + 12; wy < 500; wy += 18) for (let wx = x + 8; wx < x + w - 10; wx += 16) {
        if (mode === 'day') { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(wx, wy, 8, 10); }
        else if (r() < 0.45) { g.fillStyle = `rgba(255,${200 + r() * 40 | 0},140,${0.5 + r() * 0.5})`; g.fillRect(wx, wy, 8, 10); }
      }
      x += w + r() * 20;
    }
    // trees in foreground
    for (let i = 0; i < 40; i++) {
      const tx = r() * 2048, ty = 470 + r() * 40, tr = 30 + r() * 50;
      g.fillStyle = mode === 'day' ? `rgba(${70 + r() * 30 | 0},${110 + r() * 30 | 0},${60 + r() * 20 | 0},0.95)` : 'rgba(15,18,22,1)';
      g.beginPath(); g.arc(tx, ty, tr, 0, Math.PI * 2); g.fill();
    }
    const t = finish(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}

// Logo text as transparent texture
export function logoTexture(text, color = '#ffffff', { width = 1024, height = 256, font = '700 150px "Helvetica Neue", Arial, sans-serif' } = {}) {
  return cached('logo' + text + color, () => {
    const c = canvas(width, height), g = c.getContext('2d');
    g.clearRect(0, 0, width, height);
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, width / 2, height / 2 + 6);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  });
}

// Simple painted artwork / framed print
export function artTexture(seed = 1) {
  return cached('art' + seed, () => {
    const c = canvas(512, 640), g = c.getContext('2d'), r = rng(seed * 31);
    g.fillStyle = '#efe9df'; g.fillRect(0, 0, 512, 640);
    const cols = ['#c9a27e', '#2f3a40', '#9fb0a3', '#d9b38c', '#6f7f86', '#e6decc'];
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.globalAlpha = 0.85;
      g.beginPath(); g.arc(80 + r() * 350, 80 + r() * 480, 40 + r() * 140, 0, Math.PI * 2); g.fill();
    }
    return finish(c);
  });
}

// Herringbone/chevron oak parquet (columns of planks sloping alternately)
export function herringboneTexture(repeat = [3, 3]) {
  return cached('herring' + repeat, () => {
    const S = 1024, c = canvas(S), g = c.getContext('2d'), r = rng(17);
    const cw = 128, h = 46;
    for (let col = 0; col < S / cw; col++) {
      const slope = col % 2 ? -1 : 1;
      g.save();
      g.beginPath(); g.rect(col * cw, 0, cw, S); g.clip();
      g.setTransform(1, slope, 0, 1, col * cw, slope < 0 ? cw : 0);
      for (let y = -cw - 2 * h; y < S + cw + 2 * h; y += h) {
        const tone = 0.84 + r() * 0.24;
        woodGrain(g, 0, y, cw, h, `rgb(${200 * tone | 0},${156 * tone | 0},${106 * tone | 0})`, r);
        g.fillStyle = 'rgba(50,30,12,0.45)'; g.fillRect(0, y, cw, 1.6);
      }
      g.restore();
      g.fillStyle = 'rgba(50,30,12,0.45)'; g.fillRect(col * cw, 0, 1.6, S);
    }
    return finish(c, { repeat });
  });
}

// Radial soft shadow for contact under objects
export function blobTexture() {
  return cached('blob', () => {
    const c = canvas(256), g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
