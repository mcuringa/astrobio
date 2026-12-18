import { useSearchParams } from 'react-router-dom'
import { useServerEvents } from '../services/eventContext'
import PlanetHeader from '../components/planet-data/PlanetHeader'
import PlanetMetadata from '../components/planet-data/PlanetMetadata'
import PlanetNavigation from '../components/planet-data/PlanetNavigation'
import TemperatureChart from '../components/planet-data/TemperatureChart'
import AtmosphereChart from '../components/planet-data/AtmosphereChart'
import SeismicMonthlyChart from '../components/planet-data/SeismicMonthlyChart'
import SeismicHistoricalChart from '../components/planet-data/SeismicHistoricalChart'
import SurfaceCoverage from '../components/planet-data/SurfaceCoverage'
import usePlanetData from '../components/planet-data/usePlanetData'
import './PlanetData.css'

export default function PlanetData() {
  const { currentPlanet, planetLeaving } = useServerEvents()
  const [params] = useSearchParams()
  const selectionEvent = currentPlanet?.show === 'data' ? currentPlanet : null
  const tagId = selectionEvent?.tag_id ?? params.get('tag_id')
  const planetId = tagId === null ? params.get('planet_id') : null
  const result = usePlanetData(tagId, planetId, selectionEvent)
  const planet = result.status === 'ready' ? result.planet : undefined

  return <main className={`planet-data${planetLeaving ? ' planet-screen-leaving' : ''}`}>
    <PlanetHeader planet={planet} />
    {planet ? <>
      <PlanetNavigation planet={planet} />
      <div className="planet-data-grid" key={tagId ?? planetId}>
      <PlanetMetadata planet={planet} />
      <TemperatureChart planet={planet} />
      <AtmosphereChart planet={planet} />
      <SurfaceCoverage planet={planet} />
      <SeismicMonthlyChart planet={planet} />
      <SeismicHistoricalChart planet={planet} />
    </div>
    </> : <p className="planet-data-state" role={result.status === 'error' ? 'alert' : 'status'}>
      {result.status === 'idle' ? 'Awaiting planetary data cartridge.' :
        result.status === 'loading' ? 'Retrieving planetary data.' : 'Planetary data unavailable.'}
    </p>}
  </main>
}
