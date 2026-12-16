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
    let clock = new MissionClock(file, () => now, 3600);
    assert.equal(clock.snapshot().running, false);
    clock.start();
    now += 90_000;
    assert.equal(clock.snapshot().time_remaining, 3510);
    clock.pause();
    now += 120_000;
    clock = new MissionClock(file, () => now, 3600);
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
    clock = new MissionClock(file, () => now + 10_000, 3600);
    assert.equal(clock.snapshot().time_remaining, 3530);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('new missions default to thirty minutes and support a configured duration', () => {
  const dir = mkdtempSync(join(tmpdir(), 'astrobio-clock-default-'));
  try {
    assert.equal(new MissionClock(join(dir, 'default.json')).snapshot().time_remaining, 1800);
    assert.equal(new MissionClock(join(dir, 'custom.json'), Date.now, 900).snapshot().time_remaining, 900);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});


test('reset uses configured duration after loading an older saved mission', () => {
  const dir = mkdtempSync(join(tmpdir(), 'astrobio-clock-reset-'));
  try {
    const file = join(dir, 'clock.json');
    new MissionClock(file, () => 1000, 3600).start();
    const clock = new MissionClock(file, () => 11000);
    assert.equal(clock.snapshot().time_remaining, 3590);
    assert.equal(clock.start().time_remaining, 1800);
    assert.equal(new MissionClock(file, () => 11000).snapshot().duration_seconds, 1800);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
