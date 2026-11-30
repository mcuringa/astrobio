import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MissionClock } from './clock.js';

test('clock persists, pauses, resumes, resets, accepts adjustments and expires', () => {
  const dir = mkdtempSync(join(tmpdir(), 'astrobio-clock-'));
  try {
    const file = join(dir, 'clock.json');
    let now = 1_000_000;
    let clock = new MissionClock(file, () => now);
    assert.equal(clock.snapshot().running, false);
    clock.start();
    now += 90_000;
    assert.equal(clock.snapshot().time_remaining, 3510);
    clock.pause();
    now += 120_000;
    clock = new MissionClock(file, () => now);
    assert.equal(clock.snapshot().time_remaining, 3510);
    clock.start(false);
    now += 10_000;
    assert.equal(clock.snapshot().time_remaining, 3500);
    clock.set({ time_remaining: 65 });
    assert.equal(clock.snapshot().running, true);
    clock.pause();
    clock.set({ time_remaining: 30 });
    now += 10_000;
    assert.equal(clock.snapshot().time_remaining, 30);
    clock.start(false);
    now += 31_000;
    assert.equal(clock.snapshot().time_remaining, 0);
    assert.equal(clock.snapshot().running, false);
    clock.start();
    assert.equal(clock.snapshot().time_remaining, 3600);
    clock.set({ start_time: now - 60_000 });
    assert.equal(clock.snapshot().time_remaining, 3540);
    clock = new MissionClock(file, () => now + 10_000);
    assert.equal(clock.snapshot().time_remaining, 3530);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
