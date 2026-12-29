import { useEffect, useState } from 'react'
import { findPlanetById, findPlanetByTag, type Planet } from '../../services/planets'
import { planetGauges, type PlanetGauges } from './planetGauges'
import type { SurveyPlanet } from './types'

type Result = { selection: string; event?: object | null } & (
  | { status: 'loading' | 'error' }
  | { status: 'ready'; planet: SurveyPlanet; gauges: PlanetGauges }
)

export default function usePlanetData(tagId: string | null, planetId: string | null, selectionEvent: object | null) {
  const selection = tagId !== null ? `tag:${tagId}` : planetId !== null ? `planet:${planetId}` : ''
  const [result, setResult] = useState<Result>({ selection: '', status: 'loading' })

  useEffect(() => {
    if (!selection) return
    const controller = new AbortController()
    let active = true
    // The existing API returns the stored catalogue. Resolve the selected tag
    // locally, without creating another endpoint or socket connection.
    fetch('/api/planets', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Planet request failed')
        const data: unknown = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid catalogue')
        const catalogue = data.filter((value): value is Planet => value !== null &&
          typeof value === 'object' && typeof value.planet_name === 'string')
        const planet = tagId !== null ? findPlanetByTag(catalogue, tagId) : findPlanetById(catalogue, planetId!)
        if (!planet) throw new Error('Planet not found')
        if (active) setResult({ selection, event: selectionEvent, status: 'ready', planet, gauges: planetGauges(catalogue) })
      })
      .catch(() => { if (active) setResult({ selection, event: selectionEvent, status: 'error' }) })
    return () => { active = false; controller.abort() }
  }, [selection, tagId, planetId, selectionEvent])

  if (!selection) return { status: 'idle' as const }
  if (result.selection !== selection || result.event !== selectionEvent) return { status: 'loading' as const }
  return result
}
