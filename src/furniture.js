import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, mesh, box, shadowAll } from './materials.js';
import { feltTexture } from './textures.js';

const rb = (w, h, d, r, mat, x = 0, y = 0, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
const fabric = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: feltTexture(2), bumpMap: feltTexture(2), bumpScale: 0.3 });

function item(type, label, g) {
  shadowAll(g);
  const bb = new THREE.Box3().setFromObject(g);
  const size = bb.getSize(new THREE.Vector3());
  const mid = bb.getCenter(new THREE.Vector3());
  g.userData = { isItem: true, type, label, footprint: [size.x, size.z], center: [mid.x, mid.z] };
  g.name = label;
  return g;
}

function legsAt(g, w, d, h, mat, r = 0.02, inset = 0.05) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(r, r * 0.8, h, 12), mat, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset)));
  }
}

export function desk() {
  const g = new THREE.Group();
  const top = M.std('#ece9e2', 0.45), frame = M.std('#1e1e20', 0.4, 0.6);
  g.add(rb(1.6, 0.03, 0.8, 0.008, top, 0, 0.735, 0));
  for (const sx of [-1, 1]) {
    g.add(box(0.05, 0.7, 0.05, frame, sx * 0.72, 0.36, 0));
    g.add(box(0.06, 0.03, 0.7, frame, sx * 0.72, 0.015, 0));
    g.add(box(0.05, 0.04, 0.7, frame, sx * 0.72, 0.7, 0));
  }
  g.add(box(1.4, 0.06, 0.02, frame, 0, 0.68, -0.3));
  // monitor
  g.add(box(0.62, 0.36, 0.025, M.black(0.3), 0, 1.08, -0.25));
  g.add(box(0.6, 0.34, 0.002, M.std('#0d1b2a', 0.15, 0, { emissive: '#1d3557', emissiveIntensity: 0.25 }), 0, 1.08, -0.236));
  g.add(box(0.05, 0.25, 0.03, M.std('#2a2a2c', 0.4, 0.5), 0, 0.87, -0.27));
  g.add(box(0.22, 0.012, 0.18, M.std('#2a2a2c', 0.4, 0.5), 0, 0.756, -0.26));
  g.add(box(0.42, 0.015, 0.13, M.std('#d9d9d9', 0.5), 0, 0.758, 0.05));
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 16), M.std('#d7cbb5', 0.6), 0.55, 0.8, -0.15));
  return item('desk', 'Desk', g);
}

export function chair(color = '#2f3134') {
  const g = new THREE.Group();
  const dark = M.std('#1b1b1c', 0.5, 0.2), chromeM = M.std('#9a9da1', 0.3, 0.9), seatM = fabric(color);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.3, 0.025, 0.04, dark, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15);
    leg.rotation.y = -a; g.add(leg);
    g.add(mesh(new THREE.SphereGeometry(0.028, 12, 8), dark, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), chromeM, 0, 0.26, 0));
  g.add(rb(0.5, 0.07, 0.48, 0.03, seatM, 0, 0.47, 0));
  const back = rb(0.46, 0.52, 0.05, 0.025, seatM, 0, 0.8, 0.25); back.rotation.x = -0.12; g.add(back);
  for (const sx of [-1, 1]) {
    g.add(box(0.03, 0.2, 0.03, dark, sx * 0.27, 0.58, 0.02));
    g.add(rb(0.06, 0.025, 0.24, 0.01, dark, sx * 0.27, 0.68, 0.02));
  }
  return item('chair', 'Office chair', g);
}

export function sofa(color = '#8b8f84') {
  const g = new THREE.Group();
  const f = fabric(color), legM = M.std('#2a2018', 0.5);
  g.add(rb(2.0, 0.22, 0.88, 0.04, f, 0, 0.25, 0));
  for (const sx of [-0.49, 0.49]) g.add(rb(0.96, 0.16, 0.68, 0.06, f, sx, 0.43, 0.08));
  g.add(rb(2.0, 0.44, 0.22, 0.07, f, 0, 0.58, -0.33));
  for (const sx of [-1, 1]) g.add(rb(0.18, 0.52, 0.88, 0.06, f, sx * 0.99, 0.4, 0));
  legsAt(g, 1.9, 0.78, 0.14, legM, 0.02, 0.04);
  // cushions
  const c1 = rb(0.45, 0.42, 0.13, 0.06, fabric('#d9cdb5'), -0.6, 0.66, -0.17); c1.rotation.x = -0.2; g.add(c1);
  const c2 = rb(0.42, 0.4, 0.12, 0.06, fabric('#5d6b73'), 0.62, 0.66, -0.17); c2.rotation.x = -0.2; g.add(c2);
  return item('sofa', 'Sofa', g);
}

export function armchair(color = '#c7b99d') {
  const g = new THREE.Group();
  const f = fabric(color);
  g.add(rb(0.82, 0.22, 0.8, 0.04, f, 0, 0.27, 0));
  g.add(rb(0.62, 0.14, 0.62, 0.05, f, 0, 0.44, 0.06));
  g.add(rb(0.82, 0.5, 0.18, 0.07, f, 0, 0.6, -0.31));
  for (const sx of [-1, 1]) g.add(rb(0.12, 0.38, 0.8, 0.05, f, sx * 0.35, 0.47, 0));
  legsAt(g, 0.74, 0.7, 0.16, M.std('#3a2a1c', 0.5), 0.018, 0.03);
  return item('armchair', 'Armchair', g);
}

export function plant(height = 1.5, seed = 1) {
  const g = new THREE.Group();
  let s = seed * 9301;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.2 - 0.05 * t * t + (i === 0 ? -0.05 : 0), t * 0.42)); }
  pts.unshift(new THREE.Vector2(0, 0));
  g.add(mesh(new THREE.LatheGeometry(pts, 32), M.std(seed % 2 ? '#e9e6df' : '#5b5f63', 0.5)));
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24), M.std('#3a2c22', 1), 0, 0.4, 0));
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3f6b35', roughness: 0.55, side: THREE.DoubleSide });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#557f3e', roughness: 0.55, side: THREE.DoubleSide });
  const stemMat = M.std('#4a5a2e', 0.8);
  const stems = 7;
  const leafGeo = new THREE.SphereGeometry(1, 12, 6);
  for (let i = 0; i < stems; i++) {
    const a = (i / stems) * Math.PI * 2 + r();
    const h = height * (0.55 + r() * 0.45);
    const lean = 0.08 + r() * 0.18;
    const stem = mesh(new THREE.CylinderGeometry(0.008, 0.012, h - 0.4, 6), stemMat, Math.cos(a) * lean / 2, 0.4 + (h - 0.4) / 2, Math.sin(a) * lean / 2);
    stem.rotation.z = Math.cos(a) * -lean; stem.rotation.x = Math.sin(a) * lean;
    g.add(stem);
    const leaves = 5 + (r() * 4 | 0);
    for (let j = 0; j < leaves; j++) {
      const t = 0.35 + (j / leaves) * 0.65;
      const y = 0.4 + (h - 0.4) * t;
      const la = a + (r() - 0.5) * 2.5;
      const leaf = mesh(leafGeo, r() > 0.5 ? leafMat : leafMat2);
      const len = 0.12 + r() * 0.1;
      leaf.scale.set(len, 0.006, len * 0.38);
      leaf.position.set(Math.cos(a) * lean * t + Math.cos(la) * len * 0.8, y, Math.sin(a) * lean * t + Math.sin(la) * len * 0.8);
      leaf.rotation.set(0, -la, -0.35 - r() * 0.4);
      g.add(leaf);
    }
  }
  const it = item('plant', 'Plant', g);
  it.userData.solid = [0.5, 0.5]; // leaves may brush against things, the pot may not
  return it;
}

export function shelf() {
  const g = new THREE.Group();
  const wood = M.wood('#c49a6c');
  const W = 1.2, D = 0.36, H = 1.8, t = 0.025;
  g.add(box(t, H, D, wood, -W / 2 + t / 2, H / 2, 0), box(t, H, D, wood, W / 2 - t / 2, H / 2, 0));
  for (let i = 0; i <= 4; i++) g.add(box(W, t, D, wood, 0, 0.04 + i * ((H - 0.06) / 4), 0));
  g.add(box(W, H, 0.01, M.std('#e6e1d8', 0.8), 0, H / 2, -D / 2 + 0.005));
  const cols = ['#2f3a40', '#c9a27e', '#e6decc', '#7a8a7f', '#a35d3f', '#3f4f6b', '#d8d2c4'];
  let k = 0;
  for (let i = 0; i < 4; i++) {
    const y0 = 0.04 + i * ((H - 0.06) / 4) + t / 2;
    let x = -W / 2 + 0.06;
    const end = i % 2 ? 0.1 : 0.45;
    while (x < end) {
      const bw = 0.025 + ((k * 37) % 5) * 0.008, bh = 0.2 + ((k * 13) % 7) * 0.015;
      g.add(box(bw, bh, 0.22, M.std(cols[k % cols.length], 0.7), x + bw / 2, y0 + bh / 2, 0.02));
      x += bw + 0.004; k++;
    }
    if (i % 2) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.16, 20), M.std('#efe9df', 0.4), 0.35, y0 + 0.08, 0));
    else g.add(mesh(new THREE.SphereGeometry(0.07, 20, 12), M.std('#b5764f', 0.5), 0.5, y0 + 0.07, 0));
  }
  return item('shelf', 'Shelf', g);
}

export function meetingTable() {
  const g = new THREE.Group();
  const top = M.wood('#c49a6c'), frame = M.std('#1e1e20', 0.4, 0.6);
  g.add(rb(2.4, 0.04, 1.1, 0.015, top, 0, 0.74, 0));
  for (const sx of [-1, 1]) {
    g.add(box(0.06, 0.72, 0.06, frame, sx * 0.9, 0.36, 0));
    g.add(box(0.08, 0.03, 0.8, frame, sx * 0.9, 0.015, 0));
  }
  for (const [x, z, ry] of [[-0.75, 0.75, 0], [0, 0.75, 0], [0.75, 0.75, 0], [-0.75, -0.75, Math.PI], [0, -0.75, Math.PI], [0.75, -0.75, Math.PI]]) {
    const c = chair('#3b3e42'); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
  }
  g.add(box(0.7, 0.012, 0.3, M.std('#d9d9d9', 0.4), 0.3, 0.765, 0));
  return item('meeting', 'Meeting table', g);
}

export function coffeeTable() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 48), M.wood('#b7895c'), 0, 0.42, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.4, 24), M.std('#1e1e20', 0.4, 0.6), 0, 0.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 20), M.std('#e9e6df', 0.3), 0.15, 0.5, 0.05));
  return item('coffee', 'Coffee table', g);
}

export function floorLamp() {
  const g = new THREE.Group();
  const metal = M.std('#1e1e20', 0.35, 0.8);
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 32), metal, 0, 0.01, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 12), metal, 0, 0.76, 0));
  const shade = mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.28, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: 0.25 }), 0, 1.5, 0);
  g.add(shade);
  const l = new THREE.PointLight('#ffcf8a', 0.0, 4, 2); l.position.set(0, 1.45, 0); g.add(l);
  g.userData.lamp = l;
  const it = item('lamp', 'Floor lamp', g);
  it.userData.lamp = l;
  return it;
}

export function bed() {
  const g = new THREE.Group();
  const wood = M.wood('#8a6446');
  g.add(rb(1.7, 0.3, 2.1, 0.03, wood, 0, 0.2, 0));
  g.add(rb(1.62, 0.24, 2.0, 0.08, M.std('#f4f2ee', 0.9), 0, 0.46, 0.02));
  g.add(rb(1.64, 0.06, 1.3, 0.03, fabric('#c8b89a'), 0, 0.59, 0.35));
  g.add(rb(1.8, 1.0, 0.08, 0.03, fabric('#6e7568'), 0, 0.75, -1.06));
  for (const sx of [-0.4, 0.4]) g.add(rb(0.62, 0.16, 0.38, 0.07, M.std('#ffffff', 0.9), sx, 0.64, -0.72));
  return item('bed', 'Double bed', g);
}

export function nightstand() {
  const g = new THREE.Group();
  g.add(rb(0.48, 0.5, 0.4, 0.01, M.wood('#8a6446'), 0, 0.25, 0));
  g.add(box(0.4, 0.004, 0.005, M.std('#1e1e20', 0.3, 0.8), 0, 0.38, 0.202));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.25, 20), M.std('#efe6d6', 0.9, 0, { emissive: '#ffcf8a', emissiveIntensity: 0.2 }), 0, 0.65, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), M.std('#1e1e20', 0.4, 0.6), 0, 0.515, 0));
  return item('nightstand', 'Nightstand', g);
}

export const LIBRARY = [
  { type: 'desk', label: 'Desk', icon: '▭', make: desk },
  { type: 'chair', label: 'Chair', icon: '◒', make: () => chair() },
  { type: 'sofa', label: 'Sofa', icon: '⌂', make: () => sofa() },
  { type: 'armchair', label: 'Armchair', icon: '◧', make: () => armchair() },
  { type: 'plant', label: 'Plant', icon: '❦', make: () => plant(1.5, (Math.random() * 9 | 0) + 1) },
  { type: 'shelf', label: 'Shelf', icon: '▤', make: shelf },
  { type: 'meeting', label: 'Meeting table', icon: '▬', make: meetingTable },
  { type: 'coffee', label: 'Coffee table', icon: '◯', make: coffeeTable },
  { type: 'lamp', label: 'Floor lamp', icon: '⚲', make: floorLamp },
  { type: 'bed', label: 'Bed', icon: '▣', make: bed },
  { type: 'nightstand', label: 'Nightstand', icon: '▫', make: nightstand },
];
