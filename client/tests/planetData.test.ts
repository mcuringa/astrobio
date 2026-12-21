import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { temperatureOption, temperatureColor } from '../src/components/planet-data/TemperatureChart'
import { atmosphereOption } from '../src/components/planet-data/AtmosphereChart'
import { seismicMonthlyOption } from '../src/components/planet-data/SeismicMonthlyChart'
import { seismicHistoricalOption } from '../src/components/planet-data/SeismicHistoricalChart'
import { type SurveyPlanet } from '../src/components/planet-data/types'
import { findPlanetByTag } from '../src/services/planets'

const planets: SurveyPlanet[] = JSON.parse(readFileSync(new URL('../../svr/data/planets.json', import.meta.url), 'utf8'))
const earth = planets[0]
// Builders return ECharts unions; these assertions inspect concrete chart contracts.
const series = (option: ReturnType<typeof temperatureOption>) => option!.series as { type: string; data: unknown[]; smooth?: boolean; connectNulls?: boolean }[]
const axis = (option: ReturnType<typeof temperatureOption>, key: 'xAxis' | 'yAxis') => option![key] as { min: number; max: number; data: string[] }

test('monthly medians form vertical bars with a consistent color scale and unclipped values', () => {
  for (const planet of planets) {
    const option = temperatureOption(planet)
    assert.ok(option)
    assert.equal(axis(option, 'xAxis').data.length, 24)
    assert.equal(series(option)[0].type, 'bar')
    assert.equal(series(option)[0].data.length, 24)
    for (const d of planet.temperature!) {
      const bar = series(option)[0].data[d.month + 24] as { value: number; itemStyle: { color: string } }
      assert.equal(bar.value, d.median)
      assert.equal(bar.itemStyle.color, temperatureColor(d.median))
      assert.ok(axis(option, 'yAxis').min <= d.median)
      assert.ok(axis(option, 'yAxis').max >= d.median)
    }
    assert.ok(axis(option, 'yAxis').min <= -40)
    assert.ok(axis(option, 'yAxis').max >= 40)
  }
})

test('temperature colors clamp at reference endpoints rather than each planets extremes', () => {
  assert.equal(temperatureColor(-40), 'rgb(59, 130, 246)')
  assert.equal(temperatureColor(0), 'rgb(228, 240, 243)')
  assert.equal(temperatureColor(40), 'rgb(239, 68, 68)')
  assert.equal(temperatureColor(-250), temperatureColor(-40))
  assert.equal(temperatureColor(500), temperatureColor(40))
  assert.notEqual(temperatureColor(-20), temperatureColor(20))
})

test('missing months stay empty and invalid medians cannot corrupt chart bounds', () => {
  const observation = { month: -24, min: -5, q1: -2, median: 0, q3: 2, max: 5 }
  const option = temperatureOption({ ...earth, temperature: [observation, { ...observation, month: -23, median: NaN }] })
  assert.equal((series(option)[0].data[0] as { value: number }).value, 0)
  assert.equal(series(option)[0].data[1], null)
  assert.equal(axis(option, 'yAxis').min, -40)
  assert.equal(axis(option, 'yAxis').max, 40)
})

test('atmosphere keeps gas ordering, omits zero, retains trace values and fixes 0–100 range', () => {
  const option = atmosphereOption({ ...earth, atmo_N2_pct: 0, atmo_O2_pct: 0.04, atmo_Ar_pct: 0, atmo_CO2_pct: 99.96 })!
  assert.deepEqual(axis(option, 'yAxis').data.slice(0, 2), ['O₂', 'CO₂'])
  assert.equal(axis(option, 'xAxis').min, 0)
  assert.equal(axis(option, 'xAxis').max, 100)
  assert.equal(series(option)[0].data[0], 0.04)
})

test('missing arrays do not fabricate observations; empty history and zero counts are legitimate', () => {
  assert.equal(temperatureOption({ ...earth, temperature: null }), null)
  assert.equal(seismicMonthlyOption({ ...earth, seismic_monthly: null }), null)
  assert.equal(seismicHistoricalOption({ ...earth, seismic_events: null }), null)
  const zero = seismicMonthlyOption({ ...earth, seismic_monthly: [{ month: -24, count: 0 }] })!
  assert.equal(series(zero)[0].data[0], 0)
  assert.equal(series(zero)[0].data[1], null)
  assert.equal(series(zero)[0].smooth, false)
  assert.equal(series(zero)[0].connectNulls, false)
  assert.deepEqual(series(seismicHistoricalOption({ ...earth, seismic_events: [] }))[0].data, [])
})

test('historical seismic observations remain individual points within un-clipped axes', () => {
  for (const planet of planets) {
    const option = seismicHistoricalOption(planet)
    if (planet.seismic_events == null) { assert.equal(option, null); continue }
    assert.equal(series(option)[0].type, 'scatter')
    assert.equal(series(option)[0].data.length, planet.seismic_events.length)
    for (const d of planet.seismic_events) {
      assert.ok(d.year >= axis(option, 'xAxis').min && d.year <= axis(option, 'xAxis').max)
      assert.ok(d.magnitude >= axis(option, 'yAxis').min && d.magnitude <= axis(option, 'yAxis').max)
    }
  }
})

test('tag lookup preserves hexadecimal identity including leading zeros', () => {
  const assigned = [{ ...earth, tag_id: '0417B72B092289' }]
  assert.equal(findPlanetByTag(assigned, '0417b72b092289'), assigned[0])
  assert.equal(findPlanetByTag(assigned, '417B72B092289'), assigned[0])
  assert.equal(findPlanetByTag(assigned, '0'), undefined)
})

test('each assigned NFC ID resolves to its own planet rather than the first catalogue entry', () => {
  for (const planet of planets) {
    if (planet.tag_id === 0) continue
    const uid = typeof planet.tag_id === 'number' ? planet.tag_id.toString(16) : planet.tag_id
    if (BigInt(`0x${uid}`) === 0n) continue
    assert.equal(findPlanetByTag(planets, uid.toLowerCase())?.planet_id, planet.planet_id)
  }
  assert.equal(findPlanetByTag(planets, 'FFFFFFFFFFFFFFFF'), undefined)
})
