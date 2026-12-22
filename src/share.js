// A design (room, light, items, finishes) packed into a link, so a quote request can reopen it exactly.
// Everything read back from a link is untrusted: unknown types and finishes are dropped, numbers are limited.
const MAX_ITEMS = 80;
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);

export function encodeDesign({ room, light, items }) {
  const list = items.map((i) => [i.type, i.x, i.z, i.rotDeg, ...(i.finish ? [[i.finish.exterior, i.finish.felt, i.finish.wood, i.finish.ledStrip ? 1 : 0, i.finish.doorOpen ? 1 : 0]] : [])]);
  return btoa(JSON.stringify([1, room, light, list])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** `known` = { rooms, lights, types, exterior, felt, wood } arrays of allowed ids. Returns null if unusable. */
export function decodeDesign(text, known) {
  try {
    const [version, room, light, list] = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/')));
    if (version !== 1 || !known.rooms.includes(room) || !Array.isArray(list)) return null;
    const pick = (ids, id) => (ids.includes(id) ? id : ids[0]);
    const items = [];
    for (const [type, x, z, rotDeg, f] of list.slice(0, MAX_ITEMS)) {
      const base = { type, x: num(x, -50, 50), z: num(z, -50, 50), rotDeg: num(rotDeg, -36000, 36000) };
      if (type === 'pod') {
        const [ext, felt, wood, led, door] = Array.isArray(f) ? f : [];
        items.push({ ...base, finish: { exterior: pick(known.exterior, ext), felt: pick(known.felt, felt), wood: pick(known.wood, wood), ledStrip: !!led, doorOpen: !!door } });
      } else if (known.types.includes(type)) items.push(base);
    }
    return { room, light: pick(known.lights, light), items };
  } catch { return null; }
}
