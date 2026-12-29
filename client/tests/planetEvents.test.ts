import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listenForPlanetEvents, planetSelectionQuery, type NewPlanetEvent } from '../src/services/events.ts'

test('catalogue ID and NFC events produce the correct selection query', () => {
  class FakeSocket {
    static instance: FakeSocket
    onmessage: ((message: { data: string }) => void) | null = null
    onclose: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor() { FakeSocket.instance = this }
    close() {}
  }
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const originalSocket = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { href: 'http://localhost/' } } })
  Object.defineProperty(globalThis, 'WebSocket', { configurable: true, value: FakeSocket })
  const received: NewPlanetEvent[] = []
  const stop = listenForPlanetEvents(event => received.push(event))
  try {
    const send = (event: unknown) => FakeSocket.instance.onmessage?.({ data: JSON.stringify(event) })
    send({ new_planet: { planet_id: 7, show: 'data' } })
    send({ type: 'new_planet', tag_id: '000A', show: 'data' })
    for (const planet_id of [-1, 1.5, '7', null]) {
      send({ new_planet: { planet_id, show: 'data' } })
    }
    assert.equal(received.length, 2)
    assert.equal(planetSelectionQuery(received[0]!), 'planet_id=7')
    assert.equal(planetSelectionQuery(received[1]!), 'tag_id=000A')
  } finally {
    stop()
    for (const [key, descriptor] of [['window', originalWindow], ['WebSocket', originalSocket]] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
