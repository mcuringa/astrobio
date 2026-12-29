export interface Planet {
  planet_id: number
  tag_id: string | number
  planet_name: string
  PlanetImage?: string | null
  classification: string
  surface_temp: string
  atmo1: string
  volcanism: string
  habitability: string
  habitability_note: string
  distance_ly: number | null
  transit_sec: number | null
  surface_pressure_kpa: number
  surface_gravity_g: number
  rotation_period_hours: number
  orbital_period_days: number
}

export function findPlanetById(planets: Planet[], id: string): Planet | undefined {
  if (!/^\d+$/.test(id)) return undefined
  return planets.find(planet => planet.planet_id === Number(id))
}

export function findPlanetByTag(planets: Planet[], uid: string): Planet | undefined {
  // NFC events carry hex UIDs; zero means a tag has not been assigned.
  const hex = uid.trim().replace(/^0x/i, '')
  if (!/^[\da-f]+$/i.test(hex)) return undefined
  const tagId = BigInt(`0x${hex}`)
  if (tagId === 0n) return undefined
  return planets.find(planet => {
    if (typeof planet.tag_id === 'string') {
      const stored = planet.tag_id.trim().replace(/^0x/i, '')
      return /^[\da-f]+$/i.test(stored) && BigInt(`0x${stored}`) === tagId
    }
    return Number.isSafeInteger(planet.tag_id) &&
      planet.tag_id > 0 && BigInt(planet.tag_id) === tagId
  })
}
