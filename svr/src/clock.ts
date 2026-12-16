import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';

interface ClockState {
  start_time: number | null;
  duration_seconds: number;
  paused_at: number | null;
}

export class MissionClock {
  private state: ClockState;

  constructor(private file: string, private now = Date.now, private durationSeconds = 1800) {
    this.state = { start_time: null, duration_seconds: durationSeconds, paused_at: null };
    if (existsSync(file)) {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      if (!saved || !Number.isFinite(saved.duration_seconds) || saved.duration_seconds < 0 ||
          !(saved.start_time === null || Number.isFinite(saved.start_time)) ||
          !(saved.paused_at === null || Number.isFinite(saved.paused_at))) {
        throw new Error('Invalid persisted mission clock');
      }
      this.state = saved;
    }
  }

  snapshot() {
    const server_time = this.now();
    const { start_time, duration_seconds, paused_at } = this.state;
    const remaining = start_time === null ? duration_seconds :
      Math.max(0, duration_seconds - ((paused_at ?? server_time) - start_time) / 1000);
    return { ...this.state, time_remaining: remaining, running: start_time !== null && paused_at === null && remaining > 0, server_time };
  }

  private save(next: ClockState) {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(next));
    renameSync(`${this.file}.tmp`, this.file);
    this.state = next;
    return this.snapshot();
  }

  start(reset = true) {
    const now = this.now();
    if (!reset && this.state.start_time !== null) {
      if (this.state.paused_at === null) return this.snapshot();
      return this.save({ ...this.state, start_time: this.state.start_time + now - this.state.paused_at, paused_at: null });
    }
    return this.save({ ...this.state, start_time: now, duration_seconds: this.durationSeconds, paused_at: null });
  }

  pause() {
    if (this.state.start_time === null || this.state.paused_at !== null) return this.snapshot();
    return this.save({ ...this.state, paused_at: this.now() });
  }

  set(value: { start_time?: number; time_remaining?: number }) {
    if (value.start_time !== undefined) {
      return this.save({ ...this.state, start_time: value.start_time, paused_at: null });
    }
    const now = this.now();
    return this.save({
      ...this.state,
      start_time: now - (this.state.duration_seconds - value.time_remaining!) * 1000,
      paused_at: this.snapshot().running ? null : now,
    });
  }
}
