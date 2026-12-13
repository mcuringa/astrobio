import ScreenHeader from '../ScreenHeader'
import type { SurveyPlanet } from './types'

export default function PlanetHeader({ planet }: { planet?: SurveyPlanet }) {
  return <ScreenHeader title={planet?.planet_name || 'Planetary survey'} subtitle={planet?.classification || 'Astrobio / Planet data'} />
}
