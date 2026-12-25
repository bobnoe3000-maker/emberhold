// look-parts.mjs — every part of the AAA look alone, on Quality low and high (docs/aaa-look-proposal.md; tools/render3d/look/).
// A part's shaders lean on what its neighbours set up (the light part's soft shadow map, the ground's lift): one that compiles
// only beside them drew nobody at all. Each part is opened alone, and all of them together, in a town and in a dungeon fight's
// room, a few frames are drawn with everything in, and the page's console is read: a shader that won't compile or link, or a
// uniform of the wrong kind, fails it. Exit 1 on any.
//
//   node tools/capture/look-parts.mjs [--parts figures,light|all] [--quality low,high] [--out dir]
//     --out: the frame each was checked on, <out>/<part>-<quality>-<place>.png, to look at
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { modelsIn, quality } from './page.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const src = readFileSync(join(ROOT, 'tools/render3d/look/flags.js'), 'utf8'), all = [...(/PARTS = [^[]*\[([^\]]*)\]/.exec(src)?.[1] || '').matchAll(/'(\w+)'/g)].map((m) => m[1]);
const want = arg('parts', 'all'), parts = want === 'all' ? [...all, 'aaa'] : want.split(','), out = arg('out', '');
if (!parts.length) throw new Error('look-parts: no parts found in tools/render3d/look/flags.js');
if (out) await mkdir(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };
const srv = createServer(async (req, res) => {
  const p = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  try { const b = await readFile(p); res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(null)));
const base = `http://localhost:${/** @type {any} */ (srv.address()).port}`, exe = ['/opt/pw-browsers/chromium'].find((p) => existsSync(p));
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const PLACES = { town: 'scene=town&region=vale&tod=dusk', stage: 'scene=stage&show=fx&foes=gob&lv=6&site=barrows&floor=0&room=big&panel=0' };
let bad = 0;
for (const q of arg('quality', 'low,high').split(',')) for (const part of parts) for (const [place, at] of Object.entries(PLACES)) {
  const page = await b.newPage({ viewport: { width: 390, height: 600 } }), errs = new Set(); page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => errs.add(e.message.slice(0, 300)));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /shader|program|uniform|INVALID_/i.test(t) && !/parallel_shader_compile|ReadPixels/.test(t)) errs.add(t.slice(0, 500)); });
  await quality(page, q); await page.goto(`${base}/index.html?dev&manual&notitle&${at}&look=${part}`);
  await page.waitForFunction(() => typeof globalThis.__frame === 'function');
  await page.evaluate(async () => { const end = performance.now() + 120000; globalThis.__lumDraw = false;
    while (!(globalThis.__world3d?.world && !globalThis.__renderer.transiting && globalThis.__world3d.world.stats.level >= 1) && performance.now() < end) { for (let i = 0; i < 4; i++) globalThis.__frame(16); await new Promise((r) => setTimeout(r, 0)); } globalThis.__lumDraw = true; });
  await modelsIn(page);
  const url = await page.evaluate(() => { for (let i = 0; i < 3; i++) globalThis.__frame(33); return globalThis.__world3d.world.game.engine.renderer.domElement.toDataURL('image/png'); });
  if (out) await writeFile(join(out, `${part}-${q}-${place}.png`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${errs.size ? 'FAIL' : 'ok  '}  ${part} · ${q} · ${place}${[...errs].map((e) => '\n      ' + e).join('')}`); if (errs.size) bad++;
  await page.close();
}
await b.close(); srv.close();
console.log(bad ? `look-parts: ${bad} failed` : 'look-parts: every one compiles'); process.exit(bad ? 1 : 0);
