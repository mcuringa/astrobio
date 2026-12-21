import { scanTag, tagValue, type TagPlanet } from './tagAssignment.ts'

export class PlanetDataAssignment<T extends TagPlanet> {
  index = 0
  pending: string | null = null
  saving = false
  error = ''
  message = ''
  untaggedOnly = false
  private lastId: string | null = null
  planets: T[]
  private save: (planet: T, uid: string) => Promise<void>
  private changed: () => void

  constructor(
    planets: T[],
    save: (planet: T, uid: string) => Promise<void>,
    changed: () => void,
  ) {
    this.planets = planets
    this.save = save
    this.changed = changed
  }

  get visiblePlanets() { return this.untaggedOnly ? this.planets.filter(planet => tagValue(planet.tag_id) === null) : this.planets }
  get current() { return this.visiblePlanets[this.index] }
  get tagged() { return this.current !== undefined && tagValue(this.current.tag_id) !== null }

  setFilter(untaggedOnly: boolean) {
    if (this.saving || this.untaggedOnly === untaggedOnly) return
    const id = this.current?.planet_id
    this.untaggedOnly = untaggedOnly
    this.index = Math.max(0, this.visiblePlanets.findIndex(planet => planet.planet_id === id))
    this.pending = null
    this.error = ''
    this.message = ''
    this.changed()
  }

  move(offset: number) {
    const count = this.visiblePlanets.length
    if (this.saving || !count) return
    this.index = (this.index + offset + count) % count
    this.pending = null
    this.error = ''
    this.message = ''
    this.changed()
  }

  async receive(payload: unknown) {
    const uid = scanTag(payload)
    if (!uid || uid === this.lastId) return
    this.lastId = uid
    if (this.saving || !this.current) return
    // Keep a failed save available for retry instead of replacing its UID.
    if (this.pending && this.error) return
    const owner = this.planets.find(planet => planet.planet_id !== this.current.planet_id && tagValue(planet.tag_id) === tagValue(uid))
    this.pending = null
    this.error = ''
    this.message = ''
    if (owner) {
      this.error = `Tag ${uid} already belongs to ${owner.planet_name}. Scan a different card.`
      this.changed()
      return
    }
    this.pending = uid
    this.changed()
    if (!this.tagged) await this.assign()
  }

  async assign() {
    if (this.saving || !this.pending || !this.current) return
    const planet = this.current
    const uid = this.pending
    this.saving = true
    this.error = ''
    this.changed()
    try {
      await this.save(planet, uid)
      this.planets = this.planets.map(item => item.planet_id === planet.planet_id ? { ...item, tag_id: uid } : item)
      this.message = `Saved ${planet.planet_name} → ${uid}.`
      this.pending = null
      const count = this.visiblePlanets.length
      this.index = count ? (this.index + (this.untaggedOnly ? 0 : 1)) % count : 0
    } catch (reason) {
      this.error = reason instanceof Error ? reason.message : 'Unable to save tag.'
    } finally {
      this.saving = false
      this.changed()
    }
  }
}
