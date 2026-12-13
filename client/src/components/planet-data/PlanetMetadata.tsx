import ChartPanel from './ChartPanel'
import { formatNumber, isNumber, type SurveyPlanet } from './types'

const fields = [
  ['surface_gravity_g', 'Surface gravity', 'g'],
  ['surface_pressure_kpa', 'Atmospheric pressure', 'kPa'],
  ['rotation_period_hours', 'Rotation period', 'Earth-hours'],
  ['orbital_period_days', 'Orbital period', 'Earth-days'],
  ['axial_tilt_deg', 'Axial tilt', '°'],
  ['orbital_eccentricity', 'Orbital eccentricity', ''],
] as const

export default function PlanetMetadata({ planet }: { planet: SurveyPlanet }) {
  return <ChartPanel title="Core Planetary Data" className="survey-metadata">
    <dl>{fields.map(([field, label, unit]) => <div key={field}>
      <dt>{label}</dt>
      <dd>{isNumber(planet[field]) ? <>{field === 'orbital_eccentricity' ? formatNumber(planet[field]) : planet[field].toLocaleString('en-US', { maximumFractionDigits: 2 })} <span>{unit}</span></> : 'Data unavailable.'}</dd>
    </div>)}</dl>
  </ChartPanel>
}
