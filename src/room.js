import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { M, mesh, box, shadowAll } from './materials.js';
import { carpetTexture, herringboneTexture, slatTexture, skyTexture, artTexture } from './textures.js';

RectAreaLightUniformsLib.init();

const frameMat = () => M.std('#1a1a1b', 0.35, 0.6);

/** A wall that can be hidden when the camera is behind it (dollhouse cut-away). */
function wallEntry(obj, normal, point) {
  return { obj, normal: new THREE.Vector3(...normal), point: new THREE.Vector3(...point) };
}

/** Floor rectangle of a partition, for collision checks (see placement.js). */
const partitionShape = (x, z, len, axis) => ({ x, z, hw: axis === 'x' ? len / 2 : 0.025, hd: axis === 'x' ? 0.025 : len / 2, rot: 0 });

/** Black-framed glass partition along X or Z. */
function glassPartition(len, h, axis = 'x', { door = null } = {}) {
  const g = new THREE.Group();
  const fm = frameMat();
  const glass = M.glass(0.1, '#e8f0f0');
  const along = (w, hh, d) => (axis === 'x' ? [w, hh, d] : [d, hh, w]);
  const at = (a, y) => (axis === 'x' ? [a, y, 0] : [0, y, a]);
  const panel = 1.2;
  const n = Math.max(1, Math.round(len / panel));
  const pw = len / n;
  for (let i = 0; i <= n; i++) g.add(box(...along(0.04, h, 0.05), fm, ...at(-len / 2 + i * pw, h / 2)));
  g.add(box(...along(len, 0.05, 0.05), fm, ...at(0, h - 0.025)));
  g.add(box(...along(len, 0.05, 0.05), fm, ...at(0, 0.025)));
  g.add(box(...along(len, 0.025, 0.04), fm, ...at(0, 2.2)));
  const gl = box(...along(len, h, 0.012), glass, ...at(0, h / 2));
  gl.renderOrder = 1; g.add(gl);
  return g;
}

function windowWall(len, h, axis, skyMode) {
  // full-height glazing with black mullions + outdoor backdrop behind
  const g = new THREE.Group();
  const fm = frameMat();
  const sill = 0.35, head = h - 0.25;
  const along = (w, hh, d) => (axis === 'x' ? [w, hh, d] : [d, hh, w]);
  const at = (a, y, o = 0) => (axis === 'x' ? [a, y, o] : [o, y, a]);
  const wallMat = M.std('#efede8', 0.9);
  g.add(box(...along(len, sill, 0.2), wallMat, ...at(0, sill / 2)));
  g.add(box(...along(len, h - head, 0.2), wallMat, ...at(0, (h + head) / 2)));
  const n = Math.round(len / 1.5);
  for (let i = 0; i <= n; i++) g.add(box(...along(0.06, head - sill, 0.12), fm, ...at(-len / 2 + (i * len) / n, (sill + head) / 2)));
  g.add(box(...along(len, 0.06, 0.12), fm, ...at(0, sill + 0.03)));
  g.add(box(...along(len, 0.06, 0.12), fm, ...at(0, head - 0.03)));
  g.add(box(...along(len, 0.04, 0.1), fm, ...at(0, head - 0.55)));
  const glass = box(...along(len, head - sill, 0.01), M.glass(0.06, '#dfeaf0'), ...at(0, (sill + head) / 2));
  g.add(glass);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture(skyMode), toneMapped: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(len * 2.2, h * 2.2), skyMat);
  if (axis === 'x') sky.position.set(0, h * 0.75, -6); else { sky.rotation.y = Math.PI / 2; sky.position.set(-6, h * 0.75, 0); }
  sky.userData.noShadow = true;
  g.add(sky);
  g.userData.sky = skyMat; g.userData.skyMesh = sky;
  return g;
}

function ceilingWithLights(w, d, h, rows, { stripLen = 2.4 } = {}) {
  const g = new THREE.Group();
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.std('#f3f3f1', 0.95));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h; g.add(ceil);
  const stripMat = M.emissive('#f4f6ff', 4);
  const strips = [];
  for (const [x, z] of rows) {
    const s = box(0.08, 0.03, stripLen, stripMat, x, h - 0.02, z);
    s.castShadow = false; g.add(s); strips.push(s);
  }
  g.userData = { ceil, stripMat };
  return g;
}

function rug(w, d, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), new THREE.MeshStandardMaterial({ color, roughness: 1, map: carpetTexture(2) }));
  m.position.y = 0.005; m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */

export function buildOffice() {
  const W = 16, D = 11, H = 3.0;
  const g = new THREE.Group();
  const walls = [];

  // floor: light grey carpet
  const floorMat = new THREE.MeshStandardMaterial({ color: '#a3a39f', roughness: 1, map: carpetTexture(10) });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.isFloor = true;
  g.add(floor);

  // glass meeting room in back-left corner with herringbone oak floor
  const mrX0 = -W / 2, mrX1 = -1.2, mrZ0 = -D / 2, mrZ1 = -1.6;
  const hb = new THREE.Mesh(new THREE.PlaneGeometry(mrX1 - mrX0, mrZ1 - mrZ0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, map: herringboneTexture([2.5, 1.6]) }));
  hb.rotation.x = -Math.PI / 2; hb.position.set((mrX0 + mrX1) / 2, 0.003, (mrZ0 + mrZ1) / 2); hb.receiveShadow = true;
  g.add(hb);
  const p1 = glassPartition(mrX1 - mrX0, H, 'x'); p1.position.set((mrX0 + mrX1) / 2, 0, mrZ1); g.add(p1);
  const p2 = glassPartition(mrZ1 - mrZ0, H, 'z'); p2.position.set(mrX1, 0, (mrZ0 + mrZ1) / 2); g.add(p2);
  // second small focus room back-right
  const fr = glassPartition(3.6, H, 'z'); fr.position.set(4.4, 0, -D / 2 + 1.8); g.add(fr);
  const fr2 = glassPartition(3.6, H, 'x'); fr2.position.set(6.2, 0, -D / 2 + 3.6); g.add(fr2);
  const hb2 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, map: herringboneTexture([1.2, 1.2]) }));
  hb2.rotation.x = -Math.PI / 2; hb2.position.set(6.2, 0.003, -D / 2 + 1.8); hb2.receiveShadow = true; g.add(hb2);

  // back wall = windows
  const back = windowWall(W, H, 'x', 'day'); back.position.z = -D / 2 - 0.1; g.add(back);
  walls.push(wallEntry(back, [0, 0, 1], [0, 0, -D / 2]));
  // left wall: plaster + oak slat accent + art
  const left = new THREE.Group();
  left.add(box(0.2, H, D, M.std('#ece9e3', 0.92), 0, H / 2, 0));
  const slat = box(0.04, H - 0.2, 3.2, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, map: slatTexture([8, 1]) }), 0.12, H / 2 - 0.1, 2.0);
  left.add(slat);
  const art = box(0.03, 0.9, 0.72, new THREE.MeshStandardMaterial({ map: artTexture(3), roughness: 0.7 }), 0.12, 1.6, -0.6);
  left.add(art);
  left.position.x = -W / 2 - 0.1; g.add(left);
  walls.push(wallEntry(left, [1, 0, 0], [-W / 2, 0, 0]));
  // right wall: windows
  const right = windowWall(D, H, 'z', 'day'); right.rotation.y = Math.PI; right.position.x = W / 2 + 0.1; g.add(right);
  walls.push(wallEntry(right, [-1, 0, 0], [W / 2, 0, 0]));
  // front wall (usually cut away)
  const front = new THREE.Group();
  front.add(box(W, H, 0.2, M.std('#ece9e3', 0.92), 0, H / 2, 0));
  front.position.z = D / 2 + 0.1; g.add(front);
  walls.push(wallEntry(front, [0, 0, -1], [0, 0, D / 2]));

  // ceiling with linear LED strips
  const rows = [];
  for (let x = -6; x <= 6; x += 3) for (let z = -3; z <= 3.5; z += 3.2) rows.push([x, z]);
  const ceiling = ceilingWithLights(W, D, H, rows);
  g.add(ceiling);

  // a few soft area lights matching the strips
  const areaLights = [];
  for (const [x, z] of [[-4, -1], [2, -1], [-4, 3], [2, 3], [6, 2]]) {
    const l = new THREE.RectAreaLight('#f4f6ff', 1.6, 1.2, 3.0);
    l.userData.base = l.intensity; l.position.set(x, H - 0.05, z); l.lookAt(x, 0, z);
    g.add(l); areaLights.push(l);
  }

  shadowAll(g, true, true);
  ceiling.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  [back, right].forEach((w) => w.traverse((o) => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') { o.castShadow = false; o.receiveShadow = false; } }));

  const skies = [back.userData.sky, right.userData.sky];
  return {
    id: 'office', group: g,
    obstacles: [
      partitionShape((mrX0 + mrX1) / 2, mrZ1, mrX1 - mrX0, 'x'), partitionShape(mrX1, (mrZ0 + mrZ1) / 2, mrZ1 - mrZ0, 'z'),
      partitionShape(4.4, -D / 2 + 1.8, 3.6, 'z'), partitionShape(6.2, -D / 2 + 3.6, 3.6, 'x'),
    ],
    walls, ceiling, size: { W, D, H },
    bounds: { minX: -W / 2 + 0.05, maxX: W / 2 - 0.05, minZ: -D / 2 + 0.05, maxZ: D / 2 - 0.05 },
    sun: { dir: new THREE.Vector3(8, 5, -3.5).normalize() },
    areaLights, skies, skyMeshes: [back.userData.skyMesh, right.userData.skyMesh], stripMat: ceiling.userData.stripMat,
    // default furniture (type, x, z, rotY degrees)
    layout: [
      ['meeting', -4.6, -3.6, 0], ['plant', -7.4, -5.0, 0], ['plant', -1.8, -2.1, 0],
      ['desk', 2.2, 0.6, 0], ['chair', 2.2, 1.25, 0], ['desk', 3.8, 0.6, 0], ['chair', 3.8, 1.25, 0],
      ['desk', 2.2, -0.45, 180], ['chair', 2.2, -1.1, 180], ['desk', 3.8, -0.45, 180], ['chair', 3.8, -1.1, 180],
      ['desk', 2.2, 3.2, 0], ['chair', 2.2, 3.85, 0], ['desk', 3.8, 3.2, 0], ['chair', 3.8, 3.85, 0],
      ['plant', 5.2, 0.05, 0], ['plant', 0.9, 3.0, 0],
      ['sofa', -7.2, 2.0, 90], ['coffee', -5.9, 2.0, 0], ['armchair', -5.6, 3.6, 200], ['lamp', -7.5, 3.6, 0],
      ['shelf', 6.0, -2.3, 0], ['plant', 7.3, -2.2, 0], ['plant', 7.4, 4.8, 0],
      ['desk', 6.2, -4.3, 0], ['chair', 6.2, -3.6, 0],
    ],
    pod: { x: -2.4, z: 1.2, rot: 20 },
  };
}

export function buildHotel() {
  const W = 6.5, D = 5.5, H = 2.8;
  const g = new THREE.Group();
  const walls = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, map: herringboneTexture([2, 2]) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.isFloor = true; g.add(floor);
  const r = rug(3.2, 2.4, '#b8ad9a'); r.position.set(-0.4, 0.005, -0.3); g.add(r);

  const back = new THREE.Group();
  back.add(box(W, H, 0.2, M.std('#e7e1d6', 0.9), 0, H / 2, 0));
  const panel = box(3.0, 1.4, 0.04, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, map: slatTexture([6, 1]) }), -0.6, 1.15, 0.12);
  back.add(panel);
  back.position.z = -D / 2 - 0.1; g.add(back);
  walls.push(wallEntry(back, [0, 0, 1], [0, 0, -D / 2]));
  const right = windowWall(D, H, 'z', 'day'); right.rotation.y = Math.PI; right.position.x = W / 2 + 0.1; g.add(right);
  walls.push(wallEntry(right, [-1, 0, 0], [W / 2, 0, 0]));
  const left = new THREE.Group();
  left.add(box(0.2, H, D, M.std('#e7e1d6', 0.9), 0, H / 2, 0));
  left.add(box(0.03, 0.8, 0.6, new THREE.MeshStandardMaterial({ map: artTexture(5), roughness: 0.7 }), 0.12, 1.5, 0.5));
  left.position.x = -W / 2 - 0.1; g.add(left);
  walls.push(wallEntry(left, [1, 0, 0], [-W / 2, 0, 0]));
  const front = new THREE.Group();
  front.add(box(W, H, 0.2, M.std('#e7e1d6', 0.9), 0, H / 2, 0));
  front.position.z = D / 2 + 0.1; g.add(front);
  walls.push(wallEntry(front, [0, 0, -1], [0, 0, D / 2]));

  const ceiling = ceilingWithLights(W, D, H, [[-1.2, 0], [1.6, 0]], { stripLen: 1.6 });
  g.add(ceiling);
  const areaLights = [];
  for (const [x, z] of [[-1.2, 0], [1.6, 0]]) {
    const l = new THREE.RectAreaLight('#fff1dd', 1.6, 0.8, 1.6);
    l.userData.base = l.intensity; l.position.set(x, H - 0.05, z); l.lookAt(x, 0, z); g.add(l); areaLights.push(l);
  }
  shadowAll(g, true, true);
  ceiling.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  right.traverse((o) => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') { o.castShadow = false; o.receiveShadow = false; } });
  return {
    id: 'hotel', group: g, obstacles: [], walls, ceiling, size: { W, D, H },
    bounds: { minX: -W / 2 + 0.05, maxX: W / 2 - 0.05, minZ: -D / 2 + 0.05, maxZ: D / 2 - 0.05 },
    sun: { dir: new THREE.Vector3(7, 6, 1).normalize() },
    areaLights, skies: [right.userData.sky], skyMeshes: [right.userData.skyMesh], stripMat: ceiling.userData.stripMat,
    layout: [
      ['bed', -0.6, -1.5, 0], ['nightstand', -1.85, -2.4, 0], ['nightstand', 0.65, -2.4, 0],
      ['armchair', 2.2, 1.4, 230], ['lamp', 2.8, 2.3, 0], ['plant', 2.8, -2.4, 0], ['desk', -2.3, 1.6, 90], ['chair', -1.75, 1.6, 90],
    ],
    pod: { x: 1.7, z: -1.5, rot: -30 },
    hero: { dist: 4.8, side: 0.6, y: 1.9 },
  };
}

/** An empty room in the visitor's own size: windows at the back, plain walls, booth near the back wall. */
export function buildCustom({ W, D, H }) {
  const g = new THREE.Group();
  const wall = M.std('#ece9e3', 0.92);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#a3a39f', roughness: 1, map: carpetTexture(Math.max(2, Math.round(Math.max(W, D) * 0.6))) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.isFloor = true; g.add(floor);

  const back = windowWall(W, H, 'x', 'day'); back.position.z = -D / 2 - 0.1; g.add(back);
  const left = box(0.2, H, D, wall, -W / 2 - 0.1, H / 2, 0), right = box(0.2, H, D, wall, W / 2 + 0.1, H / 2, 0), front = box(W, H, 0.2, wall, 0, H / 2, D / 2 + 0.1);
  g.add(left, right, front);
  const walls = [
    wallEntry(back, [0, 0, 1], [0, 0, -D / 2]), wallEntry(left, [1, 0, 0], [-W / 2, 0, 0]),
    wallEntry(right, [-1, 0, 0], [W / 2, 0, 0]), wallEntry(front, [0, 0, -1], [0, 0, D / 2]),
  ];

  // light strips about 3 m apart, and at most four soft area lights whatever the size
  const spread = (len, n) => Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * len);
  const rows = spread(W, Math.max(1, Math.round(W / 3))).flatMap((x) => spread(D, Math.max(1, Math.round(D / 3.2))).map((z) => [x, z]));
  const ceiling = ceilingWithLights(W, D, H, rows, { stripLen: Math.min(2.4, D * 0.5) }); g.add(ceiling);
  const areaLights = [];
  for (const x of spread(W, W > 6 ? 2 : 1)) for (const z of spread(D, D > 6 ? 2 : 1)) {
    const l = new THREE.RectAreaLight('#f4f6ff', 1.6, Math.min(1.2, W * 0.4), Math.min(3, D * 0.5));
    l.userData.base = l.intensity; l.position.set(x, H - 0.05, z); l.lookAt(x, 0, z); g.add(l); areaLights.push(l);
  }

  shadowAll(g, true, true);
  ceiling.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  back.traverse((o) => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') { o.castShadow = false; o.receiveShadow = false; } });
  return {
    id: 'custom', group: g, obstacles: [], walls, ceiling, size: { W, D, H },
    bounds: { minX: -W / 2 + 0.05, maxX: W / 2 - 0.05, minZ: -D / 2 + 0.05, maxZ: D / 2 - 0.05 },
    sun: { dir: new THREE.Vector3(5, 6, -5).normalize() },
    areaLights, skies: [back.userData.sky], skyMeshes: [back.userData.skyMesh], stripMat: ceiling.userData.stripMat,
    layout: [], pod: { x: 0, z: -D / 2 + 0.8, rot: 0 },
  };
}

export const ROOMS = { office: { label: 'Office', build: buildOffice }, hotel: { label: 'Hotel room', build: buildHotel }, custom: { label: 'Your room', build: buildCustom } };
