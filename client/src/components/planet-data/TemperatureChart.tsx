import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, monthAxis, months } from './chartTheme'
import { isNumber, type SurveyPlanet } from './types'

// Fixed temperature colors make different worlds comparable. Values beyond the
// reference endpoints retain their color while the value axis remains unclipped.
// oxlint-disable-next-line react/only-export-components
export function temperatureColor(celsius: number): string {
  const stops = [[59, 130, 246], [228, 240, 243], [239, 68, 68]]
  const value = Math.max(-40, Math.min(40, celsius))
  const [start, end] = value <= 0 ? [stops[0], stops[1]] : [stops[1], stops[2]]
  const fraction = value <= 0 ? (value + 40) / 40 : value / 40
  return `rgb(${start.map((channel, index) => Math.round(channel + (end[index] - channel) * fraction)).join(', ')})`
}

// oxlint-disable-next-line react/only-export-components
export function temperatureOption(planet: SurveyPlanet): EChartsOption | null {
  const observations = planet.temperature
  if (!Array.isArray(observations) || observations.length === 0) return null
  const valid = observations.filter(d => d && months.includes(d.month) && isNumber(d.median))
  if (!valid.length) return null
  const values = valid.map(d => d.median)
  const min = Math.floor(Math.min(-40, ...values) / 20) * 20
  const max = Math.ceil(Math.max(40, ...values) / 20) * 20
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 80, right: 24, top: 36, bottom: 66 },
    xAxis: monthAxis,
    yAxis: { type: 'value', name: 'Temperature (°C)', nameLocation: 'end', nameRotate: 0, nameGap: 12, nameTextStyle: { align: 'left' }, min, max },
    series: [{
      type: 'bar', barMaxWidth: 24, silent: true,
      data: months.map(month => {
        const observation = valid.find(d => d.month === month)
        return observation ? { value: observation.median, itemStyle: { color: temperatureColor(observation.median) } } : null
      }),
    }],
  }
}

export default function TemperatureChart({ planet }: { planet: SurveyPlanet }) {
  const option = useMemo(() => temperatureOption(planet), [planet])
  const reference = planet.temperature_reference && planet.temperature_reference !== 'surface' ? ` · Reference: ${planet.temperature_reference}` : ''
  return <ChartPanel title="Surface Temperature" className="survey-temperature"
    subtitle={`Monthly median temperature${reference}`}>
    {option ? <>
      <div className="temperature-color-scale" aria-label="Temperature color scale: blue at minus 40 degrees Celsius or colder, neutral at zero, red at plus 40 or hotter">
        <span>≤ −40°C</span><span className="temperature-color-ramp" aria-hidden="true" /><span>≥ +40°C</span>
      </div>
      <ScientificChart option={option} label="24 monthly median temperatures as vertical bars in degrees Celsius; blue to red on a fixed minus 40 to plus 40 degree color scale" />
    </> : <MeasurementState />}
  </ChartPanel>
}
