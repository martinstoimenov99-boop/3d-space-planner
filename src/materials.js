import * as THREE from 'three';
import { feltTexture, woodTexture, brushedTexture } from './textures.js';

export const M = {
  std: (color, roughness = 0.6, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }),
  felt: (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.97, metalness: 0, map: feltTexture(3), bumpMap: feltTexture(3), bumpScale: 0.6, envMapIntensity: 0.45 }),
  wood: (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, map: woodTexture() }),
  metal: (color = '#c9ccd0', roughness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1.0, roughnessMap: brushedTexture() }),
  chrome: () => new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.12, metalness: 1.0 }),
  black: (roughness = 0.5) => new THREE.MeshStandardMaterial({ color: '#141414', roughness, metalness: 0 }),
  glass: (opacity = 0.12, tint = '#ffffff') => new THREE.MeshPhysicalMaterial({
    color: tint, metalness: 0, roughness: 0.05, transparent: true, opacity, envMapIntensity: 0.6,
    side: THREE.DoubleSide, depthWrite: false,
  }),
  emissive: (color, intensity = 3) => new THREE.MeshStandardMaterial({ color: '#000000', emissive: color, emissiveIntensity: intensity, roughness: 1 }),
};

export function shadowAll(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      if (o.material && o.material.transparent) { o.castShadow = false; o.receiveShadow = false; return; }
      o.castShadow = cast; o.receiveShadow = receive;
    }
  });
  return obj;
}

export function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}
