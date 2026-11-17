import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { CONFIG } from './config.js';
import { createPod } from './pod.js';
import { LIBRARY } from './furniture.js';
import { ROOMS } from './room.js';
import { skyTexture } from './textures.js';
import { exportImage, recordOrbitVideo, downloadBlob } from './export.js';
import { logoImages, logoReady, mountHeaderLogo } from './brand.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- renderer
const canvas = $('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.brand.colors.paper);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 200);
camera.position.set(4.5, 3.2, 8.5);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.2;
controls.maxDistance = 26;
controls.target.set(-1.5, 1.1, 1);

// post-processing: ambient occlusion for contact shadows (toggle with ?ao=0)
const useAO = params.has('ao') ? params.get('ao') !== '0' : !matchMedia('(pointer: coarse)').matches; // off on phones/tablets by default
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 1, 1);
gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
gtao.blendIntensity = 0.85;
composer.addPass(gtao);
composer.addPass(new OutputPass());

// lights
const hemi = new THREE.HemisphereLight('#ffffff', '#b9ad98', 0.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3e2', 3);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- state
const itemsGroup = new THREE.Group();
scene.add(itemsGroup);
let room = null;
let selected = null;
let lightingId = params.get('light') === 'evening' ? 'evening' : CONFIG.scene.defaultLighting;
let snap = { on: true, step: CONFIG.scene.snapStep };
let lastPod = null;
let podFinish = {
  exterior: params.get('finish') || CONFIG.pod.defaults.exterior,
  felt: params.get('felt') || CONFIG.pod.defaults.felt,
  wood: params.get('wood') || CONFIG.pod.defaults.wood,
};

// selection indicator (floor brackets)
const selMat = new THREE.LineBasicMaterial({ color: CONFIG.brand.colors.ink, transparent: true, opacity: 0.85, depthTest: false });
const selBox = new THREE.LineSegments(new THREE.BufferGeometry(), selMat);
selBox.renderOrder = 10; selBox.visible = false;
scene.add(selBox);
const grid = new THREE.GridHelper(40, 400, '#8a8172', '#b5ab98');
grid.material.transparent = true; grid.material.opacity = 0.0; grid.position.y = 0.012; grid.visible = false;
scene.add(grid);

function setSelBox(obj) {
  if (!obj) { selBox.visible = false; return; }
  const [w, d] = obj.userData.footprint;
  const hw = w / 2 + 0.05, hd = d / 2 + 0.05, c = Math.min(0.25, w * 0.3, d * 0.3);
  const pts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * hw, z = sz * hd;
    pts.push(x, 0, z, x - sx * c, 0, z, x, 0, z, x, 0, z - sz * c);
  }
  selBox.geometry.dispose();
  selBox.geometry = new THREE.BufferGeometry();
  selBox.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  selBox.visible = true;
}

// ---------------------------------------------------------------- items
function halfExtents(obj) {
  const [w, d] = obj.userData.footprint;
  const c = Math.abs(Math.cos(obj.rotation.y)), s = Math.abs(Math.sin(obj.rotation.y));
  return [c * w / 2 + s * d / 2, s * w / 2 + c * d / 2];
}

function clampToRoom(obj) {
  if (!room) return;
  const b = room.bounds, [hx, hz] = halfExtents(obj);
  obj.position.x = THREE.MathUtils.clamp(obj.position.x, b.minX + hx, b.maxX - hx);
  obj.position.z = THREE.MathUtils.clamp(obj.position.z, b.minZ + hz, b.maxZ - hz);
}

function snapValue(v) { return snap.on ? Math.round(v / snap.step) * snap.step : v; }

function addItem(obj, x = 0, z = 0, rotDeg = 0) {
  obj.position.set(x, 0, z);
  obj.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  clampToRoom(obj);
  itemsGroup.add(obj);
  if (obj.userData.type === 'pod') { lastPod = obj; applyLightingToPod(obj); }
  if (obj.userData.lamp) obj.userData.lamp.intensity = lightingId === 'evening' ? 6 : 0;
  return obj;
}

function makePod() {
  return createPod({ state: { ...CONFIG.pod.defaults, ...podFinish } });
}

function spawnPoint() {
  // centre of the current view projected onto the floor, snapped
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0.2, -0.25), camera);
  const p = new THREE.Vector3();
  ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
  return [snapValue(p.x || 0), snapValue(p.z || 0)];
}

function select(obj) {
  selected = obj;
  setSelBox(obj);
  $('selName').textContent = obj ? obj.userData.label + (obj.userData.type === 'pod' ? ` · ${Math.round(obj.userData.footprint[0] * 100)} × ${Math.round(obj.userData.footprint[1] * 100)} cm` : '') : 'nothing';
  for (const id of ['rotL', 'rotR', 'dup', 'del']) $(id).disabled = !obj;
  if (obj?.userData.type === 'pod') { lastPod = obj; syncPodUI(); }
}

function rotateSelected(deg) {
  if (!selected) return;
  selected.rotation.y += THREE.MathUtils.degToRad(deg);
  clampToRoom(selected);
}

function deleteSelected() {
  if (!selected) return;
  itemsGroup.remove(selected);
  if (selected === lastPod) lastPod = itemsGroup.children.find((o) => o.userData.type === 'pod') || null;
  select(null);
}

function duplicateSelected() {
  if (!selected) return;
  const u = selected.userData;
  let copy;
  if (u.type === 'pod') copy = createPod({ state: { ...u.state } });
  else copy = LIBRARY.find((l) => l.type === u.type).make();
  addItem(copy, selected.position.x + 0.6, selected.position.z + 0.6, THREE.MathUtils.radToDeg(selected.rotation.y));
  select(copy);
}

// ---------------------------------------------------------------- rooms & lighting
function loadRoom(id) {
  if (room) { scene.remove(room.group); }
  itemsGroup.clear();
  select(null);
  room = ROOMS[id].build();
  scene.add(room.group);
  for (const [type, x, z, r] of room.layout) {
    const lib = LIBRARY.find((l) => l.type === type);
    if (lib) addItem(lib.make(), x, z, r);
  }
  const pod = addItem(makePod(), room.pod.x, room.pod.z, room.pod.rot);
  lastPod = pod;
  const ext = Math.max(room.size.W, room.size.D) * 0.65;
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.copy(room.sun.dir).multiplyScalar(22);
  sun.target.position.set(0, 0, 0);
  applyLighting(lightingId);
  setCamera('hero', true);
  markSeg('roomSeg', id);
}

function applyLightingToPod(pod) {
  const L = CONFIG.lighting[lightingId];
  pod.userData.setLightLevel(L.podLight);
}

function applyLighting(id) {
  lightingId = id;
  const L = CONFIG.lighting[id];
  renderer.toneMappingExposure = L.exposure;
  scene.environmentIntensity = L.env;
  sun.intensity = L.sun; sun.color.set(L.sunColor); sun.visible = L.sun > 0;
  hemi.intensity = id === 'evening' ? 0.08 : 0.35;
  if (room) {
    for (const a of room.areaLights) { a.color.set(L.ceilingColor); a.intensity = (id === 'evening' ? 0.55 : 1.0) * a.userData.base; }
    room.stripMat.emissive.set(L.ceilingColor);
    for (const s of room.skies) { s.map = skyTexture(L.sky); s.needsUpdate = true; }
  }
  scene.background.set(id === 'evening' ? '#2b2a2e' : CONFIG.brand.colors.paper);
  itemsGroup.children.forEach((o) => {
    if (o.userData.type === 'pod') applyLightingToPod(o);
    if (o.userData.lamp) o.userData.lamp.intensity = id === 'evening' ? 6 : 0;
  });
  markSeg('lightSeg', id);
}

// cut-away: hide walls between camera and room, and the ceiling when looking from above
function updateCutaway() {
  if (!room) return;
  const cam = camera.position;
  for (const w of room.walls) {
    const v = cam.clone().sub(w.point);
    w.obj.visible = v.dot(w.normal) > 0;
  }
  room.ceiling.visible = cam.y < room.size.H - 0.05;
  for (const sk of room.skyMeshes) sk.visible = cam.y < room.size.H + 1;
}

// ---------------------------------------------------------------- camera presets
const camAnim = { t: 1, from: null, to: null };
function cameraPreset(name) {
  const p = lastPod ? lastPod.position.clone() : new THREE.Vector3();
  const ry = lastPod ? lastPod.rotation.y : 0;
  const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const S = room.size;
  const portrait = THREE.MathUtils.clamp(0.95 / Math.max(camera.aspect, 0.01), 1, 2.1); // pull back on narrow screens
  fwd.multiplyScalar(portrait); side.multiplyScalar(portrait);
  switch (name) {
    case 'hero': { const h = room.hero || { dist: 4.6, side: -2.2, y: 2.1 }; return { pos: p.clone().addScaledVector(fwd, h.dist).addScaledVector(side, h.side).setY(h.y), target: p.clone().setY(1.15) }; }
    case 'front': return { pos: p.clone().addScaledVector(fwd, 4.6).setY(1.35), target: p.clone().setY(1.2) };
    case 'eye': return { pos: p.clone().addScaledVector(fwd, 6).addScaledVector(side, 2.5).setY(1.6), target: p.clone().setY(1.2) };
    case 'overview': return { pos: new THREE.Vector3(S.W * 0.35, S.H * 3.2, S.D * 1.05), target: new THREE.Vector3(0, 0, 0) };
    case 'top': return { pos: new THREE.Vector3(0.01, Math.max(S.W, S.D) * 1.45, 0.2), target: new THREE.Vector3(0, 0, 0) };
  }
}
function setCamera(name, instant = false) {
  const to = cameraPreset(name);
  if (!to) return;
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.target); controls.update(); }
  else { camAnim.from = { pos: camera.position.clone(), target: controls.target.clone() }; camAnim.to = to; camAnim.t = 0; }
  markSeg('camSeg', name);
}

// ---------------------------------------------------------------- picking & dragging
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null;
let downAt = null;

function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}
function pickItem(e) {
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(itemsGroup.children, true);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.isItem) o = o.parent;
    if (o && o.parent === itemsGroup) return o;
  }
  return null;
}
function floorPoint(e) {
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(floorPlane, p) ? p : null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  downAt = { x: e.clientX, y: e.clientY };
  const hit = pickItem(e);
  if (hit) {
    select(hit);
    const p = floorPoint(e);
    if (p) {
      drag = { obj: hit, offset: hit.position.clone().sub(p).setY(0), id: e.pointerId };
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      grid.visible = snap.on;
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const p = floorPoint(e);
    if (!p) return;
    drag.obj.position.x = snapValue(p.x + drag.offset.x);
    drag.obj.position.z = snapValue(p.z + drag.offset.z);
    clampToRoom(drag.obj);
    canvas.style.cursor = 'grabbing';
  } else {
    canvas.style.cursor = pickItem(e) ? 'grab' : 'default';
  }
});
function endDrag(e) {
  if (drag) { try { canvas.releasePointerCapture(drag.id); } catch {} }
  else if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 4 && !pickItem(e)) select(null);
  drag = null; downAt = null; controls.enabled = true; grid.visible = false;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select, dialog')) return;
  const k = e.key.toLowerCase();
  if (k === 'r') rotateSelected(e.shiftKey ? -CONFIG.scene.rotateStep : CONFIG.scene.rotateStep);
  else if (k === 'delete' || k === 'backspace') deleteSelected();
  else if (k === 'd') duplicateSelected();
  else if (k === 'escape') select(null);
  else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k) && selected) {
    const s = snap.on ? snap.step : 0.05;
    if (k === 'arrowleft') selected.position.x -= s; if (k === 'arrowright') selected.position.x += s;
    if (k === 'arrowup') selected.position.z -= s; if (k === 'arrowdown') selected.position.z += s;
    clampToRoom(selected); e.preventDefault();
  }
});

// ---------------------------------------------------------------- UI
function seg(id, entries, onClick) {
  const el = $(id); el.innerHTML = '';
  for (const [key, label] of entries) {
    const b = document.createElement('button');
    b.textContent = label; b.dataset.key = key;
    b.onclick = () => onClick(key);
    el.appendChild(b);
  }
}
function markSeg(id, key) { $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.key === key)); }

function swatches(id, list, kind) {
  const el = $(id); el.innerHTML = '';
  for (const f of list) {
    const b = document.createElement('button');
    b.className = 'sw'; b.style.background = f.color; b.title = f.label; b.dataset.id = f.id;
    if (f.custom) b.innerHTML = '<span class="plus">+</span>';
    b.onclick = () => setFinish(kind, f.id);
    el.appendChild(b);
  }
}
function setFinish(kind, id) {
  podFinish[kind] = id;
  const pod = selected?.userData.type === 'pod' ? selected : lastPod;
  if (pod) pod.userData['set' + kind[0].toUpperCase() + kind.slice(1)](id);
  syncPodUI();
}
function syncPodUI() {
  const st = lastPod?.userData.state || podFinish;
  for (const [el, kind] of [['extSwatches', 'exterior'], ['feltSwatches', 'felt'], ['woodSwatches', 'wood']]) {
    $(el).querySelectorAll('.sw').forEach((b) => b.classList.toggle('on', b.dataset.id === st[kind]));
  }
  $('ledToggle').checked = !!st.ledStrip;
  $('toggleDoor').textContent = st.doorOpen ? 'Close door' : 'Open door';
}

function toast(msg, ms = 2600) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}

function initUI() {
  const B = CONFIG.brand;
  const root = document.documentElement.style;
  root.setProperty('--paper', B.colors.paper); root.setProperty('--paper2', B.colors.paper2);
  root.setProperty('--beige', B.colors.beige); root.setProperty('--hair', B.colors.hairline);
  root.setProperty('--ink', B.colors.ink); root.setProperty('--body', B.colors.body);
  root.setProperty('--muted', B.colors.muted); root.setProperty('--accent', B.colors.accent);
  mountHeaderLogo($('brandLogo')); $('brandTagline').textContent = B.tagline;
  $('podName').textContent = CONFIG.pod.name; $('podSpec').textContent = CONFIG.pod.specLine;
  $('ctaText').textContent = CONFIG.cta.subtitle; $('ctaBtn').textContent = CONFIG.cta.button;
  $('dlgTitle').textContent = CONFIG.cta.title; $('dlgSub').textContent = CONFIG.cta.subtitle;
  if (params.get('embed') === '1') document.body.classList.add('embed');
  if (params.get('ui') === '0' || innerWidth <= 720) { $('panel').classList.add('collapsed'); $('panelToggle').textContent = '⟩'; }

  seg('roomSeg', Object.entries(ROOMS).map(([k, v]) => [k, v.label]), (k) => loadRoom(k));
  seg('lightSeg', Object.entries(CONFIG.lighting).map(([k, v]) => [k, v.label]), (k) => applyLighting(k));
  seg('camSeg', [['hero', 'Pod'], ['front', 'Front'], ['eye', 'Eye level'], ['overview', 'Overview'], ['top', 'Plan']], (k) => setCamera(k));
  swatches('extSwatches', CONFIG.pod.exteriorFinishes, 'exterior');
  swatches('feltSwatches', CONFIG.pod.feltFinishes, 'felt');
  swatches('woodSwatches', CONFIG.pod.woodFinishes, 'wood');

  const lib = $('library');
  for (const l of LIBRARY) {
    const b = document.createElement('button');
    b.innerHTML = `<span class="ic">${l.icon}</span>${l.label}`;
    b.onclick = () => { const [x, z] = spawnPoint(); select(addItem(l.make(), x, z, 0)); toast(`${l.label} added · drag to place`); };
    lib.appendChild(b);
  }
  $('addPod').onclick = () => { const [x, z] = spawnPoint(); select(addItem(makePod(), x, z, 0)); toast('Teevko One added · drag to place, R to rotate'); };
  $('toggleDoor').onclick = () => { const p = selected?.userData.type === 'pod' ? selected : lastPod; if (p) { p.userData.setDoor(!p.userData.state.doorOpen); syncPodUI(); } };
  $('ledToggle').onchange = (e) => { const p = selected?.userData.type === 'pod' ? selected : lastPod; if (p) p.userData.setLed(e.target.checked); };
  $('rotL').onclick = () => rotateSelected(-CONFIG.scene.rotateStep);
  $('rotR').onclick = () => rotateSelected(CONFIG.scene.rotateStep);
  $('del').onclick = deleteSelected;
  $('dup').onclick = duplicateSelected;
  $('snapToggle').onchange = (e) => (snap.on = e.target.checked);
  $('snapStep').onchange = (e) => (snap.step = parseFloat(e.target.value));
  $('snapStep').value = String(snap.step);
  $('panelToggle').onclick = () => {
    const c = $('panel').classList.toggle('collapsed');
    $('panelToggle').textContent = c ? '⟩' : '⟨';
    setTimeout(resize, 260);
  };

  $('exportImg').onclick = async () => {
    const scale = parseFloat($('exportScale').value);
    toast('Rendering image…');
    const blob = await api.exportImage(scale);
    downloadBlob(blob, `teevko-one-${room.id}-${Date.now()}.png`);
    toast('Image downloaded');
  };
  $('recordVid').onclick = async () => {
    const btn = $('recordVid'); btn.disabled = true;
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    $('rec').hidden = false;
    try {
      const blob = await recordOrbitVideo({ renderer, scene, camera, controls, center: (lastPod || itemsGroup).position.clone().setY(1.1), seconds: 6,
        render, watermark: CONFIG.brand.watermark, watermarkLogo: logoImages.light, setRecording: (v) => (recording = v), onProgress: (t) => ($('recT').textContent = t.toFixed(1)), beforeFrame: hideHelpers });
      downloadBlob(blob, `teevko-one-orbit-${Date.now()}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`);
      toast('Video downloaded');
    } catch (err) { console.error(err); toast('Video recording is not supported in this browser'); }
    $('rec').hidden = true; btn.disabled = false; showHelpers(); resize();
  };

  const dlg = $('leadDlg');
  $('ctaBtn').onclick = () => dlg.showModal();
  $('dlgCancel').onclick = () => dlg.close();
  $('leadForm').addEventListener('submit', (e) => {
    const data = Object.fromEntries(new FormData(e.target).entries());
    const lead = { ...data, createdAt: new Date().toISOString(), room: room.id, lighting: lightingId, design: api.snapshot() };
    const all = JSON.parse(localStorage.getItem('teevko.leads') || '[]');
    all.push(lead); localStorage.setItem('teevko.leads', JSON.stringify(all));
    console.info('[Teevko lead captured locally]', lead);
    if (CONFIG.cta.postMessageOrigin && window.parent !== window) window.parent.postMessage({ type: 'teevko:lead', lead }, CONFIG.cta.postMessageOrigin);
    toast(`Thanks ${data.name?.split(' ')[0] || ''}! We'll be in touch at ${data.email}.`, 4000);
    e.target.reset();
  });
}

// ---------------------------------------------------------------- render loop
function hideHelpers() { selBox.visible = false; grid.visible = false; }
function showHelpers() { setSelBox(selected); }
function render() {
  updateCutaway();
  if (useAO) {
    const pr = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2());
    if (composer._pr !== pr || composer._w !== sz.x || composer._h !== sz.y) {
      composer.setPixelRatio(pr); composer.setSize(sz.x, sz.y);
      composer._pr = pr; composer._w = sz.x; composer._h = sz.y;
    }
    composer.render();
  } else renderer.render(scene, camera);
}

// keep the scene centred in the area not covered by the side panel
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const panel = $('panel');
  const open = !panel.classList.contains('collapsed');
  if (w > 720 && open) camera.setViewOffset(w, h, -(panel.offsetWidth + 14) / 2, 0, w, h);
  else if (w <= 720) camera.setViewOffset(w, h, 0, (open ? panel.offsetHeight : 58) / 2, w, h); // bottom sheet
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

const timer = new THREE.Timer();
let recording = false;
function loop() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  if (camAnim.t < 1) {
    camAnim.t = Math.min(1, camAnim.t + dt / 0.9);
    const k = 1 - Math.pow(1 - camAnim.t, 3);
    camera.position.lerpVectors(camAnim.from.pos, camAnim.to.pos, k);
    controls.target.lerpVectors(camAnim.from.target, camAnim.to.target, k);
  }
  if (!recording) controls.update();
  itemsGroup.children.forEach((o) => o.userData.tick?.(dt));
  if (selected && selBox.visible) { selBox.position.copy(selected.position).setY(0.015); selBox.rotation.y = selected.rotation.y; }
  if (!recording) render();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- public API (used by tests / embedding page)
const api = {
  CONFIG, scene, camera, renderer, controls,
  async exportImage(scale = 2) {
    hideHelpers();
    camera.clearViewOffset(); camera.updateProjectionMatrix(); // centred composition for exports
    await logoReady;
    const blob = await exportImage({ renderer, scene, camera, scale, watermark: CONFIG.brand.watermark, watermarkLogo: logoImages.light, render });
    showHelpers(); resize();
    return blob;
  },
  snapshot() {
    return itemsGroup.children.map((o) => ({ type: o.userData.type, x: +o.position.x.toFixed(2), z: +o.position.z.toFixed(2), rotDeg: Math.round(THREE.MathUtils.radToDeg(o.rotation.y)), ...(o.userData.type === 'pod' ? { finish: { ...o.userData.state } } : {}) }));
  },
  setLighting: (id) => applyLighting(id),
  loadRoom: (id) => loadRoom(id),
  setCamera: (n) => setCamera(n, true),
  select: (i) => select(itemsGroup.children[i] || null),
  pods: () => itemsGroup.children.filter((o) => o.userData.type === 'pod'),
  setRecording: (v) => (recording = v),
  async recordVideo(seconds = 6) {
    hideHelpers(); camera.clearViewOffset(); camera.updateProjectionMatrix();
    try {
      return await recordOrbitVideo({ renderer, scene, camera, controls, center: (lastPod || itemsGroup).position.clone().setY(1.1), seconds, render, setRecording: (v) => (recording = v) });
    } finally { showHelpers(); resize(); }
  },
  selected: () => selected,
};
window.teevko = api;

initUI();
resize();
loadRoom(params.get('room') && ROOMS[params.get('room')] ? params.get('room') : CONFIG.scene.defaultRoom);
syncPodUI();
select(null);
loop();
window.teevko.ready = true;
