import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TagAssignment, scanTag } from '../src/services/tagAssignment.ts'

const planets = [
  { planet_id: 3, planet_name: 'Mars', tag_id: 0 },
  { planet_id: 1, planet_name: 'Earth', tag_id: '000A' },
  { planet_id: 2, planet_name: 'Venus', tag_id: 0 },
]
const scan = (tag_id: string) => ({ nfc_scan: { tag_id } })

test('only valid NFC assignment events yield uppercase byte strings', () => {
  assert.equal(scanTag(scan('000b')), '000B')
  for (const payload of [null, {}, scan('123'), scan('00'), { new_planet: { tag_id: '000B' } }]) {
    assert.equal(scanTag(payload), null)
  }
})

test('sorts, skips assigned planets, rejects existing tags, saves before advancing, and ignores repeats', async () => {
  const saved: unknown[] = []
  let release!: () => void
  const session = new TagAssignment(planets, async (planet, uid) => {
    saved.push([planet.planet_id, uid])
    await new Promise<void>(resolve => { release = resolve })
  }, () => {})
  session.start(false)
  assert.equal(session.current.planet_name, 'Venus')
  await session.receive(scan('000A'))
  assert.match(session.error, /Earth/)
  assert.equal(saved.length, 0)
  const saving = session.receive(scan('000b'))
  assert.equal(session.current.planet_name, 'Venus')
  assert.equal(session.saving, true)
  await session.receive(scan('000B'))
  session.move(1)
  session.stop()
  assert.equal(session.current.planet_name, 'Venus')
  release()
  await saving
  assert.equal(session.current.planet_name, 'Mars')
  await session.receive(scan('000B'))
  assert.deepEqual(saved, [[2, '000B']])
  const next = session.receive(scan('000C'))
  release()
  await next
  assert.equal(session.current, undefined)
  assert.deepEqual(saved, [[2, '000B'], [3, '000C']])
})

test('failed saves retain target and UID for explicit retry, then resume from remaining planets', async () => {
  let fail = true
  const saved: unknown[] = []
  const session = new TagAssignment(planets, async (planet, uid) => {
    saved.push([planet.planet_id, uid])
    if (fail) throw new Error('Offline')
  }, () => {})
  session.start(false)
  await session.receive(scan('000B'))
  assert.equal(session.current.planet_id, 2)
  assert.equal(session.pending, '000B')
  assert.equal(session.error, 'Offline')
  await session.receive(scan('000C'))
  assert.equal(saved.length, 1)
  fail = false
  await session.retry()
  assert.deepEqual(saved, [[2, '000B'], [2, '000B']])
  session.stop()
  session.start(false)
  assert.equal(session.current.planet_id, 3)
  session.stop()
  session.start(true)
  assert.equal(session.current.planet_id, 1)
})

test('inactive scans are not replayed when assignment starts', async () => {
  let writes = 0
  const session = new TagAssignment(planets, async () => { writes++ }, () => {})
  await session.receive(scan('000B'))
  session.start(false)
  await session.receive(scan('000B'))
  assert.equal(writes, 0)
  await session.receive(scan('000C'))
  assert.equal(writes, 1)
})
