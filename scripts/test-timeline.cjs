const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(path.join(tmpdir(), 'iv-timeline-'));
const root = path.resolve(__dirname, '..');
try {
  const compiler = process.env.TIMELINE_TSC || require.resolve('typescript/bin/tsc', { paths: [root] });
  execFileSync(process.execPath, [compiler, 'src/features/video-editor/domain/timeline.ts', '--strict', '--target', 'ES2020', '--module', 'commonjs', '--skipLibCheck', '--outDir', dir], { cwd: root, stdio: 'inherit' });
  const { duration, sliceTimeline, splitTimeline, replaceRange, removeRange } = require(path.join(dir, 'timeline.js'));
  const original = Object.freeze([Object.freeze({ assetId: 'A', inMs: 0, outMs: 30000 })]);
  const replacement = [{ assetId: 'B', inMs: 2000, outMs: 7000 }];
  const tests = {
    trim: () => assert.equal(duration(sliceTimeline(original, 5000, 20000)), 15000),
    split: () => assert.deepEqual(splitTimeline(original, 10000).map(duration), [10000, 20000]),
    remove: () => assert.deepEqual(removeRange(original, 10000, 20000), [{ assetId: 'A', inMs: 0, outMs: 10000 }, { assetId: 'A', inMs: 20000, outMs: 30000 }]),
    replace: () => assert.equal(duration(replaceRange(original, 10000, 20000, replacement)), 25000),
    acrossClips: () => assert.deepEqual(sliceTimeline(replaceRange(original, 10000, 20000, replacement), 8000, 17000), [{ assetId: 'A', inMs: 8000, outMs: 10000 }, { assetId: 'B', inMs: 2000, outMs: 7000 }, { assetId: 'A', inMs: 20000, outMs: 22000 }]),
    emptyRange: () => assert.deepEqual(sliceTimeline(original, 10000, 10000), []),
    invalid: () => { assert.throws(() => removeRange(original, -1, 2000), RangeError); assert.throws(() => replaceRange(original, 20000, 10000, replacement), RangeError); assert.throws(() => sliceTimeline(original, 0, 31000), RangeError); },
    immutable: () => assert.deepEqual(original, [{ assetId: 'A', inMs: 0, outMs: 30000 }]),
  };
  for (const [name, test] of Object.entries(tests)) { test(); console.log(`PASS ${name}`); }
  console.log(`${Object.keys(tests).length} timeline checks passed.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
