import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useServerEvents } from './eventContext'
import { SpeechQueue } from './speech'
import ScreenHeader from '../components/ScreenHeader'
import '../views/Speech.css'

const SpeechContext = createContext({ enabled: false, setEnabled: (_enabled: boolean) => {} })

export function SpeechControls() {
  const { enabled, setEnabled } = useContext(SpeechContext)
  return <label className="speech-console-setting">
    <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
    Main console — play speech on this device
  </label>
}

function SpeechOverlay({ playback }: { playback: SpeechQueue }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  const current = playback.current!
  return <dialog ref={dialog} className="speech-view" aria-labelledby="speech-title" onCancel={event => { event.preventDefault(); playback.next() }}>
    <header className="speech-heading"><p>Astrobio / Voice uplink</p><h1 id="speech-title">Incoming transmission</h1></header>
    <div className={`speech-animation${playback.status === 'playing' ? ' is-speaking' : ''}`} aria-hidden="true">
      {Array.from({ length: 25 }, (_, index) => <span key={index} style={{ animationDelay: `${index * -0.13}s`, height: `${24 + ((index * 37) % 77)}%` }} />)}
    </div>
    <p className="speech-transcript">{current.text}</p>
    <p role="status">{playback.status === 'playing' ? 'Speaking' : playback.status === 'blocked' ? 'Tap Enable audio to hear this transmission.' : playback.status === 'error' ? 'Unable to play this transmission. Retry or skip it.' : 'Loading audio…'}</p>
    <div className="speech-actions">
      {(playback.status === 'blocked' || playback.status === 'error') && <button onClick={playback.play}>{playback.status === 'blocked' ? 'Enable audio' : 'Retry audio'}</button>}
      <button onClick={playback.next}>Skip transmission</button>
    </div>
  </dialog>
}

export function SpeechProvider({ children }: { children: ReactNode }) {
  const { subscribe } = useServerEvents()
  const { pathname } = useLocation()
  const [enabled, setEnabledState] = useState(() => {
    try { return sessionStorage.getItem('main-console-speech') === 'true' } catch { return false }
  })
  const [playback, setPlayback] = useState<SpeechQueue | null>(null)
  const [, render] = useState(0)
  // Dedicated operator and engine displays never become speech consoles.
  const allowed = !/^\/(admin|planet-db|engine)(\/|$)/.test(pathname)

  function setEnabled(value: boolean) {
    setEnabledState(value)
    try { sessionStorage.setItem('main-console-speech', String(value)) } catch { /* Storage may be unavailable. */ }
  }

  useEffect(() => {
    if (!enabled || !allowed) return
    let active = true
    const audio = new Audio()
    audio.preload = 'auto'
    const player = new SpeechQueue(audio, () => {
      if (active) {
        setPlayback(player)
        render(value => value + 1)
      }
    })
    const unsubscribe = subscribe(payload => player.receive(payload))
    return () => {
      active = false
      unsubscribe()
      player.stop()
      audio.removeAttribute('src')
      audio.load()
    }
  }, [enabled, allowed, subscribe])

  return <SpeechContext.Provider value={{ enabled, setEnabled }}>
    {children}
    {enabled && allowed && playback?.current && <SpeechOverlay playback={playback} />}
  </SpeechContext.Provider>
}

export function Speech() {
  return <main className="speech-waiting">
    <ScreenHeader title="Speech" subtitle="Main console audio"><Link to="/">All screens</Link></ScreenHeader>
    <SpeechControls />
    <p>Enable speech on the main console. Incoming transmissions show their text and play here or over any mission screen.</p>
    <p>When a transmission ends, the previous screen remains open.</p>
    <Link to="/ship-status">Open Ship Status</Link>
  </main>
}
