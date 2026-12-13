import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, chartColors } from './chartTheme'
import { gases, formatNumber, isNumber, type SurveyPlanet } from './types'

// Export the option builder for scientific-data contract checks.
// oxlint-disable-next-line react/only-export-components
export function atmosphereOption(planet: SurveyPlanet): EChartsOption | null {
  const measured = gases.filter(([field]) => isNumber(planet[field]) && planet[field]! > 0)
  if (!measured.length) return null
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 62, right: 82, top: 8, bottom: 62 },
    xAxis: { type: 'value', min: 0, max: 100, interval: 25, name: 'Atmospheric composition (%)', nameLocation: 'middle', nameGap: 36 },
    yAxis: { type: 'category', inverse: true, data: measured.map(([, label]) => label), axisLabel: { interval: 0, fontSize: 19 } },
    series: [{ type: 'bar', data: measured.map(([field]) => planet[field]!), barMaxWidth: 24, silent: true,
      itemStyle: { color: chartColors.accent },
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
