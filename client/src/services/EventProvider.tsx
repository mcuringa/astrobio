import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { listenForPlanetEvents, planetSelectionQuery } from './events'
import { EventContext, type CurrentPlanet, type EventEntry, type ShipStatus } from './eventContext'
import './PlanetTransition.css'
import { isAirLevels, type AirLevels } from './air'
import { isSystems, type Systems, type ClockSample } from './shipSystems'

const PLANET_FADE_MS = 2000

export function EventProvider({ children }: { children: ReactNode }) {
  const [shipStatus, setShipStatus] = useState<ShipStatus>({ pitch: 0, yaw: 0, roll: 0, velocity: 0, distance: 0 })
  const [air, setAir] = useState<AirLevels | null>(null)
  const [systems, setSystems] = useState<Systems | null>(null)
  const [clock, setClock] = useState<ClockSample | null>(null)
  const [events, setEvents] = useState<EventEntry[]>([])
  const [currentPlanet, setCurrentPlanet] = useState<CurrentPlanet | null>(null)
  const [leavingScreen, setLeavingScreen] = useState<string | null>(null)
  const removalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const listeners = useRef(new Set<(payload: unknown) => void>())
  const subscribe = useCallback((listener: (payload: unknown) => void) => {
    listeners.current.add(listener)
    return () => { listeners.current.delete(listener) }
  }, [])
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
      setCurrentPlanet(event.planet_id !== undefined
        ? { planet_id: event.planet_id, show }
        : { tag_id: event.tag_id, show })
      if (pathname.current === '/engine' || pathname.current === '/planet-db' || pathname.current === '/admin' || pathname.current.startsWith('/admin/')) return
      const screen = show === 'data' ? '/planet-data' : '/nav'
      console.info(`[planets] Received ${show} selection; opening ${screen}`)
      navigateTo(`${screen}?${planetSelectionQuery(event)}`)
    }, (payload) => {
      for (const listener of listeners.current) listener(payload)
      if (typeof payload === 'object' && payload !== null) {
        const event = payload as Record<string, unknown>
        if (isAirLevels(event.air)) setAir(event.air)
        if (event.type === 'ship-status' && isSystems(event.systems)) setSystems(event.systems)
        if (event.type === 'time-remaining' && typeof event.time_remaining === 'number' &&
            Number.isFinite(event.time_remaining) && typeof event.running === 'boolean') {
          setClock({ time_remaining: event.time_remaining, running: event.running, received: performance.now() })
        }
      }
      if (typeof payload === 'object' && payload !== null && 'type' in payload && payload.type === 'nav') {
        const state = payload as Record<string, unknown>
        if ([state.pitch, state.yaw, state.roll, state.velocity, state.distance].every(value => typeof value === 'number' && Number.isFinite(value))) {
          setShipStatus({ pitch: state.pitch as number, yaw: state.yaw as number, roll: state.roll as number, velocity: state.velocity as number, distance: state.distance as number })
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
          if (pathname.current === screen) navigateTo('/ship-status')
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
    <EventContext.Provider value={{ subscribe, air, systems, clock, events, currentPlanet, shipStatus, planetLeaving: leavingScreen === location.pathname }}>
      {children}
    </EventContext.Provider>
  )
}
