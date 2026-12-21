import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSpeech, type SpeechEvent } from './speech.js';

test('speech publishes text and a completed audio URL in order, cleans stale files, and recovers after failure', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'astrobio-speech-'));
  try {
    const expired = path.join(directory, 'expired.wav');
    await writeFile(expired, Buffer.alloc(60));
    await utimes(expired, 0, 0);
    const events: SpeechEvent[] = [];
    const started: string[] = [];
    let release!: () => void;
    const speak = createSpeech(directory, event => events.push(event), async (text, output) => {
      started.push(text);
      if (text === 'First\nline') await new Promise<void>(resolve => { release = resolve; });
      await writeFile(output, Buffer.alloc(60));
      if (text === 'Fail') throw new Error('Generator unavailable');
    });
    const first = speak('First\nline');
    const second = speak('Second');
    // Wait for the first generator to start, without depending on file I/O timing.
    while (!release) await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(started, ['First\nline']);
    assert.equal(events.length, 0);
    release();
    await Promise.all([first, second]);
    assert.deepEqual(events.map(event => event.text), ['First\nline', 'Second']);
    for (const event of events) {
      assert.equal(event.type, 'speech');
      assert.equal(event.audio_url, `/api/speech/${event.id}.wav`);
      assert.equal((await readFile(path.join(directory, `${event.id}.wav`))).length, 60);
    }
    await assert.rejects(speak('Fail'), /Generator unavailable/);
    await speak('After failure');
    assert.equal(events.at(-1)?.text, 'After failure');
    assert.equal((await readdir(directory)).length, 3);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
