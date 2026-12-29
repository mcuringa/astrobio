import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import SurfaceCoverage from '../src/components/planet-data/SurfaceCoverage'
import { surfaceMaterials, surfaceSquareCounts } from '../src/components/planet-data/surfaceCoverage'
import type { SurveyPlanet } from '../src/components/planet-data/types'

const coverage = (values: number[]) => Object.fromEntries(surfaceMaterials.map(({ field }, index) => [field, values[index]]))

test('100-square waffle represents integer percentages exactly and keeps all six legend entries', () => {
  const planet = { classification: 'Terrestrial', ...coverage([71, 3, 17, 6, 3, 0]) } as SurveyPlanet
  assert.deepEqual(surfaceSquareCounts(planet), [71, 3, 17, 6, 3, 0])
  assert.equal(new Set(surfaceMaterials.map(material => material.color)).size, 6)
  const html = renderToStaticMarkup(createElement(SurfaceCoverage, { planet }))
  assert.equal((html.match(/class="surface-square"/g) ?? []).length, 100)
  assert.equal((html.match(/<li>/g) ?? []).length, 6)
  assert.ok(html.includes('17% (17 squares)'))
  assert.ok(html.includes('0% (0 squares)'))
  for (const { name } of surfaceMaterials) assert.ok(html.includes(name))
})

test('fractional percentages allocate exactly 100 squares without adding absent materials', () => {
  const counts = surfaceSquareCounts(coverage([33.4, 33.3, 33.3, 0, 0, 0]))!
  assert.deepEqual(counts, [34, 33, 33, 0, 0, 0])
})

test('unavailable coverage does not fabricate a surface and retains the key', () => {
  assert.equal(surfaceSquareCounts({}), null)
  assert.equal(surfaceSquareCounts(coverage([0, 0, 0, 0, 0, 0])), null)
  const planet = { classification: 'Gas Giant World' } as SurveyPlanet
  const html = renderToStaticMarkup(createElement(SurfaceCoverage, { planet }))
  assert.ok(html.includes('Not applicable.'))
  assert.equal((html.match(/<li>/g) ?? []).length, 6)
  assert.equal((html.match(/class="surface-square"/g) ?? []).length, 0)
})
