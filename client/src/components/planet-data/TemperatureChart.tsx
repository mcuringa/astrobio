import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, chartColors, monthAxis, months } from './chartTheme'
import { isNumber, type SurveyPlanet } from './types'

// Export the option builder for scientific-data contract checks.
// oxlint-disable-next-line react/only-export-components
export function temperatureOption(planet: SurveyPlanet): EChartsOption | null {
  const observations = planet.temperature
  if (!Array.isArray(observations) || observations.length === 0) return null
  const valid = observations.filter(d => d && [d.month, d.min, d.q1, d.median, d.q3, d.max].every(isNumber))
  if (!valid.length) return null
  const data: (number | '-')[][] = months.map(month => {
    const d = valid.find(item => item.month === month)
    return d ? [d.min, d.q1, d.median, d.q3, d.max] : ['-', '-', '-', '-', '-']
  })
  const values = valid.flatMap(d => [d.min, d.max])
  // Round bounds consistently without clipping extremes or compressing cold worlds.
  const min = Math.floor(Math.min(...values) / 50) * 50
  const max = Math.ceil(Math.max(...values) / 50) * 50
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 80, right: 24, top: 36, bottom: 66 },
    xAxis: monthAxis,
    yAxis: { type: 'value', name: 'Temperature (°C)', nameLocation: 'end', nameRotate: 0, nameGap: 12, nameTextStyle: { align: 'left' }, min, max: max > min ? max : min + 50 },
    series: [
      { type: 'boxplot', data, boxWidth: ['35%', '65%'], silent: true,
        itemStyle: { color: '#213b48', borderColor: chartColors.accent, borderWidth: 2 } },
      // A short, contrasting dash overlays the median without connecting months.
      { type: 'scatter', data: months.flatMap((month, index) => {
        const d = valid.find(item => item.month === month)
        return d ? [[index, d.median]] : []
      }), symbol: 'rect', symbolSize: [12, 3], silent: true, z: 4,
        itemStyle: { color: chartColors.median, opacity: 1 } },
    ],
  }
}

export default function TemperatureChart({ planet }: { planet: SurveyPlanet }) {
  const option = useMemo(() => temperatureOption(planet), [planet])
  const reference = planet.temperature_reference && planet.temperature_reference !== 'surface' ? ` · Reference: ${planet.temperature_reference}` : ''
  return <ChartPanel title="Surface Temperature" className="survey-temperature"
    subtitle={`Min–max whiskers · Box: 25th–75th percentile · Gold dash: median${reference}`}>
    {option ? <ScientificChart option={option} label="24 monthly temperature distributions, in degrees Celsius" /> : <MeasurementState />}
  </ChartPanel>
}
