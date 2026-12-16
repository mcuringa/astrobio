import { airAnnouncement, isOptimalAir } from "./air.js";

export const initialSystems = {
  communications: 'DAMAGED',
  autopilot: 'DAMAGED',
  computer_systems: 'DAMAGED',
  life_support: 'DEGRADED',
  oxygen_level: 'LOW',
  navigation: 'MANUAL',
  propulsion: 'STANDBY',
} as const;

export type SystemId = keyof typeof initialSystems;
export type SystemStatus = 'DAMAGED' | 'DEGRADED' | 'LOW' | 'MANUAL' | 'STANDBY' | 'NOMINAL' | 'ONLINE';
const statuses = new Set<SystemStatus>(['DAMAGED', 'DEGRADED', 'LOW', 'MANUAL', 'STANDBY', 'NOMINAL', 'ONLINE']);

export class ShipSystems {
  private systems: Record<SystemId, SystemStatus> = { ...initialSystems };

  snapshot() { return { ...this.systems }; }

  applyAir(air: unknown): string | null {
    if (airAnnouncement(air) === null) throw new Error('Invalid air percentages');
    const optimal = isOptimalAir(air);
    if (this.systems.life_support === 'DEGRADED' && optimal) {
      this.update({ life_support: 'ONLINE' });
      return 'Life support optimal.';
    }
    if (this.systems.life_support === 'ONLINE' && !optimal) {
      this.update({ life_support: 'DEGRADED' });
      return 'Life support degraded.';
    }
    return null;
  }

  update(patch: unknown) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).length === 0) {
      throw new Error('Provide a nonempty object of system statuses');
    }
    for (const [id, status] of Object.entries(patch)) {
      if (!Object.hasOwn(initialSystems, id) || !statuses.has(status as SystemStatus)) {
        throw new Error('Unknown system or status');
      }
      if ((id === 'communications' || id === 'autopilot') && status !== 'DAMAGED') {
        throw new Error('Communications and Autopilot are permanently damaged');
      }
    }
    this.systems = { ...this.systems, ...patch };
    return this.snapshot();
  }
}
