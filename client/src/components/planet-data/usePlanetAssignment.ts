import { useEffect, useState } from 'react'
import { useServerEvents } from '../../services/eventContext'
import { PlanetDataAssignment } from '../../services/planetDataAssignment'
import type { SurveyPlanet } from './types'

export default function usePlanetAssignment() {
  const { subscribe } = useServerEvents()
  const [, render] = useState(0)
  const [assignment, setAssignment] = useState<PlanetDataAssignment<SurveyPlanet> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    fetch('/api/planets', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load planets.')
        const planets: SurveyPlanet[] = await response.json()
        if (!Array.isArray(planets)) throw new Error('Invalid planet catalogue.')
        if (!active) return
        setAssignment(new PlanetDataAssignment(planets, async (planet, uid) => {
          const saved = await fetch(`/api/planets/${planet.planet_id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tag_id: uid }),
          })
          if (!saved.ok) {
            const body = await saved.json().catch(() => null)
            throw new Error(body?.error || 'Unable to save tag. Check the server and retry.')
          }
        }, () => { if (active) render(value => value + 1) }))
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load planets.') })
    return () => { active = false; controller.abort() }
  }, [])

  useEffect(() => subscribe(payload => { void assignment?.receive(payload) }), [assignment, subscribe])
  return { assignment, error }
}
