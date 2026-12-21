export interface TagPlanet {
  planet_id: number
  planet_name: string
  tag_id: string | number
}

export function tagValue(tag: string | number): bigint | null {
  if (typeof tag === 'number') return Number.isSafeInteger(tag) && tag > 0 ? BigInt(tag) : null
  return /^(?:[\da-f]{2})+$/i.test(tag) && BigInt(`0x${tag}`) > 0n ? BigInt(`0x${tag}`) : null
}

export function scanTag(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null || !('nfc_scan' in payload)) return null
  const scan = payload.nfc_scan
  if (typeof scan !== 'object' || scan === null || !('tag_id' in scan)) return null
  const uid = scan.tag_id
  return typeof uid === 'string' && tagValue(uid) !== null ? uid.toUpperCase() : null
}

// One browser owns this workflow. Synchronous guards prevent overlapping socket
// events from assigning a held card to the next planet before React renders.
export class TagAssignment {
  queue: TagPlanet[] = []
  index = 0
  active = false
  saving = false
  lastId: string | null = null
  pending: string | null = null
  error = ''
  message = ''
  planets: TagPlanet[]
  private save: (planet: TagPlanet, uid: string) => Promise<void>
  private changed: () => void

  constructor(planets: TagPlanet[], save: (planet: TagPlanet, uid: string) => Promise<void>, changed: () => void) {
    this.planets = [...planets].sort((a, b) => a.planet_id - b.planet_id)
    this.save = save
    this.changed = changed
  }

  get current() { return this.queue[this.index] }

  start(includeAssigned: boolean) {
    if (this.saving) return
    this.queue = this.planets.filter(planet => includeAssigned || tagValue(planet.tag_id) === null)
    this.index = 0
    this.active = true
    // Preserve lastId across sessions so an already-held card is not reused.
    this.pending = null
    this.error = ''
    this.message = ''
    this.changed()
  }

  stop() {
    if (this.saving) return
    this.active = false
    this.pending = null
    this.changed()
  }

  move(offset: number) {
    if (this.saving) return
    this.index = Math.max(0, Math.min(this.queue.length, this.index + offset))
    this.pending = null
    this.error = ''
    this.message = ''
    this.changed()
  }

  async receive(payload: unknown) {
    const uid = scanTag(payload)
    if (!uid || uid === this.lastId) return
    this.lastId = uid
    if (!this.active || !this.current || this.saving || this.pending) return
    const owner = this.planets.find(planet => planet.planet_id !== this.current.planet_id && tagValue(planet.tag_id) === tagValue(uid))
    if (owner) {
      this.error = `Tag ${uid} already belongs to ${owner.planet_name}. Scan a different card.`
      this.changed()
      return
    }
    this.pending = uid
    await this.retry()
  }

  async retry() {
    if (this.saving || !this.pending || !this.current || !this.active) return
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
      this.index += 1
    } catch (reason) {
      this.error = reason instanceof Error ? reason.message : 'Unable to save tag.'
    } finally {
      this.saving = false
      this.changed()
    }
  }
}
