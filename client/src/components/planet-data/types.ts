import type { SurfaceMeasurements } from './surfaceCoverage'
import type { Planet } from '../../services/planets'

export interface TemperatureObservation {
  month: number
  min: number
  q1: number
  median: number
  q3: number
  max: number
}
export interface SeismicMonth { month: number; count: number }
export interface SeismicEvent { year: number; magnitude: number }

export const gases = [
  ['atmo_N2_pct', 'N₂'], ['atmo_O2_pct', 'O₂'], ['atmo_Ar_pct', 'Ar'],
  ['atmo_CO2_pct', 'CO₂'], ['atmo_H2_pct', 'H₂'], ['atmo_He_pct', 'He'],
  ['atmo_CH4_pct', 'CH₄'], ['atmo_H2O_pct', 'H₂O'], ['atmo_NH3_pct', 'NH₃'],
  ['atmo_SO2_pct', 'SO₂'], ['atmo_H2S_pct', 'H₂S'], ['atmo_CO_pct', 'CO'],
] as const

type GasField = typeof gases[number][0]
export type SurveyPlanet = Planet & SurfaceMeasurements & Partial<Record<GasField, number | null>> & {
  z_offset?: number | null
  y_offset?: number | null
  axial_tilt_deg?: number | null
  orbital_eccentricity?: number | null
  temperature_reference?: string | null
  temperature?: TemperatureObservation[] | null
  seismic_monthly?: SeismicMonth[] | null
  seismic_events?: SeismicEvent[] | null
}

export const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
export const isGasGiant = (planet: SurveyPlanet) => /gas giant/i.test(planet.classification)
export const formatNumber = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 4 })
