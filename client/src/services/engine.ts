export type EngineAction = 'launch'

export function engineAction(payload: unknown): EngineAction | null {
  if (typeof payload !== 'object' || payload === null) return null
  const event = payload as Record<string, unknown>
  const action = event.type === 'engine' ? event.action : event.engine
  return action === 'launch' ? action : null
}

interface EngineCallbacks {
  onLaunching: () => void
  onLanded: () => void
  onBlocked: (blocked: boolean) => void
  onError: (message: string) => void
}

export function startEngineAudio(
  rumble: HTMLAudioElement | undefined,
  thruster: HTMLAudioElement | undefined,
  callbacks: EngineCallbacks,
) {
  let active = true
  let phase: 'rumble' | 'launch' | 'landed' = 'rumble'
  let current = rumble
  let pending: HTMLAudioElement | undefined

  function play(audio: HTMLAudioElement) {
    void audio.play().then(() => {
      if (!active || current !== audio) { audio.pause(); return }
      pending = undefined
      callbacks.onBlocked(false)
    }).catch((reason: unknown) => {
      if (!active || current !== audio) return
      if (reason instanceof DOMException && reason.name === 'NotAllowedError') {
        pending = audio
        callbacks.onBlocked(true)
      } else if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        callbacks.onError('Unable to play engine audio.')
      }
    })
  }

  function ended() {
    if (!active || phase !== 'launch') return
    phase = 'landed'
    current = undefined
    pending = undefined
    callbacks.onBlocked(false)
    callbacks.onLanded()
  }
  thruster?.addEventListener('ended', ended)
  if (thruster) thruster.loop = false
  if (rumble) {
    rumble.loop = true
    play(rumble)
  }

  return {
    launch() {
      if (!active || phase !== 'rumble') return
      phase = 'launch'
      current = thruster
      pending = undefined
      rumble?.pause()
      callbacks.onBlocked(false)
      callbacks.onLaunching()
      if (thruster) play(thruster)
      else callbacks.onError('Missing launch audio.')
    },
    enableAudio() { if (active && pending) play(pending) },
    stop() {
      active = false
      pending = undefined
      current = undefined
      thruster?.removeEventListener('ended', ended)
      rumble?.pause()
      thruster?.pause()
    },
  }
}
