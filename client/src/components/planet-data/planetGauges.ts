import { isNumber, type SurveyPlanet } from './types'

export const missionTolerance = 0.2

function gaugeScale(values: number[], earth: number) {
  const measurements = values.filter(isNumber)
  const min = Math.min(...measurements)
  const max = Math.max(...measurements)
  if (min >= max) return null
  return {
    min, max, earth,
    targetMin: earth * (1 - missionTolerance),
    targetMax: earth * (1 + missionTolerance),
  }
}

export function planetGauges(catalogue: SurveyPlanet[]) {
  return {
    surface_gravity_g: gaugeScale(catalogue.map(p => p.surface_gravity_g), 1),
    surface_pressure_kpa: gaugeScale(catalogue.map(p => p.surface_pressure_kpa), 101.325),
  }
}

export type PlanetGauges = ReturnType<typeof planetGauges>
