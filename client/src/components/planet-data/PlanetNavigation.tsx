import ChartPanel from './ChartPanel'
import { formatNumber, isNumber, type SurveyPlanet } from './types'

function offset(value: number | null | undefined): string {
  return isNumber(value) ? `${value > 0 ? '+' : ''}${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : 'Data unavailable.'
}

export default function PlanetNavigation({ planet }: { planet: SurveyPlanet }) {
  return <ChartPanel title="Navigation Data" className="survey-navigation">
    <dl>
      <div className="nav-x"><dt>X-distance</dt><dd>{isNumber(planet.distance_ly) ? `${formatNumber(planet.distance_ly)} LY` : 'Data unavailable.'}</dd></div>
      <div className="nav-y"><dt>Y-offset</dt><dd>{offset(planet.y_offset)}</dd></div>
      <div className="nav-z"><dt>Z-offset</dt><dd>{offset(planet.z_offset)}</dd></div>
      <div><dt>Transit time</dt><dd>{isNumber(planet.transit_sec) ? `${formatNumber(planet.transit_sec)} s` : 'Data unavailable.'}</dd></div>
    </dl>
  </ChartPanel>
}
