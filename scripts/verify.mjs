// Headless check: serve ./dist, load the app, screenshot default scene, trigger PNG export.
// Usage: npm run build && node scripts/verify.mjs [--url http://localhost:4173/] [--out preview.png]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const out = args.out || 'preview.png';
const query = args.query || '';
let server;
let url = args.url;
if (!url) {
  server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
  url = 'http://localhost:4173/';
  await new Promise((r) => setTimeout(r, 2500));
}
const exe = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
await page.goto(url + query, { waitUntil: 'load' });
await page.waitForFunction(() => window.teevko?.ready, null, { timeout: 60000 });
if (args.eval) await page.evaluate(args.eval);
await page.waitForTimeout(Number(args.wait || 4000));
await page.screenshot({ path: out });
console.log('screenshot ->', out);

if (!args.noexport) {
  const res = await page.evaluate(async () => {
    const b = await window.teevko.exportImage(2);
    const buf = new Uint8Array(await b.arrayBuffer());
    const bmp = await createImageBitmap(b);
    return { type: b.type, size: b.size, sig: Array.from(buf.slice(0, 8)), w: bmp.width, h: bmp.height, b64: btoa(Array.from(buf, (c) => String.fromCharCode(c)).join('')) };
  });
  const isPng = res.sig.join(',') === '137,80,78,71,13,10,26,10';
  writeFileSync('export-test.png', Buffer.from(res.b64, 'base64'));
  console.log(`export: type=${res.type} bytes=${res.size} ${res.w}x${res.h} pngSignature=${isPng} -> export-test.png`);
  const vid = await page.evaluate(() => ({ captureStream: !!HTMLCanvasElement.prototype.captureStream, mediaRecorder: typeof MediaRecorder !== 'undefined', vp9: typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/webm;codecs=vp9') }));
  console.log('video support:', JSON.stringify(vid));
}
if (args.interact) {
  // drag the pod with the mouse, rotate with R, check snapping + bounds, record a short video
  const before = await page.evaluate(() => { const p = window.teevko.pods()[0]; return { x: p.position.x, z: p.position.z, r: p.rotation.y }; });
  const scr = await page.evaluate(() => { const p = window.teevko.pods()[0]; const v = p.position.clone(); v.y = 1.0; v.project(window.teevko.camera); const c = window.teevko.renderer.domElement.getBoundingClientRect(); return { x: c.left + (v.x + 1) / 2 * c.width, y: c.top + (1 - v.y) / 2 * c.height }; });
  await page.mouse.move(scr.x, scr.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(scr.x + i * 15, scr.y + i * 6);
  await page.mouse.up();
  await page.keyboard.press('r');
  const after = await page.evaluate(() => { const p = window.teevko.pods()[0]; return { x: p.position.x, z: p.position.z, r: p.rotation.y, sel: window.teevko.selected()?.userData.label }; });
  const snapped = [after.x, after.z].every((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6);
  console.log('drag:', JSON.stringify({ before, after, snappedTo10cm: snapped, rotatedDeg: +((after.r - before.r) * 180 / Math.PI).toFixed(1) }));
  const v = await page.evaluate(async () => { const b = await window.teevko.recordVideo(2); return { type: b.type, size: b.size }; });
  console.log('video:', JSON.stringify(v));
}
console.log(errors.length ? 'console issues:\n' + errors.slice(0, 20).join('\n') : 'no console errors');
await browser.close();
server?.kill();
