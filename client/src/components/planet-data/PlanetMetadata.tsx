import orbitIcon from '../../assets/img/orbit.svg'
import planetIcon from '../../assets/img/planet.svg'
import rotationIcon from '../../assets/img/rotation.svg'
import starIcon from '../../assets/img/star.svg'
import ChartPanel from './ChartPanel'
import { missionTolerance, type PlanetGauges } from './planetGauges'
import { formatNumber, isNumber, type SurveyPlanet } from './types'

const fields = [
  ['surface_gravity_g', 'Surface gravity', 'g'],
  ['surface_pressure_kpa', 'Atmospheric pressure', 'kPa'],
  ['rotation_period_hours', 'Rotation period', 'Earth-hours'],
  ['orbital_period_days', 'Orbital period', 'Earth-days'],
  ['axial_tilt_deg', 'Axial tilt', '°'],
  ['orbital_eccentricity', 'Orbital eccentricity', ''],
] as const

function Gauge({ scale, value, unit }: { scale: PlanetGauges[keyof PlanetGauges]; value: number; unit: string }) {
  if (!scale) return null
  const { min, max, earth, targetMin, targetMax } = scale
  const position = (n: number) => 100 * Math.max(0, Math.min(1, (n - min) / (max - min)))
  const description = `Catalogue ${formatNumber(min)}–${formatNumber(max)} ${unit}. Earth ${formatNumber(earth)} ${unit}. Mission target ${formatNumber(targetMin)}–${formatNumber(targetMax)} ${unit}.`
  return <div className="metadata-gauge" role="img" aria-label={description} title={description}>
    <svg viewBox="0 0 110 23" preserveAspectRatio="none" aria-hidden="true">
      <rect x="5" y="10" width="100" height="9" rx="2" fill="#395363" />
      <rect x={5 + position(targetMin)} y="10" width={position(targetMax) - position(targetMin)} height="9" fill="#64d79c" />
      {min <= earth && earth <= max &&
        <path d="M0 10v12" transform={`translate(${5 + position(earth)} 0)`} stroke="#edfff8" strokeWidth="1.5" />}
      <path d="M-5 0H5L0 9Z" transform={`translate(${5 + position(value)} 0)`} fill="#ffbf58" />
    </svg>
    <div><span>{formatNumber(min)}</span><span>{formatNumber(max)}</span></div>
  </div>
}

function AxialTilt({ degrees }: { degrees: number }) {
  return <svg viewBox="0 0 80 60" className="metadata-icon" aria-hidden="true">
    <g transform={`rotate(${degrees} 40 30)`}>
      <image href={planetIcon} x="20" y="10" width="40" height="40" style={{ filter: 'invert(1)' }} />
      <path d="M40 2V58" stroke="#ffbf58" strokeWidth="3" />
    </g>
    <path d="M40 2V58" stroke="#0d1822" strokeWidth="3" strokeDasharray="3 3" />
    <path d="M40 2V58" stroke="#8eeaff" strokeWidth="2" strokeDasharray="2 4" />
  </svg>
}

function Eccentricity({ value }: { value: number }) {
  if (value < 0 || value >= 1) return null
  // Hold the nearest distance constant while the orbit fits in the icon.
  const a = Math.min(26, 20 / (1 - value))
  const b = a * Math.sqrt(1 - value ** 2)
  const focus = 40 - a * value
  return <svg viewBox="0 0 80 60" className="metadata-icon" role="img" aria-label="Orbit compared with a circle at the closest distance to the star">
    <title>The dotted circle marks the closest distance to the star.</title>
    <circle cx={focus} cy="30" r={a * (1 - value)} fill="none" stroke="#7297a9" strokeWidth="1.5" strokeDasharray="3 3" />
    <ellipse cx="40" cy="30" rx={a} ry={b} fill="none" stroke="#aaeeff" strokeWidth="2" />
    <image href={starIcon} x={focus - 10} y="20" width="20" height="20" />
    <circle cx={40 + a} cy="30" r="3.5" fill="#aaeeff" />
  </svg>
}

type Field = typeof fields[number][0]

function Indicator({ field, value, unit, gauges }: { field: Field; value: number; unit: string; gauges: PlanetGauges }) {
  switch (field) {
    case 'surface_gravity_g':
    case 'surface_pressure_kpa':
      return <Gauge scale={gauges[field]} value={value} unit={unit} />
    case 'rotation_period_hours':
      return <img className="metadata-icon" src={rotationIcon} alt="" />
    case 'orbital_period_days':
      return <img className="metadata-icon" src={orbitIcon} alt="" />
    case 'axial_tilt_deg':
      return <AxialTilt degrees={value} />
    case 'orbital_eccentricity':
      return <Eccentricity value={value} />
  }
}

export default function PlanetMetadata({ planet, gauges }: { planet: SurveyPlanet; gauges: PlanetGauges }) {
  return <ChartPanel title="Core Planetary Data" className="survey-metadata">
    {(gauges.surface_gravity_g || gauges.surface_pressure_kpa) && <div className="metadata-key">
      <span>Planet</span><span>Mission target (Earth ±{missionTolerance * 100}%)</span>
    </div>}
    <dl>{fields.map(([field, label, unit]) => {
      const value = planet[field]
      return <div key={field}>
        <dt>{label}</dt>
        {isNumber(value) ? <>
          <dd className="metadata-value">
            {field === 'orbital_eccentricity' ? formatNumber(value) : value.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            {unit === '°' ? unit : unit && <span>{unit}</span>}
          </dd>
          <dd className="metadata-indicator"><Indicator field={field} value={value} unit={unit} gauges={gauges} /></dd>
        </> : <dd className="metadata-missing">Data unavailable.</dd>}
      </div>
    })}</dl>
  </ChartPanel>
}
