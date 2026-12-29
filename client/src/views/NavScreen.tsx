import { useLocation } from 'react-router-dom'
import NavAxes from '../components/NavAxes'
import ScreenHeader from '../components/ScreenHeader'
import ChartPanel from '../components/planet-data/ChartPanel'
import PlanetHeader from '../components/planet-data/PlanetHeader'
import PlanetNavigation from '../components/planet-data/PlanetNavigation'
import usePlanetData from '../components/planet-data/usePlanetData'
import { useServerEvents } from '../services/eventContext'
import './PlanetData.css'
import './NavScreen.css'

export default function NavScreen() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const { planetLeaving, shipStatus } = useServerEvents()
  const result = usePlanetData(params.get('tag_id'), params.get('planet_id'), location)
  const planet = result.status === 'ready' ? result.planet : undefined

  return (
    <main className={`nav-screen${planetLeaving ? ' planet-screen-leaving' : ''}`}>
      {planet ? <PlanetHeader planet={planet} /> : <ScreenHeader title="Navigation" />}
      <div className="nav-layout">
        {planet ? <PlanetNavigation planet={planet} /> :
          <ChartPanel title="Navigation Data" className="survey-navigation">
            <p className="nav-message" role={result.status === 'error' ? 'alert' : 'status'}>
              {result.status === 'idle' ? 'Awaiting planet selection' :
                result.status === 'error' ? 'Planetary data unavailable.' : 'Retrieving planetary data…'}
            </p>
          </ChartPanel>}
        <section className="nav-instruments" aria-label="Ship controls">
          <h2>Ship Controls</h2>
          <NavAxes shipStatus={shipStatus} />
        </section>
      </div>
      <footer className="nav-warning">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 1 22h22Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
          <path d="M12 9v5m0 4v.1" stroke="#241906" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        Autopilot unavailable
      </footer>
    </main>
  )
}
