import { createContext, useContext } from 'react'
import type { PlanetSelection } from './events'
import type { AirLevels } from './air'
import type { Systems, ClockSample } from './shipSystems'

export interface ShipStatus {
  pitch: number
  yaw: number
  roll: number
  velocity: number
  distance: number
}

export type CurrentPlanet = PlanetSelection & {
  show: 'data' | 'nav'
}

export interface EventEntry {
  id: number
  time: string
  payload: unknown
}

export const EventContext = createContext<{
  shipStatus: ShipStatus
  air: AirLevels | null
  systems: Systems | null
  clock: ClockSample | null
  subscribe: (listener: (payload: unknown) => void) => () => void
  events: EventEntry[]
  currentPlanet: CurrentPlanet | null
  planetLeaving: boolean
}>({ subscribe: () => () => {}, air: null, systems: null, clock: null, events: [], currentPlanet: null, planetLeaving: false, shipStatus: { pitch: 0, yaw: 0, roll: 0, velocity: 0, distance: 0 } })

export const useServerEvents = () => useContext(EventContext)
