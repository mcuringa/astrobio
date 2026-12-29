import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './PlanetDB.css'
import ScreenHeader from '../components/ScreenHeader'
import TagAssignmentPanel from '../components/TagAssignmentPanel'

interface Planet {
  planet_id: number
  planet_name: string
  tag_id: string | number
  classification: string
  [key: string]: unknown
}

const fieldLabel = (key: string) => key.replaceAll('_', ' ')

function PlanetField({ value }: { value: unknown }) {
  const [open, setOpen] = useState(false)
  if (value == null) return '—'
  if (!Array.isArray(value)) return String(value)
  if (value.length === 0) return '0 records'

  // A planet can have thousands of seismic events. Format them only on demand.
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{value.length.toLocaleString('en-US')} {value.length === 1 ? 'record' : 'records'}</summary>
    {open && <pre>{value.map(record => JSON.stringify(record)).join('\n')}</pre>}
  </details>
}

export default function PlanetDB() {
  const [planets, setPlanets] = useState<Planet[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [sending, setSending] = useState(false)
  const [selectionStatus, setSelectionStatus] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/planets', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load planets.')
        const data: Planet[] = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid planet data received.')
        if (controller.signal.aborted) return
        setPlanets([...data].sort((a, b) => a.planet_id - b.planet_id))
        setSelectedId(data[0]?.planet_id ?? null)
        setLoading(false)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : 'Unable to load planets.')
        setLoading(false)
      })
    return () => controller.abort()
  }, [attempt])

  const selected = planets.find(planet => planet.planet_id === selectedId)

  async function selectPlanet(planet: Planet) {
    if (sending) return
    setSelectedId(planet.planet_id)
    setSending(true)
    setSelectionStatus('Sending planet to Data view…')
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_planet: { planet_id: planet.planet_id, show: 'data' } }),
      })
      if (!response.ok) throw new Error('Planet selection failed')
      setSelectionStatus(`${planet.planet_name} sent to Data view.`)
    } catch {
      setSelectionStatus('Unable to send planet to Data view. Click the planet to try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="planet-db">
      <ScreenHeader title="PlanetDB" subtitle="Planetary catalogue">
        <Link to="/">← All screens</Link>
      </ScreenHeader>
      {loading ? <p role="status">Loading planets…</p> : error ? (
        <div role="alert">
          <p>{error}</p>
          <button onClick={() => { setError(''); setLoading(true); setAttempt(value => value + 1) }}>Retry</button>
        </div>
      ) : planets.length === 0 ? <p>No planets found.</p> : (
        <>
        <TagAssignmentPanel planets={planets} onSaved={(id, uid) => setPlanets(previous => previous.map(planet => planet.planet_id === id ? { ...planet, tag_id: uid } : planet))} />
        <p role="status">{selectionStatus}</p>
        <div className="planet-db-layout">
          <aside className="planet-db-sidebar" aria-label="Planet catalogue">
            <h2>Planets <span>({planets.length})</span></h2>
            <ul>
              {planets.map(planet => (
                <li key={planet.planet_id}>
                  <button aria-pressed={selectedId === planet.planet_id} disabled={sending} onClick={() => selectPlanet(planet)}>
                    <span className="planet-db-id">{String(planet.planet_id).padStart(2, '0')}</span>
                    <span>{planet.planet_name}<small>{planet.classification}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <section className="planet-db-details" aria-labelledby="planet-db-name">
            {selected && <>
              <p className="planet-db-eyebrow">{selected.classification} · Read only</p>
              <h2 id="planet-db-name">{selected.planet_name}</h2>
              <dl key={selected.planet_id}>
                {Object.entries(selected).map(([key, value]) => (
                  <div key={key}>
                    <dt>{fieldLabel(key)}</dt>
                    <dd><PlanetField value={value} /></dd>
                  </div>
                ))}
              </dl>
            </>}
          </section>
        </div>
        </>
      )}
    </main>
  )
}
