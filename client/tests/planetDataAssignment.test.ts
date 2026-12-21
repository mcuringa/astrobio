import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PlanetDataAssignment } from '../src/services/planetDataAssignment.ts'

const planets = [
  { planet_id: 3, planet_name: 'Mars', tag_id: 0 as string | number },
  { planet_id: 1, planet_name: 'Earth', tag_id: '000A' as string | number },
  { planet_id: 2, planet_name: 'Venus', tag_id: 0 as string | number },
]
const scan = (tag_id: string) => ({ nfc_scan: { tag_id } })

test('starts at JSON index zero and wraps in both directions, discarding pending scans', async () => {
  const session = new PlanetDataAssignment(planets, async () => {}, () => {})
  assert.equal(session.current.planet_name, 'Mars')
  session.move(-1)
  assert.equal(session.current.planet_name, 'Venus')
  session.move(1)
  assert.equal(session.current.planet_name, 'Mars')
  session.move(1)
  await session.receive(scan('000B'))
  assert.equal(session.pending, '000B')
  session.move(1)
  assert.equal(session.pending, null)
})

test('saves untagged planet before advancing and ignores repeats and navigation while saving', async () => {
  const saved: unknown[] = []
  let release!: () => void
  const session = new PlanetDataAssignment(planets, async (planet, uid) => {
    saved.push([planet.planet_id, uid])
    await new Promise<void>(resolve => { release = resolve })
  }, () => {})
  const saving = session.receive(scan('000b'))
  assert.equal(session.saving, true)
  session.move(1)
  assert.equal(session.index, 0)
  await session.receive(scan('000B'))
  release()
  await saving
  assert.equal(session.index, 1)
  assert.equal(session.planets[0].tag_id, '000B')
  await session.receive(scan('000B'))
  assert.equal(session.pending, null)
  assert.deepEqual(saved, [[3, '000B']])
})

test('tagged planets require confirmation and successful saves wrap from the final planet', async () => {
  const saved: unknown[] = []
  const session = new PlanetDataAssignment(planets, async (planet, uid) => { saved.push([planet.planet_id, uid]) }, () => {})
  session.move(1)
  assert.equal(session.tagged, true)
  await session.receive(scan('000B'))
  assert.equal(session.index, 1)
  assert.deepEqual(saved, [])
  await session.assign()
  assert.equal(session.index, 2)
  assert.equal(session.planets[1].tag_id, '000B')
  await session.receive(scan('000C'))
  assert.equal(session.index, 0)
  assert.deepEqual(saved, [[1, '000B'], [2, '000C']])
})

test('duplicate tag is rejected, failed saves retain target for retry, and unrelated events do nothing', async () => {
  let fail = true
  const saved: unknown[] = []
  const session = new PlanetDataAssignment(planets, async (planet, uid) => {
    saved.push([planet.planet_id, uid])
    if (fail) throw new Error('Offline')
  }, () => {})
  await session.receive({ new_planet: { tag_id: '000B' } })
  await session.receive(scan('00000a'))
  assert.match(session.error, /Earth/)
  assert.equal(saved.length, 0)
  await session.receive(scan('000B'))
  assert.equal(session.error, 'Offline')
  assert.equal(session.index, 0)
  assert.equal(session.pending, '000B')
  await session.receive(scan('000C'))
  assert.equal(saved.length, 1)
  fail = false
  await session.assign()
  assert.equal(session.index, 1)
  assert.deepEqual(saved, [[3, '000B'], [3, '000B']])
})

test('empty catalogue ignores scans and navigation', async () => {
  const session = new PlanetDataAssignment([], async () => { assert.fail('Unexpected save') }, () => {})
  session.move(1)
  await session.receive(scan('000B'))
  assert.equal(session.current, undefined)
})

test('untagged filter wraps, removes saved planets without skipping, and can return to all after completion', async () => {
  const session = new PlanetDataAssignment(planets, async () => {}, () => {})
  session.move(1)
  session.setFilter(true)
  assert.equal(session.current.planet_name, 'Mars')
  assert.equal(session.visiblePlanets.length, 2)
  session.move(-1)
  assert.equal(session.current.planet_name, 'Venus')
  session.move(1)
  await session.receive(scan('000B'))
  assert.equal(session.current.planet_name, 'Venus')
  assert.equal(session.visiblePlanets.length, 1)
  await session.receive(scan('000C'))
  assert.equal(session.current, undefined)
  assert.equal(session.visiblePlanets.length, 0)
  session.setFilter(false)
  assert.equal(session.current.planet_name, 'Mars')
  assert.equal(session.visiblePlanets.length, 3)
})

test('filter changes retain a visible current planet and discard pending scans', async () => {
  const session = new PlanetDataAssignment(planets, async () => {}, () => {})
  session.move(-1)
  session.setFilter(true)
  assert.equal(session.current.planet_name, 'Venus')
  session.setFilter(false)
  assert.equal(session.current.planet_name, 'Venus')
  session.move(-1)
  await session.receive(scan('000B'))
  session.setFilter(true)
  assert.equal(session.pending, null)
})
