import test from 'node:test';
import assert from 'node:assert/strict';
import { overlaps, clampToBounds, findFree } from '../src/placement.js';
import { encodeDesign, decodeDesign, roomSize } from '../src/share.js';

const pod = (x, z, rot = 0) => ({ x, z, hw: 0.6, hd: 0.6, rot });
const room = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
const wall = { x: 0, z: 0, hw: 5, hd: 0.025, rot: 0 };

test('booths side by side touch but do not overlap', () => {
  assert.equal(overlaps(pod(0, 0), pod(1.2, 0)), false);
  assert.equal(overlaps(pod(0, 0), pod(1.1, 0)), true);
});
test('rotation counts: a turned booth reaches further', () => {
  assert.equal(overlaps(pod(0, 0), pod(1.3, 0)), false);
  assert.equal(overlaps(pod(0, 0), pod(1.3, 0, Math.PI / 4)), true);
});
test('a turned item stays fully inside the room', () => {
  const p = clampToBounds(pod(9, 0, Math.PI / 4), room);
  assert.ok(Math.abs(p.x - (5 - 0.6 * Math.SQRT2)) < 1e-9);
});
test('a spot in a wall resolves to the nearest side, staying on the current side when tied', () => {
  for (const side of [-1, 1]) {
    const p = findFree(pod(1, 0), [wall], room, { from: { x: 1, z: side * 2 } });
    assert.ok(p.moved && Math.sign(p.z) === side && Math.abs(p.z) < 0.75, JSON.stringify(p));
  }
});
test('returns null when nothing fits', () => {
  assert.equal(findFree(pod(0, 0), [{ x: 0, z: 0, hw: 5, hd: 5, rot: 0 }], room, { radius: 20 }), null);
});

const known = { rooms: ['office', 'hotel'], lights: ['day', 'evening'], types: ['desk'], exterior: ['silver', 'navy'], felt: ['oat'], wood: ['oak'] };
test('a design survives the trip through a link', () => {
  const items = [{ type: 'desk', x: 1.2, z: -3, rotDeg: 90 }, { type: 'pod', x: 0, z: 0.5, rotDeg: -30, finish: { exterior: 'navy', felt: 'oat', wood: 'oak', ledStrip: true, doorOpen: false } }];
  const text = encodeDesign({ room: 'hotel', light: 'evening', items });
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(decodeDesign(text, known), { room: 'hotel', light: 'evening', items });
});
const customRoom = { defaults: { W: 5, D: 4, H: 2.7 }, limits: { W: [1.5, 20], D: [1.5, 20], H: [2, 6] } };
test('the size of your own room travels with the link, within limits', () => {
  const k = { ...known, rooms: [...known.rooms, 'custom'], customRoom };
  const back = (size) => decodeDesign(encodeDesign({ room: 'custom', light: 'day', items: [], size }), k).size;
  assert.deepEqual(back({ W: 6.25, D: 3.1, H: 2.5 }), { W: 6.25, D: 3.1, H: 2.5 });
  assert.deepEqual(back({ W: 1e9, D: -4, H: 'x' }), { W: 20, D: 1.5, H: 2.7 });
  assert.deepEqual(back(undefined), customRoom.defaults);
  assert.deepEqual(roomSize({ W: NaN }, customRoom), customRoom.defaults);
});
test('broken or tampered links are ignored or cleaned', () => {
  for (const bad of ['', '%%%', btoa('{}'), btoa('[1,"castle","day",[]]')]) assert.equal(decodeDesign(bad, known), null);
  const d = decodeDesign(btoa(JSON.stringify([1, 'office', 'x', [['bomb', 0, 0, 0], ['desk', 1e9, 'a', 0], ['pod', 0, 0, 0, ['<b>']]]])), known);
  assert.equal(d.light, 'day');
  assert.deepEqual(d.items.map((i) => [i.type, i.x, i.z]), [['desk', 50, 0], ['pod', 0, 0]]);
  assert.equal(d.items[1].finish.exterior, 'silver');
});
