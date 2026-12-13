import ChartPanel, { MeasurementState } from './ChartPanel'
import { isGasGiant, type SurveyPlanet } from './types'

export default function SurfaceCoverage({ planet }: { planet: SurveyPlanet }) {
  return <ChartPanel title="Surface Coverage" className="survey-coverage">
    <MeasurementState>{isGasGiant(planet) ? 'Not applicable.' : 'Surface coverage visualization pending.'}</MeasurementState>
  </ChartPanel>
}
