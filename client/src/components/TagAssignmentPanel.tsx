import { useEffect, useState } from 'react'
import { useServerEvents } from '../services/eventContext'
import { TagAssignment, type TagPlanet } from '../services/tagAssignment'

export default function TagAssignmentPanel({ planets, onSaved }: {
  planets: TagPlanet[]
  onSaved: (id: number, uid: string) => void
}) {
  const { subscribe } = useServerEvents()
  const [, render] = useState(0)
  const [includeAssigned, setIncludeAssigned] = useState(false)
  const [assignment] = useState(() => new TagAssignment(planets, async (planet, uid) => {
    const response = await fetch(`/api/planets/${planet.planet_id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag_id: uid }),
    })
    if (!response.ok) throw new Error('Unable to save tag. Check the server and retry.')
    onSaved(planet.planet_id, uid)
  }, () => render(value => value + 1)))

  useEffect(() => subscribe(payload => { void assignment.receive(payload) }), [assignment, subscribe])

  return <section className="tag-assignment" aria-labelledby="tag-assignment-title">
    <h2 id="tag-assignment-title">Assign NFC tags</h2>
    {!assignment.active ? <>
      <p>Read the planet name, find its card, then scan it. Each saved tag opens the next planet.</p>
      <label><input type="checkbox" checked={includeAssigned} onChange={event => setIncludeAssigned(event.target.checked)} /> Include planets that already have tags</label>
      <button onClick={() => assignment.start(includeAssigned)}>Start assigning</button>
    </> : <>
      {assignment.current ? <>
        <p>Planet {assignment.index + 1} of {assignment.queue.length} · ID {assignment.current.planet_id}</p>
        <h3>{assignment.current.planet_name}</h3>
        <p>Current tag: <code>{assignment.planets.find(planet => planet.planet_id === assignment.current.planet_id)?.tag_id || 'Unassigned'}</code></p>
        <p>{assignment.saving ? 'Saving…' : assignment.pending ? 'Save failed. Retry or skip this planet.' : 'Scan this planet’s card. Waiting for a different tag ID.'}</p>
      </> : <h3>{assignment.queue.length ? 'Tag assignment complete' : 'No unassigned planets'}</h3>}
      <div className="tag-assignment-actions">
        <button disabled={assignment.saving || assignment.index === 0} onClick={() => assignment.move(-1)}>Previous</button>
        {assignment.current && <button disabled={assignment.saving} onClick={() => assignment.move(1)}>Skip</button>}
        {assignment.pending && <button disabled={assignment.saving} onClick={() => { void assignment.retry() }}>Retry save</button>}
        <button disabled={assignment.saving} onClick={() => assignment.stop()}>Stop assigning</button>
      </div>
    </>}
    <p role="status">{assignment.message}</p>
    {assignment.error && <p role="alert">{assignment.error}</p>}
  </section>
}
