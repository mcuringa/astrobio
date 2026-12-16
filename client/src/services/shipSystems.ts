export const systemRows = [
  ['communications', 'Communications'],
  ['autopilot', 'Autopilot'],
  ['computer_systems', 'Computer Systems'],
  ['life_support', 'Life Support'],
  ['oxygen_level', 'Oxygen Level'],
  ['navigation', 'Navigation'],
  ['propulsion', 'Propulsion'],
] as const
export type SystemId = typeof systemRows[number][0]
export type SystemStatus = 'DAMAGED' | 'DEGRADED' | 'LOW' | 'MANUAL' | 'STANDBY' | 'NOMINAL' | 'ONLINE'
export type Systems = Record<SystemId, SystemStatus>
export interface ClockSample {
  time_remaining: number
  running: boolean
  received: number
}
export function isSystems(value: unknown): value is Systems {
  if (typeof value !== 'object' || value === null) return false
  const systems = value as Record<string, unknown>
  return systemRows.every(([id]) => ['DAMAGED', 'DEGRADED', 'LOW', 'MANUAL', 'STANDBY', 'NOMINAL', 'ONLINE'].includes(systems[id] as string))
}

export function orderedSystemRows(systems: Systems | null) {
  if (systems?.life_support !== 'ONLINE') return [...systemRows]
  return [...systemRows.filter(([id]) => id !== 'life_support'),
    ...systemRows.filter(([id]) => id === 'life_support')]
}
