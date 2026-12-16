import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Keep announcements in order so successive hardware updates do not overlap.
let pending = Promise.resolve();
export function speak(text: string) {
  pending = pending.then(() => new Promise<void>((resolve) => {
    const piper = spawn(fileURLToPath(new URL('../../.venv/bin/python', import.meta.url)), [
      '-m', 'piper',
      '-m', fileURLToPath(new URL('../voices/en_GB-alba-medium.onnx', import.meta.url)),
      '--', text,
    ], { stdio: 'inherit' });
    piper.once('error', (error) => {
      console.error('Unable to speak announcement:', error);
      resolve();
    });
    piper.once('close', (code) => {
      if (code !== null && code !== 0) console.error(`Speech process exited with code ${code}`);
      resolve();
    });
  }));
}
