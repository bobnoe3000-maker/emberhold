// The Frame test's rows (src/render3d/frametest.js, the menu's Graphics): each changes what's drawn, and puts it back. Its
// "Antialiasing off" row set a number Luminati's PostFX reads only as it's made, so the phone timed the same picture twice
// and antialiasing's cost was written down as 0 ms (docs/performance-options.md; the AAA evaluation, 2026-12-24).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { variants } from '../src/render3d/frametest.js';

test('"Antialiasing off" draws the scene without samples, and puts them back', () => {
  let freed = 0; const rt = { samples: 4, dispose: () => { freed++; } }, w = { game: { postfx: { samples: 4, _w: 100, _sceneRT: rt } } };
  const row = variants({ dof: 'soft', res: 'sharp' }, 'all').find((v) => v.id === 'msaa');
  assert.ok(row); row.on(w);
  assert.equal(rt.samples, 0); assert.equal(freed, 1, 'its buffers let go, so they are made again without');
  row.off(w); assert.equal(rt.samples, 4); assert.equal(freed, 2);
});

test('Luminati still draws into the target the row turns', () => {   // (its built module: the field's name kept)
  const dir = new URL('../src/vendor/luminati-80e1aa6/', import.meta.url), chunks = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  assert.ok(/this\._sceneRT\s*=\s*\w+\([^;]{0,60}samples:\s*this\.samples/.test(chunks), 'made with its samples');
  assert.ok(/setRenderTarget\(this\._sceneRT\)/.test(chunks), 'and drawn into');
});
