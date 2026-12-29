export const surfaceMaterials = [
  { field: 'cover_liquid_water_pct', name: 'Water', color: '#4098f7' },
  { field: 'cover_water_ice_pct', name: 'Ice', color: '#b7edf5' },
  { field: 'cover_vegetation_pct', name: 'Vegetation', color: '#73c66b' },
  { field: 'cover_bare_rock_pct', name: 'Rock', color: '#9599ab' },
  { field: 'cover_soil_sand_dust_pct', name: 'Soil', color: '#dba45d' },
  { field: 'cover_other_pct', name: 'Other', color: '#cf82d8' },
] as const

export type SurfaceMeasurements = Partial<Record<typeof surfaceMaterials[number]['field'], number | null>>

export function surfaceSquareCounts(planet: SurfaceMeasurements): number[] | null {
  const percentages = surfaceMaterials.map(({ field }) => planet[field])
  if (!percentages.every((value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)) return null
  const total = percentages.reduce((sum, value) => sum + value, 0)
  if (Math.abs(total - 100) > 0.01) return null
  // Allocate fractional percentages by largest remainder, keeping exactly 100 squares.
  const quotas = percentages.map(value => value / total * 100)
  const counts = quotas.map(Math.floor)
  const ranked = quotas.map((value, index) => ({ index, remainder: value - counts[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
  const remaining = 100 - counts.reduce((sum, count) => sum + count, 0)
  for (const { index } of ranked.slice(0, remaining)) counts[index]++
  return counts
}
