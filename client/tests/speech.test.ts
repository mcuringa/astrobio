import assert from 'node:assert/strict'
import { test } from 'node:test'
import { speechEvent, SpeechQueue } from '../src/services/speech.ts'

const event = (id: string) => ({ type: 'speech', id, text: `Announcement ${id}`, audio_url: `/api/speech/${id}.wav` })
class AudioStub {
  src = ''
  plays: string[] = []
  paused = false
  loads = 0
  fail: Error | null = null
  listeners = new Map<string, Set<() => void>>()
  async play() {
    this.plays.push(this.src)
    if (this.fail) throw this.fail
    this.emit('playing')
  }
  pause() { this.paused = true }
  load() { this.loads++ }
  addEventListener(type: string, listener: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }
  removeEventListener(type: string, listener: () => void) { this.listeners.get(type)?.delete(listener) }
  emit(type: string) { this.listeners.get(type)?.forEach(listener => listener()) }
}

test('speech events require text and a server speech URL', () => {
  assert.deepEqual(speechEvent(event('abc')), event('abc'))
  for (const payload of [null, {}, { ...event('abc'), text: '' }, { ...event('abc'), audio_url: 'https://example.com/abc.wav' }, { ...event('abc'), audio_url: '/api/speech/../secret.wav' }]) {
    assert.equal(speechEvent(payload), null)
  }
})

test('speech plays in order, animates only while playing, deduplicates, and closes when drained', () => {
  const audio = new AudioStub()
  const player = new SpeechQueue(audio, () => {})
  player.receive(event('a'))
  player.receive(event('b'))
  player.receive(event('a'))
  assert.equal(player.current?.id, 'a')
  assert.equal(player.status, 'playing')
  audio.emit('waiting')
  assert.equal(player.status, 'loading')
  audio.emit('playing')
  assert.equal(player.status, 'playing')
  audio.emit('ended')
  assert.equal(player.current?.id, 'b')
  assert.deepEqual(audio.plays, ['/api/speech/a.wav', '/api/speech/b.wav'])
  audio.emit('ended')
  assert.equal(player.current, null)
  assert.equal(player.status, 'idle')
})

test('autoplay denial retains text and queue until enabled; file failures can be skipped', async () => {
  const audio = new AudioStub()
  audio.fail = new DOMException('Tap required', 'NotAllowedError')
  const player = new SpeechQueue(audio, () => {})
  player.receive(event('a'))
  player.receive(event('b'))
  await Promise.resolve()
  assert.equal(player.status, 'blocked')
  assert.equal(player.current?.text, 'Announcement a')
  audio.fail = null
  player.play()
  assert.equal(player.status, 'playing')
  audio.emit('error')
  assert.equal(player.status, 'error')
  player.play()
  assert.equal(audio.loads, 1)
  assert.equal(player.status, 'playing')
  player.next()
  assert.equal(player.current?.id, 'b')
})

test('stopping speech clears playback, listeners, and future events', async () => {
  const audio = new AudioStub()
  audio.fail = new Error('Offline')
  let updates = 0
  const player = new SpeechQueue(audio, () => { updates++ })
  player.receive(event('a'))
  player.stop()
  const before = updates
  await Promise.resolve()
  audio.emit('ended')
  player.receive(event('b'))
  assert.equal(updates, before)
  assert.equal(player.current, null)
  assert.equal(audio.paused, true)
})
