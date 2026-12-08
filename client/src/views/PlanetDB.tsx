import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './PlanetDB.css'

interface Planet {
  planet_id: number
  planet_name: string
  classification: string
  [key: string]: unknown
}

const excludedFields = new Set(['temperature', 'seismic_monthly', 'seismic_events'])
const fieldLabel = (key: string) => key.replaceAll('_', ' ')

export default function PlanetDB() {
  const [planets, setPlanets] = useState<Planet[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/planets', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load planets.')
        const data: Planet[] = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid planet data received.')
        if (controller.signal.aborted) return
        setPlanets(data)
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

  return (
    <main className="planet-db">
      <header className="planet-db-header">
        <div><p className="planet-db-eyebrow">Planetary catalogue</p><h1>PlanetDB</h1></div>
        <Link to="/">← All screens</Link>
      </header>
      {loading ? <p role="status">Loading planets…</p> : error ? (
        <div role="alert">
          <p>{error}</p>
          <button onClick={() => { setError(''); setLoading(true); setAttempt(value => value + 1) }}>Retry</button>
        </div>
      ) : planets.length === 0 ? <p>No planets found.</p> : (
        <div className="planet-db-layout">
          <aside className="planet-db-sidebar" aria-label="Planet catalogue">
            <h2>Planets <span>({planets.length})</span></h2>
            <ul>
              {planets.map(planet => (
                <li key={planet.planet_id}>
                  <button aria-pressed={selectedId === planet.planet_id} onClick={() => setSelectedId(planet.planet_id)}>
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
              <dl>
                {Object.entries(selected)
                  .filter(([key, value]) => !excludedFields.has(key) && !Array.isArray(value))
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt>{fieldLabel(key)}</dt>
                      <dd>{value === null || value === undefined ? '—' : String(value)}</dd>
                    </div>
                  ))}
              </dl>
            </>}
          </section>
        </div>
      )}
    </main>
  )
}
