import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { listenForPlanetEvents } from './events'
import { EventContext, type CurrentPlanet, type EventEntry, type ShipStatus } from './eventContext'

export function EventProvider({ children }: { children: ReactNode }) {
  const [shipStatus, setShipStatus] = useState<ShipStatus>({ pitch: 0, yaw: 0, roll: 0, velocity: 0 })
  const [events, setEvents] = useState<EventEntry[]>([])
  const [currentPlanet, setCurrentPlanet] = useState<CurrentPlanet | null>(null)
  const sequence = useRef(0)
  const location = useLocation()
  const pathname = useRef(location.pathname)
  const navigate = useNavigate()

  useEffect(() => {
    pathname.current = location.pathname
  }, [location.pathname])

  useEffect(() => listenForPlanetEvents((event) => {
    const show = event.show === 'planet-data' ? 'data' : event.show
    if (show !== 'data' && show !== 'nav') return
    setCurrentPlanet({ planet_id: event.id, show })
    if (pathname.current === '/planet-db' || pathname.current === '/admin' || pathname.current.startsWith('/admin/')) return
    const screen = show === 'data' ? '/planet-data' : '/nav'
    navigate(`${screen}?planet_id=${encodeURIComponent(event.id)}`)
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
    setCurrentPlanet(null)
    if (pathname.current === '/nav' || pathname.current === '/planet-data') {
      navigate('/lockscreen')
    }
  }), [navigate])

  return (
    <EventContext.Provider value={{ events, currentPlanet, shipStatus }}>
      {children}
    </EventContext.Provider>
  )
}
