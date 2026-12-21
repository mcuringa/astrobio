import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const speechDirectory = fileURLToPath(new URL('../data/speech/', import.meta.url));
const lifetime = 60 * 60 * 1000;

export interface SpeechEvent {
  type: 'speech';
  id: string;
  text: string;
  audio_url: string;
}

export function generateAudio(text: string, output: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const piper = spawn(fileURLToPath(new URL('../../.venv/bin/python', import.meta.url)), [
      '-m', 'piper',
      '-m', fileURLToPath(new URL('../voices/en_GB-alba-medium.onnx', import.meta.url)),
      '--output-file', output,
    ], { stdio: ['pipe', 'ignore', 'inherit'] });
    piper.once('error', reject);
    piper.stdin.on('error', reject);
    piper.once('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`Speech process exited with code ${code}`));
    });
    // Keep multiline text and leading dashes literal.
    piper.stdin.end(text + '\n');
  });
}

export function createSpeech(
  directory: string,
  publish: (event: SpeechEvent) => void,
  generate = generateAudio,
) {
  let pending = Promise.resolve();

  async function cleanExpired() {
    await mkdir(directory, { recursive: true });
    for (const name of await readdir(directory)) {
      if (!name.endsWith('.wav')) continue;
      const file = path.join(directory, name);
      if (Date.now() - (await stat(file)).mtimeMs > lifetime) await rm(file, { force: true });
    }
  }

  return (text: string): Promise<void> => {
    const job = pending.then(async () => {
      await cleanExpired();
      const id = randomUUID();
      const output = path.join(directory, `${id}.wav`);
      try {
        await generate(text, output);
        const audio = await stat(output);
        if (audio.size <= 44) throw new Error('Speech generator produced no audio');
        publish({ type: 'speech', id, text, audio_url: `/api/speech/${id}.wav` });
      } catch (error) {
        await rm(output, { force: true });
        throw error;
      }
    });
    // A failed synthesis must not prevent later announcements.
    pending = job.catch(() => {});
    return job;
  };
}
