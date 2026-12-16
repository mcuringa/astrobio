export function airAnnouncement(air: unknown): string | null {
  if (typeof air !== 'object' || air === null) return null;
  const { oxygen, nitrogen, argon } = air as Record<string, unknown>;
  if (![oxygen, nitrogen, argon].every(value =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)) return null;
  return "Change to ship's life support.\n\n" +
    `Oxygen: ${oxygen} percent.\n` +
    `Nitrogen: ${nitrogen} percent.\n` +
    `Argon: ${argon} percent.`;
}

export function isOptimalAir(air: unknown): boolean {
  if (airAnnouncement(air) === null) return false;
  const { oxygen, nitrogen, argon } = air as Record<string, number>;
  return Math.abs(oxygen - 21) <= 1 && Math.abs(nitrogen - 78) <= 1 && argon >= 1 && argon <= 2;
}

const gasLabels = [
  ['oxygen', 'Oxygen'],
  ['nitrogen', 'Nitrogen'],
  ['argon', 'Argon'],
] as const;
export type AirLevels = Record<typeof gasLabels[number][0], number>;

export class AirSpeech {
  private previous: AirLevels | null = null;
  private lastChange: number | null = null;

  constructor(private now = () => performance.now()) {}

  reset() {
    this.previous = null;
    this.lastChange = null;
  }

  reading(air: unknown): string | null {
    const full = airAnnouncement(air);
    if (full === null) throw new Error('Invalid air percentages');
    const levels = air as AirLevels;
    if (this.previous === null) {
      this.previous = { ...levels };
      return null;
    }
    const changed = gasLabels.filter(([gas]) => levels[gas] !== this.previous![gas]);
    if (changed.length === 0) return null;

    const now = this.now();
    const announcement = this.lastChange === null || now - this.lastChange > 60_000
      ? full
      : changed.map(([gas, label]) => `${label}: ${levels[gas]} percent.`).join('\n');
    this.previous = { ...levels };
    this.lastChange = now;
    return announcement;
  }
}
