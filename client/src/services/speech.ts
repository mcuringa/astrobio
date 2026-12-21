export interface SpeechEvent {
  type: 'speech'
  id: string
  text: string
  audio_url: string
}

export function speechEvent(payload: unknown): SpeechEvent | null {
  if (typeof payload !== 'object' || payload === null) return null
  const event = payload as Record<string, unknown>
  if (event.type !== 'speech' || typeof event.id !== 'string' || !event.id ||
      typeof event.text !== 'string' || !event.text.trim() ||
      typeof event.audio_url !== 'string' || !/^\/api\/speech\/[\da-f-]+\.wav$/i.test(event.audio_url)) return null
  return event as unknown as SpeechEvent
}

interface AudioPlayer {
  src: string
  play(): Promise<void>
  pause(): void
  load(): void
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

export type SpeechStatus = 'idle' | 'loading' | 'playing' | 'blocked' | 'error'

export class SpeechQueue {
  current: SpeechEvent | null = null
  status: SpeechStatus = 'idle'
  private queue: SpeechEvent[] = []
  private seen = new Set<string>()
  private active = true
  private audio: AudioPlayer
  private changed: () => void

  constructor(audio: AudioPlayer, changed: () => void) {
    this.audio = audio
    this.changed = changed
    audio.addEventListener('ended', this.next)
    audio.addEventListener('playing', this.playing)
    audio.addEventListener('waiting', this.waiting)
    audio.addEventListener('error', this.failed)
  }

  receive(payload: unknown) {
    const event = speechEvent(payload)
    if (!this.active || !event || this.seen.has(event.id)) return
    this.seen.add(event.id)
    if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value!)
    this.queue.push(event)
    if (!this.current) this.next()
  }

  private playing = () => {
    if (!this.active || !this.current) return
    this.status = 'playing'
    this.changed()
  }

  private waiting = () => {
    if (!this.active || !this.current) return
    this.status = 'loading'
    this.changed()
  }

  private failed = () => {
    if (!this.active || !this.current) return
    this.status = 'error'
    this.changed()
  }

  next = () => {
    if (!this.active) return
    this.audio.pause()
    this.current = this.queue.shift() ?? null
    this.status = this.current ? 'loading' : 'idle'
    this.changed()
    if (this.current) {
      this.audio.src = this.current.audio_url
      this.play()
    }
  }

  play = () => {
    if (!this.active || !this.current) return
    const current = this.current
    if (this.status === 'error') this.audio.load()
    this.status = 'loading'
    this.changed()
    void this.audio.play().catch((reason: unknown) => {
      if (!this.active || this.current !== current) return
      this.status = reason instanceof Error && reason.name === 'NotAllowedError' ? 'blocked' : 'error'
      this.changed()
    })
  }

  stop() {
    this.active = false
    this.audio.pause()
    this.audio.removeEventListener('ended', this.next)
    this.audio.removeEventListener('playing', this.playing)
    this.audio.removeEventListener('waiting', this.waiting)
    this.audio.removeEventListener('error', this.failed)
    this.queue = []
    this.current = null
  }
}
