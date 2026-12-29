import { useServerEvents } from '../services/eventContext'
import { useSearchParams } from 'react-router-dom'
import PlanetHeader from '../components/planet-data/PlanetHeader'
import PlanetMetadata from '../components/planet-data/PlanetMetadata'
import PlanetNavigation from '../components/planet-data/PlanetNavigation'
import TemperatureChart from '../components/planet-data/TemperatureChart'
import AtmosphereChart from '../components/planet-data/AtmosphereChart'
import SeismicMonthlyChart from '../components/planet-data/SeismicMonthlyChart'
import SeismicHistoricalChart from '../components/planet-data/SeismicHistoricalChart'
import SurfaceCoverage from '../components/planet-data/SurfaceCoverage'
import usePlanetAssignment from '../components/planet-data/usePlanetAssignment'
import usePlanetData from '../components/planet-data/usePlanetData'
import { planetGauges, type PlanetGauges } from '../components/planet-data/planetGauges'
import type { SurveyPlanet } from '../components/planet-data/types'
import './PlanetData.css'

export default function PlanetData() {
  const [params] = useSearchParams()
  const tagId = params.get('tag_id')
  const planetId = tagId === null ? params.get('planet_id') : null
  return tagId !== null || planetId !== null
    ? <ScannedPlanetData tagId={tagId} planetId={planetId} />
    : <PlanetAssignmentView />
}

function PlanetSurvey({ planet, gauges }: { planet: SurveyPlanet; gauges: PlanetGauges }) {
  return <>
    <PlanetNavigation planet={planet} />
    <div className="planet-data-grid" key={planet.planet_id}>
      <PlanetMetadata planet={planet} gauges={gauges} />
      <TemperatureChart planet={planet} />
      <AtmosphereChart planet={planet} />
      <SurfaceCoverage planet={planet} />
      <SeismicMonthlyChart planet={planet} />
      <SeismicHistoricalChart planet={planet} />
    </div>
  </>
}

function ScannedPlanetData({ tagId, planetId }: { tagId: string | null; planetId: string | null }) {
  const { currentPlanet, planetLeaving } = useServerEvents()
  const result = usePlanetData(tagId, planetId, currentPlanet)
  const survey = result.status === 'ready' ? result : undefined
  return <main className={`planet-data${planetLeaving ? ' planet-screen-leaving' : ''}`}>
    <PlanetHeader planet={survey?.planet} />
    {survey ? <PlanetSurvey planet={survey.planet} gauges={survey.gauges} /> : <p className="planet-data-state" role={result.status === 'error' ? 'alert' : 'status'}>
      {result.status === 'error'
        ? tagId !== null ? `No planetary data found for NFC tag ${tagId}.` : 'Planetary data unavailable.'
        : 'Retrieving planetary data.'}
    </p>}
  </main>
}

function PlanetAssignmentView() {
  const { planetLeaving } = useServerEvents()
  const { assignment, error } = usePlanetAssignment()
  const planet = assignment?.current

  return <main className={`planet-data${planet && !assignment.tagged ? ' planet-data-untagged' : ''}${planetLeaving ? ' planet-screen-leaving' : ''}`}>
    <PlanetHeader planet={planet} />
    {assignment && <section className="planet-tag-controls" aria-label="Planet tag assignment">
        <div className="planet-tag-actions">
          <div role="group" aria-label="Show planets">
            <button aria-pressed={!assignment.untaggedOnly} disabled={assignment.saving} onClick={() => assignment.setFilter(false)}>All</button>
            <button aria-pressed={assignment.untaggedOnly} disabled={assignment.saving} onClick={() => assignment.setFilter(true)}>Untagged</button>
          </div>
          <button disabled={assignment.saving || !planet} onClick={() => assignment.move(-1)}>Previous</button>
          <span>{planet ? <>Planet {assignment.index + 1} of {assignment.visiblePlanets.length} · ID {planet.planet_id}</> : '0 planets'}</span>
          <button disabled={assignment.saving || !planet} onClick={() => assignment.move(1)}>Next</button>
          {planet && <>
          <strong>{assignment.tagged ? <>NFC tag: <code>{planet.tag_id}</code></> : 'No NFC tag — scan to assign'}</strong>
          <button disabled={!assignment.pending || assignment.saving} onClick={() => { void assignment.assign() }}>
            {assignment.saving ? 'Saving…' : assignment.error && assignment.pending ? 'Retry save' : 'Assign new ID'}
          </button>
          </>}
        </div>
        <p role="status">{assignment.pending ? `Scanned tag: ${assignment.pending}` : assignment.message}</p>
        {assignment.error && <p role="alert">{assignment.error}</p>}
      </section>}
    {planet && assignment ? <PlanetSurvey planet={planet} gauges={planetGauges(assignment.planets)} /> : <p className="planet-data-state" role={error ? 'alert' : 'status'}>
      {error || (assignment ? assignment.untaggedOnly ? 'All planets have NFC tags.' : 'No planets found.' : 'Retrieving planetary data.')}
    </p>}
  </main>
}
