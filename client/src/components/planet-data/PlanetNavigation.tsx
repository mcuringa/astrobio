import ChartPanel from './ChartPanel'
import { isNumber, type SurveyPlanet } from './types'

function offset(value: number | null | undefined): string {
  return isNumber(value) ? `${value > 0 ? '+' : ''}${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : 'Data unavailable.'
}

export default function PlanetNavigation({ planet }: { planet: SurveyPlanet }) {
  return <ChartPanel title="Navigation Data" className="survey-navigation">
    <dl>
      <div><dt>Z-offset</dt><dd>{offset(planet.z_offset)}</dd></div>
      <div><dt>Y-offset</dt><dd>{offset(planet.y_offset)}</dd></div>
      <div><dt>X-distance</dt><dd>{planet.distance || 'Data unavailable.'}</dd></div>
      <div><dt>Time to destination</dt><dd>{planet.transit || 'Data unavailable.'}</dd></div>
    </dl>
  </ChartPanel>
}
