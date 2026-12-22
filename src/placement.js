// Floor-plan collision helpers. No three.js here, so this can be unit-tested with `npm test`.
// A shape is a rectangle on the floor: { x, z, hw, hd, rot } = centre, half sizes (m), rotation.y (radians).

const EPS = 0.004; // touching is allowed; anything deeper than 4 mm counts as an overlap

const axes = (s) => {
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  return [[c, -n], [n, c]]; // the rectangle's local x and z directions in world (x, z)
};

/** Do two rotated rectangles overlap? (separating axis test) */
export function overlaps(a, b) {
  const A = axes(a), B = axes(b);
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [...A, ...B]) {
    const reach = (s, ax) => s.hw * Math.abs(ax[0][0] * ux + ax[0][1] * uz) + s.hd * Math.abs(ax[1][0] * ux + ax[1][1] * uz);
    if (Math.abs(dx * ux + dz * uz) >= reach(a, A) + reach(b, B) - EPS) return false;
  }
  return true;
}

/** Nearest coordinate that keeps the whole shape inside the room. */
export function clampToBounds(shape, bounds) {
  const c = Math.abs(Math.cos(shape.rot)), s = Math.abs(Math.sin(shape.rot));
  const hx = c * shape.hw + s * shape.hd, hz = s * shape.hw + c * shape.hd;
  const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  return { x: clamp(shape.x, bounds.minX + hx, bounds.maxX - hx), z: clamp(shape.z, bounds.minZ + hz, bounds.maxZ - hz) };
}

/**
 * Closest free position to where `shape` wants to be, searching outwards on a grid.
 * `from` (optional) breaks ties towards the current position so an item does not hop from side to side.
 * Returns { x, z, moved } or null when nothing is free within `radius`.
 */
export function findFree(shape, obstacles, bounds, { step = 0.1, radius = 1.5, from = null } = {}) {
  const at = (x, z) => {
    const p = clampToBounds({ ...shape, x, z }, bounds);
    return obstacles.some((o) => overlaps({ ...shape, ...p }, o)) ? null : p;
  };
  const wanted = at(shape.x, shape.z);
  if (wanted) return { ...wanted, moved: false };
  const n = Math.ceil(radius / step), spots = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const d = Math.hypot(i, j) * step;
    if (!d || d > radius) continue;
    const x = shape.x + i * step, z = shape.z + j * step;
    spots.push([d + (from ? 0.25 * Math.hypot(x - from.x, z - from.z) : 0), x, z]);
  }
  spots.sort((a, b) => a[0] - b[0]);
  for (const [, x, z] of spots) {
    const p = at(x, z);
    if (p) return { ...p, moved: true };
  }
  return null;
}
