import { useEffect, useState } from 'react'
import { useServerEvents } from '../services/eventContext'

interface ClockState {
  start_time: number | null
  duration_seconds: number
  time_remaining: number
  running: boolean
  server_time: number
}

export default function MissionClock() {
  const { events } = useServerEvents()
  const [sample, setSample] = useState<{ state: ClockState; received: number } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [input, setInput] = useState('30:00')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/clock').then(async (response) => {
      if (!response.ok) throw new Error()
      const state: ClockState = await response.json()
      if (active) setSample((previous) => previous && previous.state.server_time > state.server_time ? previous : { state, received: Date.now() })
    }).catch(() => { if (active) setStatus('Unable to load mission clock.') })
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => { active = false; clearInterval(timer) }
  }, [])

  const latestEvent = events.find(({ payload }) => typeof payload === 'object' && payload !== null &&
    'type' in payload && payload.type === 'time-remaining')
  const eventState = latestEvent?.payload as ClockState | undefined
  const current = eventState && (!sample || eventState.server_time > sample.state.server_time)
    ? { state: eventState, received: new Date(latestEvent!.time).getTime() } : sample

  async function update(action: string, body?: object, method = 'POST') {
    setBusy(true)
    setStatus('')
    try {
      const response = await fetch(`/api/clock${action}`, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
      })
      if (!response.ok) throw new Error()
      setSample({ state: await response.json(), received: Date.now() })
      setStatus('Mission clock updated.')
    } catch {
      setStatus('Unable to update mission clock. Please try again.')
    } finally { setBusy(false) }
  }

  const remaining = current ? Math.max(0, Math.ceil(current.state.time_remaining -
    (current.state.running ? Math.max(0, now - current.received) / 1000 : 0))) : 0
  const valid = /^\d{2,}:[0-5]\d$/.test(input)
  const [minutes, seconds] = input.split(':').map(Number)

  return <section className="mission-clock" aria-labelledby="mission-clock-heading">
    <p className="admin-eyebrow">04 / Mission timing</p>
    <h2 id="mission-clock-heading">Game Clock</h2>
    <div className="mission-clock-row">
    <div className="mission-clock-readout">
    <output className="mission-countdown" aria-label="Time remaining">{current ? `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}` : '—:—'}</output>
    <p>{current ? current.state.running ? 'Running' : remaining === 0 ? 'Time expired' : current.state.start_time === null ? 'Ready' : 'Paused' : 'Loading…'}</p>
    </div>
    <div className="mission-clock-actions">
      <button disabled={busy || !current} onClick={() => update('/start')}>Start / Reset</button>
      <button disabled={busy || !current?.state.running} onClick={() => update('/pause')}>Pause</button>
      <button disabled={busy || !current || current.state.running || current.state.start_time === null || remaining === 0} onClick={() => update('/start', { reset: false })}>Resume</button>
    </div>
    </div>
    <form className="mission-clock-set" onSubmit={(event) => { event.preventDefault(); if (valid && Number.isSafeInteger(minutes * 60 + seconds)) void update('', { time_remaining: minutes * 60 + seconds }, 'PUT') }}>
      <label htmlFor="mission-remaining">Time remaining (mm:ss)</label>
      <input id="mission-remaining" value={input} onChange={(event) => setInput(event.target.value)} placeholder="30:00" pattern="[0-9]{2,}:[0-5][0-9]" required />
      <button disabled={busy || !current || !valid || !Number.isSafeInteger(minutes * 60 + seconds)}>Set</button>
    </form>
    <p role="status">{status}</p>
  </section>
}
