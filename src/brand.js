import * as THREE from 'three';
import { CONFIG } from './config.js';
import { logoTexture } from './textures.js';

// Resolve asset paths relative to the deployed base (works under any sub-path / iframe)
const url = (p) => (p && !/^(https?:|data:|blob:|\/)/.test(p) ? import.meta.env.BASE_URL + p : p);

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) return reject(new Error('no logo path'));
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url(src);
  });
}

const L = CONFIG.brand.logo;
let aspect = L.aspect || 4;

// Logo images used by UI / exports (null if missing -> text fallback)
export const logoImages = { dark: null, light: null };
export const logoReady = Promise.allSettled([
  loadImage(L.dark).then((i) => (logoImages.dark = i)),
  loadImage(L.light).then((i) => (logoImages.light = i)),
]);

// ---- shared texture for the logo printed on the pod glass ----
const podMeshes = new Set();
let podTex = null;
function podTexture() {
  if (podTex) return podTex;
  podTex = new THREE.Texture();
  podTex.colorSpace = THREE.SRGBColorSpace;
  podTex.anisotropy = 16;                  // clamped to GPU max by three.js
  podTex.generateMipmaps = true;
  podTex.minFilter = THREE.LinearMipmapLinearFilter;
  podTex.magFilter = THREE.LinearFilter;
  loadImage(L.podGlass || L.light)
    .then((img) => {
      // draw into a power-of-two canvas with a little padding for clean mipmaps
      const W = 2048, H = Math.pow(2, Math.ceil(Math.log2(W / (img.width / img.height))));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const pad = 0.02;
      g.drawImage(img, W * pad, H * pad, W * (1 - 2 * pad), H * (1 - 2 * pad));
      aspect = img.width / img.height;
      podTex.image = c; podTex.needsUpdate = true;
      podMeshes.forEach(fitMesh);
    })
    .catch(() => {
      const t = logoTexture(CONFIG.brand.logoText, '#f4f4f4');
      podTex.image = t.image; podTex.needsUpdate = true;
      aspect = 4; podMeshes.forEach(fitMesh);
    });
  return podTex;
}

function fitMesh(m) { m.scale.set(m.userData.logoWidth, m.userData.logoWidth / aspect, 1); }

/** Plane carrying the logo, `width` metres wide, height follows the logo aspect ratio. */
export function createLogoMesh(width) {
  const mat = new THREE.MeshBasicMaterial({
    map: podTexture(), color: L.podGlassTint || '#ffffff', transparent: true, opacity: L.podGlassOpacity ?? 0.95,
    depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.userData.logoWidth = width;
  fitMesh(m);
  podMeshes.add(m);
  return m;
}

/** Put the dark logo into a DOM element (falls back to the logo text). */
export function mountHeaderLogo(el) {
  el.textContent = CONFIG.brand.logoText;
  if (!L.dark) return;
  const img = new Image();
  img.src = url(L.dark); img.alt = CONFIG.brand.logoText; img.className = 'brand-logo';
  img.onload = () => { el.textContent = ''; el.appendChild(img); };
}
