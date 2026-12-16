export interface AirLevels {
  oxygen: number
  nitrogen: number
  argon: number
}

export function isAirLevels(value: unknown): value is AirLevels {
  if (typeof value !== 'object' || value === null) return false
  const air = value as Record<string, unknown>
  return ['oxygen', 'nitrogen', 'argon'].every(gas =>
    typeof air[gas] === 'number' && Number.isFinite(air[gas]) && air[gas] >= 0 && air[gas] <= 100)
}
