import { useEffect, useRef, useState } from 'react'
import ScreenHeader from '../components/ScreenHeader'
import { useServerEvents } from '../services/eventContext'
import { engineAction, startEngineAudio } from '../services/engine'
import './Engine.css'

const audioFiles = import.meta.glob<string>('../assets/audio/*.{mp3,wav}', {
  eager: true, query: '?url', import: 'default',
})
const rumbleUrl = audioFiles['../assets/audio/rumble.mp3'] ?? audioFiles['../assets/audio/rumble.wav']
const thrusterUrl = audioFiles['../assets/audio/thruster.mp3'] ?? audioFiles['../assets/audio/launch.mp3'] ?? audioFiles['../assets/audio/launch.wav']

export default function Engine() {
  const { subscribe } = useServerEvents()
  const [action, setAction] = useState('Rumbling')
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState(() => !rumbleUrl || !thrusterUrl ? 'Missing rumble or launch audio.' : '')
  const enableAudio = useRef<() => void>(() => {})

  useEffect(() => {
    let active = true
    const request = new AbortController()
    const rumble = rumbleUrl ? new Audio(rumbleUrl) : undefined
    const thruster = thrusterUrl ? new Audio(thrusterUrl) : undefined
    for (const audio of [rumble, thruster]) {
      if (!audio) continue
      audio.preload = 'auto'
      audio.addEventListener('error', () => {
        if (active) setError('Unable to load engine audio.')
      })
    }
    const playback = startEngineAudio(rumble, thruster, {
      onLaunching: () => setAction('Launching'),
      onLanded: () => {
        setAction('Landed')
        void fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ engine: 'landed' }),
          signal: request.signal,
        }).then(response => {
          if (!response.ok) throw new Error('Landed event failed')
        }).catch(() => {
          if (active) setError('Unable to send landed status to the server.')
        })
      },
      onBlocked: setBlocked,
      onError: setError,
    })
    enableAudio.current = playback.enableAudio
    const unsubscribe = subscribe(payload => {
      if (engineAction(payload) === 'launch') playback.launch()
    })
    return () => {
      active = false
      unsubscribe()
      playback.stop()
      request.abort()
      enableAudio.current = () => {}
      for (const audio of [rumble, thruster]) {
        if (!audio) continue
        audio.removeAttribute('src')
        audio.load()
      }
    }
  }, [subscribe])

  return <main className="engine-screen">
    <ScreenHeader title="Engine" subtitle="Propulsion control" />
    <div className="engine-readout">
      <p className="engine-state" role="status">{action}</p>
      {blocked && <button onClick={() => enableAudio.current()}>Enable audio</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  </main>
}
