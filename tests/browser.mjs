// Drives the built planner in headless Chrome. Quote requests are intercepted: nothing is ever sent.
// Usage: npm run test:browser [-- part ...]   (set CHROME=/path if Chrome is not found; SHOTS=dir saves screenshots)
import { chromium } from 'playwright-core';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

const outDir = mkdtempSync(join(tmpdir(), 'planner-'));
const serve = async (key, port) => {
  process.env.VITE_WEB3FORMS_KEY = key;
  const dir = join(outDir, String(port));
  await build({ logLevel: 'error', build: { outDir: dir } });
  return preview({ logLevel: 'error', build: { outDir: dir }, preview: { port, strictPort: true } });
};
const servers = [await serve('test-key', 4181), await serve('', 4182)];
const URL_KEY = 'http://localhost:4181/', URL_NOKEY = 'http://localhost:4182/';
const launch = () => chromium.launch({
  executablePath: process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${name}${info !== '' ? '  ' + JSON.stringify(info) : ''}`); };

async function open(browser, url, viewport = { width: 1200, height: 760 }) {
  const page = await browser.newPage({ viewport });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.teevko?.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.teevko.setRecording(true)); // stop the draw loop: software rendering is slow
  page.shot = async (n) => {
    if (!process.env.SHOTS) return;
    await page.evaluate(() => window.teevko.setRecording(false)); await page.waitForTimeout(2500);
    await page.screenshot({ path: join(process.env.SHOTS, n + '.png') });
    await page.evaluate(() => window.teevko.setRecording(true));
  };
  return page;
}
const podPos = (page) => page.evaluate(() => { const p = teevko.pods()[0].position; return [p.x, p.z]; });
const screen = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const v = teevko.camera.position.clone().set(x, y, z); teevko.camera.updateMatrixWorld(); v.project(teevko.camera);
  const r = teevko.renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
}, [x, y, z]);
const camera = (page, n) => page.evaluate((n) => { teevko.setCamera(n); teevko.scene.updateMatrixWorld(true); teevko.camera.updateMatrixWorld(); }, n);
const overlapping = (page) => page.evaluate(() => teevko.overlapping());

const fill = async (p) => { await p.click('#ctaBtn'); await p.fill('[name=name]', 'Test Person'); await p.fill('[name=email]', 'test@example.com'); await p.fill('[name=company]', 'Example Ltd'); };

// Each part has its own browser and depends on no other part, so they can run side by side.
const parts = {
  async layout(browser) {
    const page = await open(browser, URL_KEY);
    // ---- product facts
    const text = await page.evaluate(() => document.body.innerText + teevko.CONFIG.pod.height);
    check('225 cm, February 2027, no 2-week claim', /120 × 120 × 225 cm/.test(text) && /February 2027/.test(text) && !/2-week|245/.test(text) && text.endsWith('2.25'));
    // ---- starting layouts
    check('office starts without overlaps', !(await overlapping(page)).length, await overlapping(page));
    await page.evaluate(() => teevko.loadRoom('hotel'));
    check('hotel starts without overlaps', !(await overlapping(page)).length, await overlapping(page));
    // ---- switching rooms must free what the old room used (one drawn frame each uploads it to the GPU)
    const visit = (id) => page.evaluate((id) => { teevko.loadRoom(id); teevko.renderer.render(teevko.scene, teevko.camera); return teevko.renderer.info.memory.geometries; }, id);
    const first = await visit('office'); await visit('hotel'); const again = await visit('office');
    check('switching rooms does not pile up memory', again <= first * 1.05, { first, again });
  },
  async dragging(browser) {
    const page = await open(browser, URL_KEY);
    // ---- dragging at eye level, grabbed by the logo and by the bottom
    for (const grab of [2.0, 0.3]) {
      await page.evaluate(() => teevko.loadRoom('office')); await camera(page, 'eye');
      const [x0, z0] = await podPos(page);
      const g = await screen(page, x0, grab, z0), base = await screen(page, x0, 0, z0);
      await page.mouse.move(...g); await page.mouse.down();
      let worst = 0;
      for (let i = 1; i <= 15; i++) {
        await page.mouse.move(g[0] - i * 4, g[1] + i * 3);
        const [x, z] = await podPos(page), b = await screen(page, x, 0, z);
        worst = Math.max(worst, Math.hypot(b[0] - base[0] + i * 4, b[1] - base[1] - i * 3));
      }
      await page.mouse.up();
      const [x, z] = await podPos(page);
      check(`eye level, grabbed at ${grab} m: booth follows the pointer`, Math.hypot(x - x0, z - z0) > 0.2 && worst < 16, { moved: +Math.hypot(x - x0, z - z0).toFixed(2), worstPx: +worst.toFixed(1) });
    }
    // ---- a click must not move anything
    await page.evaluate(() => teevko.loadRoom('office')); await camera(page, 'hero');
    { const a = await podPos(page), g = await screen(page, a[0], 1, a[1]); await page.mouse.move(...g); await page.mouse.down(); await page.mouse.move(g[0] + 2, g[1]); await page.mouse.up();
      check('a click selects without moving', String(await podPos(page)) === String(a) && await page.evaluate(() => teevko.selected()?.userData.type === 'pod')); }
  },
  async walls(browser) {
    const page = await open(browser, URL_KEY);
    // ---- through the glass wall and across the desks, never overlapping on the way
    for (const [name, tx, tz] of [['glass wall', -4.6, -1.6], ['desks', 3, 0.5], ['room corner', 9, 9]]) {
      await page.evaluate(() => teevko.loadRoom('office')); await camera(page, 'top');
      const [x0, z0] = await podPos(page), a = await screen(page, x0, 2.25, z0), b0 = await screen(page, x0, 0, z0), b1 = await screen(page, tx, 0, tz);
      await page.mouse.move(...a); await page.mouse.down(); let bad = 0;
      for (let i = 1; i <= 25; i++) { await page.mouse.move(a[0] + (b1[0] - b0[0]) * i / 25, a[1] + (b1[1] - b0[1]) * i / 25); bad += (await overlapping(page)).length; }
      await page.mouse.up();
      check(`dragged onto the ${name}: never overlaps`, bad === 0, (await podPos(page)).map((v) => +v.toFixed(2)));
    }
  },
  async buttons(browser) {
    const page = await open(browser, URL_KEY);
    // ---- buttons and keys
    await page.evaluate(() => { teevko.loadRoom('office'); });
    await page.evaluate(() => { teevko.select(teevko.snapshot().findIndex((i) => i.type === 'pod')); });
    await page.click('#dup');
    for (let i = 0; i < 2; i++) await page.click('#library button:first-child');
    await page.click('#addPod');
    for (let i = 0; i < 7; i++) await page.click('#rotR');
    check('duplicate, add twice, turn: no overlaps', !(await overlapping(page)).length, { pods: await page.evaluate(() => teevko.pods().length) });
    const count = () => page.evaluate(() => teevko.snapshot().length);
    const n0 = await count(); await page.keyboard.press('Control+d'); check('Ctrl/Cmd+D no longer duplicates', n0 === await count());
    await page.evaluate(() => { for (let i = 0; i < 150; i++) document.querySelector('#addPod').click(); });
    check('a full room says so instead of stacking', !(await overlapping(page)).length && /No free space/.test(await page.textContent('#toast')), { pods: await page.evaluate(() => teevko.pods().length) });
  },
  async ownRoom(browser) {
    const page = await open(browser, URL_KEY);
    const size = () => page.evaluate(() => teevko.roomSize());
    const set = async (k, v) => { await page.fill('#room' + k, v); await page.press('#room' + k, 'Enter'); };
    check('own room: size fields only show for it', await page.isHidden('#roomSize'));
    await page.click('#roomSeg [data-key=custom]');
    check('own room: opens with a booth and the fields', await page.isVisible('#roomW') && await page.evaluate(() => teevko.pods().length) === 1);
    await page.evaluate(() => { for (const n of [1, 1, 3, 7]) document.querySelector(`#library button:nth-child(${n})`).click(); });
    await set('W', '4.4'); await set('D', '3.6');
    const mid = await page.evaluate(() => ({ items: teevko.snapshot().map((i) => i.type), blocking: teevko.blockingDoors() }));
    check('own room: a tighter room keeps furniture, clear of the booth door', mid.items.length > 1 && !mid.blocking.length && !(await overlapping(page)).length, mid);
    await set('W', '3.2'); await set('D', '3');
    // corners of every item must be inside the room
    const outside = () => page.evaluate(() => { const { W, D } = teevko.roomSize(); return teevko.scene.children.flatMap((g) => g.children).filter((o) => o.userData.isItem).filter((o) => { const [w, d] = o.userData.footprint, c = Math.abs(Math.cos(o.rotation.y)), s = Math.abs(Math.sin(o.rotation.y)); return Math.abs(o.position.x) + (c * w + s * d) / 2 > W / 2 + 0.3 || Math.abs(o.position.z) + (s * w + c * d) / 2 > D / 2 + 0.3; }).length; });
    check('own room: shrinking keeps the booth, nothing overlaps or sticks out', !(await overlapping(page)).length && !(await outside()) && await page.evaluate(() => teevko.pods().length) === 1, { ...(await size()), items: await page.evaluate(() => teevko.snapshot().length) });
    check('own room: nothing is left in front of the booth door', !(await page.evaluate(() => teevko.blockingDoors())).length, await page.evaluate(() => teevko.blockingDoors()));
    await set('H', '2.1'); check('own room: a low ceiling is flagged', /does not fit under a 2.1 m/.test(await page.textContent('#roomHint')));
    await set('H', '2.6'); check('own room: a normal ceiling is not', !/not fit/.test(await page.textContent('#roomHint')));
    await set('W', '500'); check('own room: limited to 20 m', (await size()).W === 20 && await page.inputValue('#roomW') === '20');
    await set('W', ''); check('own room: an emptied field goes back', (await size()).W === 20 && await page.inputValue('#roomW') === '20');
    await set('W', '3.2'); await page.shot('own-room');
    let sent = null;
    await page.route('https://api.web3forms.com/**', (r) => { sent = r.request().postDataJSON(); r.fulfill({ status: 200, body: '{"success":true}', contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }); });
    await fill(page); await page.click('#leadSend'); await page.waitForSelector('#leadDone:not([hidden])');
    check('own room: the quote request carries the size', /3.2 × 3 m, ceiling 2.6 m/.test(sent.room), sent.room);
    const again = await open(browser, sent.design_link);
    check('own room: the link reopens the same size and layout', await again.evaluate(() => JSON.stringify([teevko.roomSize(), teevko.snapshot()])) === await page.evaluate(() => JSON.stringify([teevko.roomSize(), teevko.snapshot()])));
    check('own room: no page errors', !page.errors.length && !again.errors.length, page.errors.concat(again.errors));
  },
  async quote(browser) {
    const page = await open(browser, URL_KEY);
    // ---- quote request
    await page.evaluate(() => teevko.loadRoom('hotel'));
    await page.click('#extSwatches [data-id=forest]'); await page.click('#ledToggle');
    let sent = null, answer = { status: 500, body: '{}' };
    await page.route('https://api.web3forms.com/**', (r) => { sent = r.request().postDataJSON(); r.fulfill({ ...answer, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }); });
    await fill(page); await page.click('#leadSend'); await page.waitForSelector('#leadError:not([hidden])');
    check('a failed send says so and keeps what was typed', await page.isHidden('#leadDone') && await page.inputValue('[name=name]') === 'Test Person');
    await page.shot('quote-error');
    answer = { status: 200, body: '{"success":true}' };
    await page.click('#leadSend'); await page.waitForSelector('#leadDone:not([hidden])');
    check('a sent request carries contact, finishes and link', sent.email === 'test@example.com' && sent.access_key === 'test-key' && /Forest.*LED/.test(sent.booth_finishes) && sent.design_link.includes('#d='), sent.booth_finishes);
    check('nothing personal is kept in the browser', await page.evaluate(() => localStorage.length === 0));
    await page.shot('quote-sent');
    const again = await open(browser, sent.design_link);
    check('the emailed link reopens the same design', await again.evaluate(() => JSON.stringify(teevko.snapshot())) === await page.evaluate(() => JSON.stringify(teevko.snapshot())));
    check('no page errors (desktop)', !page.errors.length && !again.errors.length, page.errors.concat(again.errors));
    await again.close(); await page.close();
  },
  async noKey(browser) {
    const nokey = await open(browser, URL_NOKEY); await fill(nokey); await nokey.click('#leadSend'); await nokey.waitForSelector('#leadError:not([hidden])');
    check('without the key it shows the error, never a thank-you', await nokey.isHidden('#leadDone')); await nokey.close();
  },
  async phone(browser) {
    // ---- phone
    for (const [w, h] of [[375, 812], [320, 568]]) {
      const m = await open(browser, URL_KEY, { width: w, height: h });
      const box = (s) => m.locator(s).boundingBox();
      const inView = async (s) => { const b = await box(s); return !!b && b.y >= 0 && b.y + b.height <= h && b.x >= 0 && b.x + b.width <= w && b.height >= 43; };
      check(`${w}px: quote and options buttons visible when closed`, await inView('#ctaBtn') && await inView('#panelToggle'), (await box('#panel')).height);
      await m.shot(`phone-${w}-closed`);
      await m.click('#panelToggle');
      await m.click('#roomSeg [data-key=custom]');
      check(`${w}px: own room fields fit`, await m.isVisible('#roomH') && (await box('#roomH')).height >= 44);
      await m.shot(`phone-${w}-own-room`);
      const sw = await box('#extSwatches .sw >> nth=0');
      check(`${w}px: still visible when open, swatches 44 px`, await inView('#ctaBtn') && sw.width >= 44, sw.width);
      await m.shot(`phone-${w}-open`);
      check(`${w}px: no sideways overflow`, await m.evaluate(() => { const p = document.querySelector('.panel-body'); return p.scrollWidth <= p.clientWidth; }));
      await m.close();
    }
  },
};
const only = process.argv.slice(2);
const queue = Object.entries(parts).filter(([n]) => !only.length || only.includes(n));
// Three at a time: without a graphics card, more than that starve each other and time out.
await Promise.all([1, 2, 3].map(async () => {
  for (let next; (next = queue.shift());) {
    const [name, run] = next, browser = await launch();
    try { await run(browser); } catch (e) { check(`${name} ran to the end`, false, e.message.split('\n')[0]); }
    await browser.close();
  }
}));
await Promise.all(servers.map((s) => s.close()));
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
