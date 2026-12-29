import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PlanetNavigation from '../src/components/planet-data/PlanetNavigation'
import { temperatureOption, temperatureColor } from '../src/components/planet-data/TemperatureChart'
import { atmosphereOption } from '../src/components/planet-data/AtmosphereChart'
import { seismicMonthlyOption } from '../src/components/planet-data/SeismicMonthlyChart'
import { seismicHistoricalOption } from '../src/components/planet-data/SeismicHistoricalChart'
import { gases, type SurveyPlanet } from '../src/components/planet-data/types'
import { findPlanetByTag } from '../src/services/planets'

const planets: SurveyPlanet[] = JSON.parse(readFileSync(new URL('../../svr/data/planets.json', import.meta.url), 'utf8'))
const earth = planets.find(planet => planet.planet_name === 'Earth')!
// Builders return ECharts unions; these assertions inspect concrete chart contracts.
const series = (option: ReturnType<typeof temperatureOption>) => option!.series as { type: string; data: unknown[]; smooth?: boolean; connectNulls?: boolean }[]
const axis = (option: ReturnType<typeof temperatureOption>, key: 'xAxis' | 'yAxis') => option![key] as { min: number; max: number; data: string[] }

test('navigation shows light years and seconds, including zero and missing values', () => {
  const render = (distance_ly: number | null, transit_sec: number | null) =>
    renderToStaticMarkup(createElement(PlanetNavigation, { planet: { ...earth, distance_ly, transit_sec } }))
  const nearby = render(1.8, 36)
  assert.ok(nearby.includes('1.8 LY'))
  assert.ok(nearby.includes('36 s'))
  const origin = render(0, 0)
  assert.ok(origin.includes('0 LY'))
  assert.ok(origin.includes('0 s'))
  assert.equal(render(null, null).match(/Data unavailable\./g)?.length, 2)
})

test('monthly medians form vertical bars with a consistent color scale and unclipped values', () => {
  for (const planet of planets) {
    const option = temperatureOption(planet)
    assert.ok(option)
    assert.equal(axis(option, 'xAxis').data.length, 12)
    assert.equal(series(option)[0].type, 'bar')
    assert.equal(series(option)[0].data.length, 12)
    for (const d of planet.temperature!.filter(d => d.month >= -12)) {
      const bar = series(option)[0].data[d.month + 12] as { value: number; itemStyle: { color: string } }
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
  const observation = { month: -12, min: -5, q1: -2, median: 0, q3: 2, max: 5 }
  const option = temperatureOption({ ...earth, temperature: [observation, { ...observation, month: -11, median: NaN }] })
  assert.equal((series(option)[0].data[0] as { value: number }).value, 0)
  assert.equal(series(option)[0].data[1], null)
  assert.equal(axis(option, 'yAxis').min, -40)
  assert.equal(axis(option, 'yAxis').max, 40)
})

test('atmosphere shows all 12 gases including zeros with stable unique colors', () => {
  const option = atmosphereOption({ ...earth, atmo_N2_pct: 0, atmo_O2_pct: 0.04, atmo_Ar_pct: 0, atmo_CO2_pct: 99.96 })!
  assert.deepEqual(axis(option, 'yAxis').data, gases.map(([, label]) => label))
  assert.equal(axis(option, 'xAxis').min, 0)
  assert.equal(axis(option, 'xAxis').max, 100)
  const bars = series(option)[0].data as { value: number; itemStyle: { color: string } }[]
  assert.equal(bars.length, 12)
  assert.equal(bars[0].value, 0)
  assert.equal(bars[1].value, 0.04)
  assert.equal(new Set(bars.map(bar => bar.itemStyle.color)).size, 12)
  const airless = { ...earth, ...Object.fromEntries(gases.map(([field]) => [field, 0])), surface_pressure_kpa: 0 }
  const emptyBars = series(atmosphereOption(airless))[0].data as typeof bars
  assert.ok(emptyBars.every(bar => bar.value === 0))
  assert.deepEqual(emptyBars.map(bar => bar.itemStyle.color), bars.map(bar => bar.itemStyle.color))
})

test('temperature excludes older months from bars and bounds', () => {
  const observation = { month: -1, min: 0, q1: 0, median: 10, q3: 10, max: 10 }
  const option = temperatureOption({ ...earth, temperature: [observation, { ...observation, month: -13, median: 1000 }] })
  assert.deepEqual(axis(option, 'xAxis').data, Array.from({ length: 12 }, (_, i) => String(i - 12)))
  assert.equal(axis(option, 'yAxis').max, 40)
  assert.equal(temperatureOption({ ...earth, temperature: [{ ...observation, month: -13 }] }), null)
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
