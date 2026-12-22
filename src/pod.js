import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import { M, mesh, box, shadowAll, roundedRectShape } from './materials.js';
import { brushedTexture, blobTexture } from './textures.js';
import { createLogoMesh } from './brand.js';

const find = (list, id) => list.find((f) => f.id === id) || list[0];

/**
 * Parametric Teevko One. Origin = floor centre, door faces +Z.
 * Dimensions come from CONFIG.pod (1.20 × 1.20 × 2.25 m, interior height 2.04 m).
 */
export function createPod(opts = {}) {
  const P = CONFIG.pod;
  const W = opts.width ?? P.width, D = opts.depth ?? P.depth, H = opts.height ?? P.height;
  const IH = P.interiorHeight;
  const state = { ...P.defaults, ...opts.state };

  const g = new THREE.Group();
  g.name = 'Teevko One';

  // ---------- materials (per instance so finishes can differ) ----------
  const shellMat = new THREE.MeshStandardMaterial({ color: '#d2d5d9', metalness: 0.5, roughness: 0.32, roughnessMap: brushedTexture(), envMapIntensity: 1.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d0d3d7', metalness: 0.85, roughness: 0.2, envMapIntensity: 1.8 });
  const capMat = M.chrome();
  const fasciaMat = M.std('#4d5055', 0.55, 0.3);
  const feltMat = M.felt('#2f2f31');
  const feltFloorMat = M.felt('#6b6b6b');
  const accentMat = M.std('#ebe7df', 0.85);
  const woodMat = M.wood('#c99a62');
  const glassMat = M.glass(0.07, '#dde6e4');
  const ledMat = M.emissive('#fff0dc', 6);
  const stripMat = M.emissive('#fff4e6', 0);

  const t = 0.05;                 // wall thickness (40 mm panel + finish)
  const feet = 0.035;             // levelling feet / castor clearance
  const floorTop = feet + 0.05;   // interior floor surface
  const ceil = Math.min(floorTop + IH, H - 0.12);

  // ---------- shell ----------
  const bodyH = H - feet;
  const bodyY = feet + bodyH / 2;
  const sideGeo = new RoundedBoxGeometry(t, bodyH, D, 3, 0.015);
  g.add(mesh(sideGeo, shellMat, -W / 2 + t / 2, bodyY, 0));
  g.add(mesh(sideGeo, shellMat, W / 2 - t / 2, bodyY, 0));
  g.add(mesh(new RoundedBoxGeometry(W, bodyH, t, 3, 0.015), shellMat, 0, bodyY, -D / 2 + t / 2));
  g.add(mesh(new RoundedBoxGeometry(W, H - ceil, D, 3, 0.02), shellMat, 0, (H + ceil) / 2, 0)); // roof block
  g.add(box(W - 0.02, floorTop - feet, D - 0.02, M.std('#3a3c40', 0.6, 0.3), 0, (feet + floorTop) / 2, 0)); // plinth

  // rounded aluminium corner extrusions + top edge tubes + polished caps
  const R = 0.042;
  const cx = W / 2 - R * 0.6, cz = D / 2 - R * 0.6;
  const postGeo = new THREE.CylinderGeometry(R, R, bodyH - 2 * R, 24);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    g.add(mesh(postGeo, trimMat, sx * cx, feet + bodyH / 2, sz * cz));
    const cap = mesh(new THREE.SphereGeometry(R * 1.02, 24, 16), capMat, sx * cx, H - R, sz * cz);
    g.add(cap);
    const bcap = mesh(new THREE.CylinderGeometry(R, R * 0.9, R, 24), capMat, sx * cx, feet + R / 2, sz * cz);
    g.add(bcap);
    // levelling foot
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, feet, 16), M.chrome(), sx * (W / 2 - 0.07), feet / 2, sz * (D / 2 - 0.07)));
  }
  const tubeX = new THREE.CylinderGeometry(R, R, 2 * cx, 24); tubeX.rotateZ(Math.PI / 2);
  const tubeZ = new THREE.CylinderGeometry(R, R, 2 * cz, 24); tubeZ.rotateX(Math.PI / 2);
  g.add(mesh(tubeX, trimMat, 0, H - R, cz), mesh(tubeX, trimMat, 0, H - R, -cz));
  g.add(mesh(tubeZ, trimMat, cx, H - R, 0), mesh(tubeZ, trimMat, -cx, H - R, 0));
  g.add(mesh(tubeX, trimMat, 0, feet + R, cz)); // bottom front rail

  // ---------- front fascia with rounded opening ----------
  const fw = W - 2 * R, fh = H - feet - 2 * R;
  const oW = W - 0.2, oBot = floorTop + 0.02, oTop = H - 0.11, oH = oTop - oBot, oR = 0.13;
  const fascia = new THREE.Shape();
  fascia.moveTo(-fw / 2, feet + R); fascia.lineTo(fw / 2, feet + R); fascia.lineTo(fw / 2, H - R);
  fascia.lineTo(-fw / 2, H - R); fascia.lineTo(-fw / 2, feet + R);
  fascia.holes.push(roundedRectShape(oW, oH, oR, 0, oBot + oH / 2));
  const fasciaGeo = new THREE.ExtrudeGeometry(fascia, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 12 });
  g.add(mesh(fasciaGeo, fasciaMat, 0, 0, D / 2 - 0.05));

  // dark header band behind the glass at the top of the opening (logo sits on it, like the renders)
  const hdrBot = oTop - 0.135;
  const hdr = new THREE.Shape();
  hdr.moveTo(-oW / 2, hdrBot); hdr.lineTo(oW / 2, hdrBot); hdr.lineTo(oW / 2, oTop - oR);
  hdr.quadraticCurveTo(oW / 2, oTop, oW / 2 - oR, oTop); hdr.lineTo(-oW / 2 + oR, oTop);
  hdr.quadraticCurveTo(-oW / 2, oTop, -oW / 2, oTop - oR); hdr.lineTo(-oW / 2, hdrBot);
  g.add(mesh(new THREE.ShapeGeometry(hdr, 12), fasciaMat, 0, 0, D / 2 + 0.001));

  // ---------- interior ----------
  const ix = W / 2 - t, iz0 = -D / 2 + t, iz1 = D / 2 - 0.05;
  const iD = iz1 - iz0, izc = (iz0 + iz1) / 2, ih = ceil - floorTop, iyc = floorTop + ih / 2;
  g.add(box(2 * ix, 0.012, iD, feltFloorMat, 0, floorTop - 0.006, izc));
  g.add(box(0.02, ih, iD, feltMat, -ix + 0.01, iyc, izc));
  g.add(box(0.02, ih, iD, feltMat, ix - 0.01, iyc, izc));
  g.add(box(2 * ix, 0.02, iD, feltMat, 0, ceil - 0.01, izc));
  g.add(box(2 * ix, ih, 0.02, feltMat, 0, iyc, iz0 + 0.01));
  // light accent panel on back wall with aluminium edge strips
  const apW = 0.44;
  g.add(box(apW, ih - 0.02, 0.012, accentMat, -0.08, iyc, iz0 + 0.026));
  for (const s of [-1, 1]) g.add(box(0.018, ih - 0.02, 0.016, trimMat, -0.08 + s * (apW / 2 + 0.009), iyc, iz0 + 0.026));

  // ceiling LED panel (4000K)
  g.add(box(0.36, 0.015, 0.36, M.std('#2c2c2e', 0.6), 0, ceil - 0.025, izc + 0.05));
  const led = box(0.3, 0.01, 0.3, ledMat, 0, ceil - 0.033, izc + 0.05);
  g.add(led);
  const podLight = new THREE.PointLight('#ffe0bd', 1.2, 4.5, 1.6);
  podLight.position.set(0, ceil - 0.25, izc + 0.1);
  g.add(podLight);
  // vent grille
  const vent = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 24), M.std('#1d1d1f', 0.7), -ix + 0.2, ceil - 0.1, iz0 + 0.03);
  vent.rotation.x = Math.PI / 2; g.add(vent);

  // face-illuminating LED strips (One+ option)
  const stripGeo = new THREE.BoxGeometry(0.02, ih * 0.75, 0.012);
  for (const s of [-1, 1]) g.add(box(0.02, ih * 0.75, 0.012, stripMat, s * (ix - 0.04), iyc + 0.1, iz1 - 0.04));
  stripGeo.dispose();

  // wall desk (right wall), wood top + aluminium bracket
  const deskW = 0.5, deskD = 0.6, deskY = 1.06;
  const deskX = ix - 0.02 - deskW / 2, deskZ = iz0 + 0.3 + deskD / 2;
  g.add(mesh(new RoundedBoxGeometry(deskW, 0.032, deskD, 3, 0.012), woodMat, deskX, deskY, deskZ));
  const br = new THREE.Shape(); br.moveTo(0, 0); br.lineTo(0.3, 0); br.quadraticCurveTo(0.05, -0.05, 0, -0.26); br.lineTo(0, 0);
  const brGeo = new THREE.ExtrudeGeometry(br, { depth: 0.008, bevelEnabled: false });
  const bracket = mesh(brGeo, trimMat, ix - 0.02, deskY - 0.016, deskZ);
  bracket.rotation.y = Math.PI; g.add(bracket);
  // power: outlets + usb
  const plate = box(0.012, 0.07, 0.16, M.std('#2a2a2c', 0.5), ix - 0.026, deskY + 0.12, deskZ - 0.1);
  g.add(plate);
  // coat hook + small shelf (left wall)
  g.add(box(0.2, 0.018, 0.22, woodMat, -ix + 0.12, 1.75, iz0 + 0.25));
  const hook = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.07, 12), M.chrome(), -ix + 0.05, 1.6, iz0 + 0.55);
  hook.rotation.z = Math.PI / 2; g.add(hook);

  // bar stool: black saddle seat, chrome column, footring, base
  const stool = new THREE.Group();
  stool.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.025, 40), M.chrome(), 0, 0.012, 0));
  stool.add(mesh(new THREE.CylinderGeometry(0.035, 0.09, 0.08, 24), M.chrome(), 0, 0.06, 0));
  stool.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 16), M.chrome(), 0, 0.38, 0));
  const ring = mesh(new THREE.TorusGeometry(0.15, 0.011, 10, 40), M.chrome(), 0.05, 0.33, 0.04); ring.rotation.x = Math.PI / 2;
  stool.add(ring);
  stool.add(mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.06, 16), M.black(0.4), 0, 0.68, 0));
  // tulip-shaped seat (lathe profile), slightly oval
  const prof = [[0, 0], [0.05, 0.002], [0.12, 0.025], [0.175, 0.06], [0.198, 0.095], [0.2, 0.11], [0.188, 0.118], [0.15, 0.1], [0.08, 0.088], [0, 0.085]].map(([x, y]) => new THREE.Vector2(x, y));
  const seat = mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 }), 0, 0.64, 0);
  seat.scale.set(1, 1, 0.86); stool.add(seat);
  stool.position.set(-0.05, floorTop, izc + 0.12);
  g.add(stool);

  // ---------- door (glass, hinged left) ----------
  const door = new THREE.Group();
  const hingeX = -oW / 2 - 0.02;
  door.position.set(hingeX, 0, D / 2 - 0.005);
  const dW = oW + 0.05, dH = oH + 0.05;
  const doorShape = roundedRectShape(dW, dH, oR + 0.02, dW / 2, oBot + oH / 2);
  const glass = mesh(new THREE.ShapeGeometry(doorShape, 16), glassMat);
  glass.position.z = 0.012;
  glass.renderOrder = 2;
  door.add(glass);
  // glass edge (subtle green-grey)
  const edgeShape = roundedRectShape(dW, dH, oR + 0.02, dW / 2, oBot + oH / 2);
  edgeShape.holes.push(roundedRectShape(dW - 0.012, dH - 0.012, oR + 0.014, dW / 2, oBot + oH / 2));
  door.add(mesh(new THREE.ExtrudeGeometry(edgeShape, { depth: 0.012, bevelEnabled: false, curveSegments: 12 }), M.std('#8fa29b', 0.2, 0, { transparent: true, opacity: 0.6 })));
  // logo printed on the glass
  const logo = createLogoMesh(CONFIG.brand.logo.podGlassWidth ?? 0.3);
  logo.position.set(dW / 2, (hdrBot + oTop) / 2 - 0.005, 0.0135);
  logo.renderOrder = 3; door.add(logo);
  // corner crop marks
  const markMat = new THREE.MeshBasicMaterial({ color: '#e8e8e8', transparent: true, opacity: 0.8, depthWrite: false });
  for (const s of [-1, 1]) {
    const mx = dW / 2 + s * (dW / 2 - 0.1), my = oTop - 0.2;
    door.add(box(0.05, 0.004, 0.001, markMat, mx - s * 0.025 + s * 0.0, my + 0.05, 0.014));
    door.add(box(0.004, 0.05, 0.001, markMat, mx, my + 0.025, 0.014));
  }
  // hinges
  for (const hy of [oBot + 0.15, oBot + oH / 2, oTop - 0.15]) door.add(box(0.05, 0.08, 0.03, M.chrome(), 0.03, hy, 0.006));
  // bar handles (both sides)
  const hX = dW - 0.13, hY = 1.08;
  for (const side of [1, -1]) {
    const zz = side > 0 ? 0.012 + 0.05 : -0.05;
    door.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 16), M.chrome(), hX, hY, zz));
    for (const dy of [-0.13, 0.13]) {
      const so = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 12), M.chrome(), hX, hY + dy, zz - side * 0.025);
      so.rotation.x = Math.PI / 2; door.add(so);
    }
  }
  g.add(door);

  shadowAll(g);
  led.castShadow = false;

  // soft contact shadow under the booth
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.45, D * 1.45), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.55 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.006; blob.renderOrder = -1;
  g.add(blob);

  // ---------- API ----------
  g.userData = {
    isItem: true,
    type: 'pod',
    label: P.name,
    footprint: [W, D],
    state,
    podLight,
    setExterior(id) {
      const f = find(P.exteriorFinishes, id); state.exterior = f.id;
      shellMat.color.set(f.color); shellMat.metalness = Math.min(f.metalness, 0.5); shellMat.roughness = f.roughness;
      fasciaMat.color.set(f.metalness > 0.5 ? '#4d5055' : new THREE.Color(f.color).multiplyScalar(0.55));
    },
    setFelt(id) {
      const f = find(P.feltFinishes, id); state.felt = f.id;
      feltMat.color.set(f.color); accentMat.color.set(f.accent);
      feltFloorMat.color.set(new THREE.Color(f.color).lerp(new THREE.Color('#888888'), 0.4));
    },
    setWood(id) { const f = find(P.woodFinishes, id); state.wood = f.id; woodMat.color.set(f.color); },
    setDoor(open) { state.doorOpen = open; door.userData.target = open ? -1.15 : 0; },
    setLed(on) { state.ledStrip = on; stripMat.emissiveIntensity = on ? 5 : 0; },
    setLightLevel(v) { podLight.intensity = v; ledMat.emissiveIntensity = 4 + v * 0.4; },
    tick(dt) { // animate door swing
      const tg = door.userData.target ?? 0;
      door.rotation.y += (tg - door.rotation.y) * Math.min(1, dt * 6);
    },
  };
  const u = g.userData;
  u.setExterior(state.exterior); u.setFelt(state.felt); u.setWood(state.wood); u.setDoor(state.doorOpen); u.setLed(state.ledStrip);
  door.rotation.y = door.userData.target;
  return g;
}
