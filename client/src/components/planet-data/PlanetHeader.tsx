import ScreenHeader from '../ScreenHeader'
import type { SurveyPlanet } from './types'

const images = import.meta.glob<string>('../../assets/img/planets/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})

export default function PlanetHeader({ planet }: { planet?: SurveyPlanet }) {
  const src = planet?.PlanetImage ? images[`../../assets/img/planets/${planet.PlanetImage}`] : undefined
  const image = src && planet ? {
    src,
    alt: planet.planet_name,
  } : undefined

  return <ScreenHeader title={planet?.planet_name || 'Planetary survey'} subtitle={planet?.classification || 'Astrobio / Planet data'} image={image} />
}
