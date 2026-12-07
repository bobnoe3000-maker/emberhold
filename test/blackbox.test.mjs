// The flight recorder (src/ui/blackbox.js, the owner 2026-12-07: "the game crashed and reloaded.. is there a way to
// debug"): how the next start reads the way the run before it ended, from the log it left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lastEnding } from '../src/ui/blackbox.js';

const e = (k, x = {}) => ({ k, at: '', ...x });

test('a first start has nothing to say', () => {
  assert.equal(lastEnding([e('boot')]).kind, 'none');
  assert.equal(lastEnding([]).kind, 'none');
});

test('a change begun and never settled, then a start: dropped mid-change, with where from and to', () => {
  const r = lastEnding([e('boot'), e('settled'), e('change', { from: 'overland (vale)', to: 'overland (fens)' }), e('boot')]);
  assert.equal(r.kind, 'mid-change');
  assert.equal(r.entry.to, 'overland (fens)');
});

test('an error inside the change still reads as the change', () => {
  assert.equal(lastEnding([e('boot'), e('change'), e('error', { msg: 'x' }), e('boot')]).kind, 'mid-change');
});

test('a settled change and play after it, no pagehide: dropped while playing', () => {
  assert.equal(lastEnding([e('boot'), e('change'), e('settled'), e('boot')]).kind, 'playing');
  assert.equal(lastEnding([e('boot'), e('away'), e('back'), e('boot')]).kind, 'playing');
});

test('a reload or close by hand, or a drop in the background, is nothing to report', () => {
  assert.equal(lastEnding([e('boot'), e('change'), e('hide'), e('boot')]).kind, 'closed');
  assert.equal(lastEnding([e('boot'), e('settled'), e('away'), e('boot')]).kind, 'away');
});

test('only the run just before counts: an older drop is not reported again', () => {
  assert.equal(lastEnding([e('boot'), e('change'), e('boot'), e('settled'), e('hide'), e('boot')]).kind, 'closed');
});
