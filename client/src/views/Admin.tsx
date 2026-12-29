import { useEffect, useState, type SubmitEvent } from 'react'
import './Admin.css'
import MissionClock from './MissionClock'
import { useServerEvents } from '../services/eventContext'
import ScreenHeader from '../components/ScreenHeader'
import { orderedSystemRows } from '../services/shipSystems'

export default function Admin() {
  const { events, currentPlanet, shipStatus, air, systems } = useServerEvents()
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState('')
  const [launching, setLaunching] = useState(false)
  const [launchStatus, setLaunchStatus] = useState('')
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
      const response = await fetch('/api/tts', {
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

  async function handleLaunch() {
    if (launching) return
    setLaunching(true)
    setLaunchStatus('')
    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: 'launch' }),
      })
      if (!response.ok) throw new Error('Launch request failed')
      setLaunchStatus('Launch command sent.')
    } catch {
      setLaunchStatus('Unable to send launch command. Check the server and try again.')
    } finally {
      setLaunching(false)
    }
  }

  return (
    <main className="admin">
      <ScreenHeader title="Mission Control" subtitle="Ground operations">
        <div className="admin-clock"><span>Local time / Server console</span><time dateTime={clock.toISOString()}>{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</time></div>
      </ScreenHeader>
      <div className="admin-status-bar">
        <span><i className={currentPlanet ? 'admin-indicator active' : 'admin-indicator'} aria-hidden="true" />{currentPlanet ? 'Planet acquired' : 'Awaiting planet'}</span>
        <span>Console / GM Admin</span>
        <span>Event buffer / {String(events.length).padStart(3, '0')} of 200</span>
      </div>
      <div className="admin-panels">
        <MissionClock />
        <section aria-labelledby="engine-control-heading">
          <p className="admin-eyebrow">08 / Propulsion control</p>
          <h2 id="engine-control-heading">Engine</h2>
          <p>Send the launch command to the open Engine view.</p>
          <button type="button" disabled={launching} onClick={handleLaunch}>
            {launching ? 'Sending…' : 'Launch'}
          </button>
          <p role="status">{launchStatus}</p>
        </section>
        <section aria-labelledby="ship-status-heading">
          <p className="admin-eyebrow">05 / Navigation telemetry</p>
          <h2 id="ship-status-heading">Navigation Telemetry</h2>
          <dl className="admin-planet" aria-live="polite" aria-atomic="true">
            <dt>Pitch</dt><dd>{shipStatus.pitch}°</dd>
            <dt>Yaw</dt><dd>{shipStatus.yaw}°</dd>
            <dt>Roll</dt><dd>{shipStatus.roll}°</dd>
            <dt>Velocity</dt><dd>{shipStatus.velocity}</dd>
            <dt>Distance</dt><dd>{shipStatus.distance}%</dd>
          </dl>
        </section>
        <section aria-labelledby="gas-levels-heading">
          <p className="admin-eyebrow">06 / Life support telemetry</p>
          <h2 id="gas-levels-heading">Gas Levels</h2>
          <dl className="admin-gas-levels" aria-live="polite" aria-atomic="true">
            <div><dt>Oxygen</dt><dd>{air ? `${air.oxygen}%` : '—'}</dd></div>
            <div><dt>Nitrogen</dt><dd>{air ? `${air.nitrogen}%` : '—'}</dd></div>
            <div><dt>Argon</dt><dd>{air ? `${air.argon}%` : '—'}</dd></div>
          </dl>
          {!air && <p>Waiting for gas readings…</p>}
        </section>
        <section aria-labelledby="systems-heading">
          <p className="admin-eyebrow">07 / Operational overview</p>
          <h2 id="systems-heading">Ship Status</h2>
          <table className="admin-systems" aria-live="polite">
            <thead><tr><th scope="col">System</th><th scope="col">Status</th></tr></thead>
            <tbody>{orderedSystemRows(systems).map(([id, label]) => {
              const systemStatus = systems?.[id]
              return <tr key={id}>
                <th scope="row">{label}</th>
                <td><span className={`admin-system-label${systemStatus ? ` admin-system-${systemStatus.toLowerCase()}` : ''}`}>{systemStatus ?? '—'}</span></td>
              </tr>
            })}</tbody>
          </table>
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
              <dt>{currentPlanet.planet_id !== undefined ? 'planet_id' : 'tag_id'}</dt>
              <dd>{currentPlanet.planet_id ?? currentPlanet.tag_id}</dd>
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
