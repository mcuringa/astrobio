import { useEffect, useState, type SubmitEvent } from 'react'
import './Admin.css'
import MissionClock from './MissionClock'
import { useServerEvents } from '../services/eventContext'

export default function Admin() {
  const { events, currentPlanet, shipStatus } = useServerEvents()
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState('')
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim() || submitting) return

    setSubmitting(true)
    setStatus('')

    try {
      const response = await fetch('http://localhost:3000/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim() }),
      })
      if (!response.ok) throw new Error('Request failed')
      setStatus('Text sent successfully.')
    } catch {
      setStatus('Unable to send text. Check that the server is running and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="admin">
      <header className="admin-header">
        <div className="admin-brand"><span className="admin-insignia" aria-hidden="true">A</span><div>
          <p className="admin-eyebrow">Astrobio / Ground Operations</p>
          <h1>Mission Control</h1>
        </div></div>
        <div className="admin-clock"><span>UTC / Server console</span><time dateTime={clock.toISOString()}>{clock.toISOString().slice(11, 19)}</time></div>
      </header>
      <div className="admin-status-bar">
        <span><i className={currentPlanet ? 'admin-indicator active' : 'admin-indicator'} aria-hidden="true" />{currentPlanet ? 'Planet acquired' : 'Awaiting planet'}</span>
        <span>Console / GM Admin</span>
        <span>Event buffer / {String(events.length).padStart(3, '0')} of 200</span>
      </div>
      <div className="admin-panels">
        <MissionClock />
        <section aria-labelledby="ship-status-heading">
          <p className="admin-eyebrow">05 / Navigation telemetry</p>
          <h2 id="ship-status-heading">Current Ship Status</h2>
          <dl className="admin-planet" aria-live="polite" aria-atomic="true">
            <dt>Pitch</dt><dd>{shipStatus.pitch}°</dd>
            <dt>Yaw</dt><dd>{shipStatus.yaw}°</dd>
            <dt>Roll</dt><dd>{shipStatus.roll}°</dd>
            <dt>Velocity</dt><dd>{shipStatus.velocity}</dd>
          </dl>
        </section>
        <section className="admin-telemetry" aria-labelledby="event-log-heading">
          <p className="admin-eyebrow">01 / Incoming telemetry</p>
          <h2 id="event-log-heading">Event Log</h2>
          <p>Latest 200 events received in this browser session, newest first.</p>
          {events.length === 0 ? <p>Waiting for events…</p> : (
            <ol className="admin-event-log">
              {events.map((event) => (
                <li key={event.id}>
                  <time dateTime={event.time}>{new Date(event.time).toLocaleTimeString()}</time>
                  <pre>{JSON.stringify(event.payload, null, 2)}</pre>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section aria-labelledby="current-planet-heading">
          <p className="admin-eyebrow">02 / Target acquisition</p>
          <h2 id="current-planet-heading">Current Planet</h2>
          {currentPlanet ? (
            <dl className="admin-planet">
              <dt>planet_id</dt><dd>{currentPlanet.planet_id}</dd>
              <dt>Screen</dt><dd>{currentPlanet.show}</dd>
            </dl>
          ) : <p>Waiting for a new_planet event…</p>}
        </section>
      <section aria-labelledby="speak-heading">
      <p className="admin-eyebrow">03 / Voice uplink</p>
      <h2 id="speak-heading">Speak Text</h2>
      <form onSubmit={handleSubmit}>
        <label htmlFor="speak-text">Speak Text</label>
        <textarea
          id="speak-text"
          name="text"
          rows={8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.ctrlKey && event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (!event.repeat) event.currentTarget.form?.requestSubmit()
            }
          }}
          aria-keyshortcuts="Control+Enter"
          required
        />
        <button type="submit" disabled={submitting || !text.trim()}>
          {submitting ? 'Sending…' : 'Speak'}
        </button>
        <p role="status">{status}</p>
      </form>
      </section>
      </div>
      <footer className="admin-footer"><span>Astrobio / Operations console</span><span>Session telemetry · newest events first</span></footer>
    </main>
  )
}
