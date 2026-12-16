import { test } from 'node:test';
import assert from 'node:assert/strict';
import { airAnnouncement, AirSpeech } from './air.js';

test('air events announce all three independent percentages in order', () => {
  assert.equal(airAnnouncement({ oxygen: 21, nitrogen: 78, argon: 1 }),
    "Change to ship's life support.\n\nOxygen: 21 percent.\nNitrogen: 78 percent.\nArgon: 1 percent.");
  assert.ok(airAnnouncement({ oxygen: 0, nitrogen: 100, argon: 50.5 }));
});

test('incomplete or invalid air percentages cannot produce speech', () => {
  for (const air of [null, {}, { oxygen: 21, nitrogen: 78 },
    { oxygen: '21', nitrogen: 78, argon: 1 },
    ...[-1, 101, NaN, Infinity].map(oxygen => ({ oxygen, nitrogen: 78, argon: 1 }))]) {
    assert.equal(airAnnouncement(air), null);
  }
});

test('optimal mix includes tolerance boundaries and excludes each out-of-range gas', async () => {
  const { isOptimalAir } = await import('./air.js');
  for (const oxygen of [20, 21, 22]) {
    for (const nitrogen of [77, 78, 79]) {
      for (const argon of [1, 1.5, 2]) assert.equal(isOptimalAir({ oxygen, nitrogen, argon }), true);
    }
  }
  for (const air of [
    { oxygen: 19.9, nitrogen: 78, argon: 1 },
    { oxygen: 22.1, nitrogen: 78, argon: 1 },
    { oxygen: 21, nitrogen: 76.9, argon: 1 },
    { oxygen: 21, nitrogen: 79.1, argon: 1 },
    { oxygen: 21, nitrogen: 78, argon: 0.9 },
    { oxygen: 21, nitrogen: 78, argon: 2.1 },
  ]) assert.equal(isOptimalAir(air), false);
});


test('air speech silences the baseline and duplicates, then announces changed gases', () => {
  let now = 0;
  const speech = new AirSpeech(() => now);
  const levels = { oxygen: 20, nitrogen: 78, argon: 1 };
  assert.equal(speech.reading(levels), null);
  assert.equal(speech.reading(levels), null);
  now = 1000;
  levels.oxygen = 21;
  assert.equal(speech.reading(levels), airAnnouncement(levels));
  now = 2000;
  levels.nitrogen = 79;
  assert.equal(speech.reading(levels), 'Nitrogen: 79 percent.');
  now = 3000;
  levels.oxygen = 22;
  levels.argon = 2;
  assert.equal(speech.reading(levels), 'Oxygen: 22 percent.\nArgon: 2 percent.');
  assert.equal(speech.reading(levels), null);
});

test('air speech uses the time of the last changed reading, ignoring duplicates', () => {
  let now = 0;
  const speech = new AirSpeech(() => now);
  const levels = { oxygen: 20, nitrogen: 78, argon: 1 };
  speech.reading(levels);
  levels.oxygen = 21;
  speech.reading(levels);
  now = 60_000;
  levels.oxygen = 22;
  assert.equal(speech.reading(levels), 'Oxygen: 22 percent.');
  now = 120_000;
  assert.equal(speech.reading(levels), null);
  now = 120_001;
  levels.oxygen = 21;
  assert.equal(speech.reading(levels), airAnnouncement(levels));
});

test('new-game reset silences a fresh baseline and restores the first full announcement', () => {
  const speech = new AirSpeech(() => 0);
  speech.reading({ oxygen: 20, nitrogen: 78, argon: 1 });
  speech.reading({ oxygen: 21, nitrogen: 78, argon: 1 });
  speech.reset();
  assert.throws(() => speech.reading({ oxygen: 21 }));
  assert.equal(speech.reading({ oxygen: 21, nitrogen: 78, argon: 1 }), null);
  const levels = { oxygen: 22, nitrogen: 78, argon: 1 };
  assert.equal(speech.reading(levels), airAnnouncement(levels));
});
