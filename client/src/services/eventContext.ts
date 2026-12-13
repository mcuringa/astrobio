import { createContext, useContext } from 'react'

export interface ShipStatus {
  pitch: number
  yaw: number
  roll: number
  velocity: number
}

export interface CurrentPlanet {
  tag_id: string
  show: 'data' | 'nav'
}

export interface EventEntry {
  id: number
  time: string
  payload: unknown
}

export const EventContext = createContext<{
  shipStatus: ShipStatus
  events: EventEntry[]
  currentPlanet: CurrentPlanet | null
  planetLeaving: boolean
}>({ events: [], currentPlanet: null, planetLeaving: false, shipStatus: { pitch: 0, yaw: 0, roll: 0, velocity: 0 } })

export const useServerEvents = () => useContext(EventContext)
