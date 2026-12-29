import ChartPanel, { MeasurementState } from './ChartPanel'
import { formatNumber, isGasGiant, isNumber, type SurveyPlanet } from './types'
import { surfaceMaterials, surfaceSquareCounts } from './surfaceCoverage'

export default function SurfaceCoverage({ planet }: { planet: SurveyPlanet }) {
  const noSurface = isGasGiant(planet)
  const counts = noSurface ? null : surfaceSquareCounts(planet)
  return <ChartPanel title="Surface Coverage" className="survey-coverage" subtitle="100 squares · 1 square = 1%">
    <div className="surface-coverage-layout">
      {counts ? <div className="surface-waffle" role="img" aria-label={surfaceMaterials.map(({ name }, index) => `${name}: ${counts[index]} squares`).join(', ')}>
        {surfaceMaterials.flatMap(({ name, color }, index) =>
          Array.from({ length: counts[index] }, (_, square) =>
            <span key={`${name}-${square}`} className="surface-square" style={{ backgroundColor: color }} aria-hidden="true" />))}
      </div> : <MeasurementState>{noSurface ? 'Not applicable.' : 'Data unavailable.'}</MeasurementState>}
      <ul className="surface-legend" aria-label="Surface coverage key">
        {surfaceMaterials.map(({ field, name, color }, index) => <li key={field}>
          <div className="surface-legend-name"><span className="surface-legend-swatch" style={{ backgroundColor: color }} aria-hidden="true" />{name}</div>
          <div className="surface-legend-value">{!noSurface && isNumber(planet[field]) ? `${formatNumber(planet[field]!)}%` : 'N/A'} ({counts?.[index] ?? 0} {counts?.[index] === 1 ? 'square' : 'squares'})</div>
        </li>)}
      </ul>
    </div>
  </ChartPanel>
}
