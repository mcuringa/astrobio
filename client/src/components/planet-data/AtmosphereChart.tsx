import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, chartColors } from './chartTheme'
import { gases, formatNumber, isNumber, type SurveyPlanet } from './types'

// Colors stay attached to the same gas across every planet.
const gasColors = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#c084fc', '#22d3ee',
  '#fb923c', '#f472b6', '#a3e635', '#818cf8', '#2dd4bf', '#e2e8f0']

// Export the option builder for scientific-data contract checks.
// oxlint-disable-next-line react/only-export-components
export function atmosphereOption(planet: SurveyPlanet): EChartsOption | null {
  if (!gases.some(([field]) => isNumber(planet[field]))) return null
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 62, right: 82, top: 8, bottom: 62 },
    xAxis: { type: 'value', min: 0, max: 100, interval: 25, name: 'Atmospheric composition (%)', nameLocation: 'middle', nameGap: 36 },
    yAxis: { type: 'category', inverse: true, data: gases.map(([, label]) => label), axisLabel: { interval: 0, fontSize: 19,
      color: (_value, index) => gasColors[index ?? 0] } },
    series: [{ type: 'bar', data: gases.map(([field], index) => ({
      value: isNumber(planet[field]) ? planet[field]! : 0,
      itemStyle: { color: gasColors[index] },
      label: { formatter: isNumber(planet[field]) ? `${formatNumber(planet[field]!)}%` : 'N/A' },
    })), barMaxWidth: 24, silent: true,
      label: { show: true, position: 'right', color: chartColors.text, fontSize: 18,
        formatter: params => `${formatNumber(Number(params.value))}%` } }],
  }
}

export default function AtmosphereChart({ planet }: { planet: SurveyPlanet }) {
  const option = useMemo(() => atmosphereOption(planet), [planet])
  const airless = planet.surface_pressure_kpa === 0
  return <ChartPanel title="Atmospheric Composition" className="survey-atmosphere">
    {option ? <ScientificChart option={option} label="Atmospheric gas concentrations in percent" /> :
      <MeasurementState>{airless ? 'Not applicable. Airless body.' : 'Data unavailable.'}</MeasurementState>}
  </ChartPanel>
}
