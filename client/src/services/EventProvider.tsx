import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { listenForPlanetEvents } from './events'
import { EventContext, type CurrentPlanet, type EventEntry, type ShipStatus } from './eventContext'
import './PlanetTransition.css'

const PLANET_FADE_MS = 2000

export function EventProvider({ children }: { children: ReactNode }) {
  const [shipStatus, setShipStatus] = useState<ShipStatus>({ pitch: 0, yaw: 0, roll: 0, velocity: 0 })
  const [events, setEvents] = useState<EventEntry[]>([])
  const [currentPlanet, setCurrentPlanet] = useState<CurrentPlanet | null>(null)
  const [leavingScreen, setLeavingScreen] = useState<string | null>(null)
  const removalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const sequence = useRef(0)
  const location = useLocation()
  const pathname = useRef(location.pathname)
  const navigate = useNavigate()
  // Keep the socket subscription stable while using the latest router callback.
  const navigateTo = useEffectEvent((screen: string) => navigate(screen))

  useEffect(() => {
    pathname.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    const stopListening = listenForPlanetEvents((event) => {
      const show = event.show === 'planet-data' ? 'data' : event.show
      if (show !== 'data' && show !== 'nav') return
      clearTimeout(removalTimer.current)
      removalTimer.current = undefined
      setLeavingScreen(null)
      setCurrentPlanet({ tag_id: event.tag_id, show })
      if (pathname.current === '/planet-db' || pathname.current === '/admin' || pathname.current.startsWith('/admin/')) return
      const screen = show === 'data' ? '/planet-data' : '/nav'
      console.info(`[planets] Received ${show} selection; opening ${screen}`)
      navigateTo(`${screen}?tag_id=${encodeURIComponent(event.tag_id)}`)
    }, (payload) => {
      if (typeof payload === 'object' && payload !== null && 'type' in payload && payload.type === 'nav') {
        const state = payload as Record<string, unknown>
        if ([state.pitch, state.yaw, state.roll, state.velocity].every(value => typeof value === 'number' && Number.isFinite(value))) {
          setShipStatus({ pitch: state.pitch as number, yaw: state.yaw as number, roll: state.roll as number, velocity: state.velocity as number })
        }
      }
      const entry = { id: ++sequence.current, time: new Date().toISOString(), payload }
      setEvents((previous) => [entry, ...previous].slice(0, 200))
    }, () => {
      if (pathname.current === '/nav' || pathname.current === '/planet-data') {
        // Keep the displayed planet intact until the fade completes.
        if (removalTimer.current !== undefined) return
        const screen = pathname.current
        setLeavingScreen(screen)
        const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : PLANET_FADE_MS
        removalTimer.current = setTimeout(() => {
          removalTimer.current = undefined
          setCurrentPlanet(null)
          setLeavingScreen(null)
          if (pathname.current === screen) navigateTo('/lockscreen')
        }, delay)
      } else {
        setCurrentPlanet(null)
      }
    })
    return () => {
      stopListening()
      clearTimeout(removalTimer.current)
      removalTimer.current = undefined
    }
  }, [])

  return (
    <EventContext.Provider value={{ events, currentPlanet, shipStatus, planetLeaving: leavingScreen === location.pathname }}>
      {children}
    </EventContext.Provider>
  )
}
