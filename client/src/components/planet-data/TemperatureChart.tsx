import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, monthAxis } from './chartTheme'
import { isNumber, type SurveyPlanet } from './types'

const temperatureMonths = Array.from({ length: 12 }, (_, index) => index - 12)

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
  const valid = observations.filter(d => d && temperatureMonths.includes(d.month) && isNumber(d.median))
  if (!valid.length) return null
  const values = valid.map(d => d.median)
  const min = Math.floor(Math.min(-40, ...values) / 20) * 20
  const max = Math.ceil(Math.max(40, ...values) / 20) * 20
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 80, right: 24, top: 36, bottom: 66 },
    xAxis: { ...monthAxis, data: temperatureMonths.map(String) },
    yAxis: { type: 'value', name: 'Temperature (°C)', nameLocation: 'end', nameRotate: 0, nameGap: 12, nameTextStyle: { align: 'left' }, min, max,
      axisLabel: { formatter: (value: number) => value === 0 ? '' : String(value) } },
    series: [{
      type: 'bar', barMaxWidth: 24, silent: true,
      markLine: {
        silent: true, symbol: 'none',
        lineStyle: { color: '#f6dc9c', width: 3, type: 'solid' },
        label: { show: true, formatter: '0°C', position: 'start', distance: 10,
          color: '#f6dc9c', fontSize: 22, fontWeight: 'bold',
          backgroundColor: '#0d1822', padding: [2, 4] },
        data: [{ yAxis: 0 }],
      },
      data: temperatureMonths.map(month => {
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
    subtitle={`Monthly median temperature · Previous 12 months${reference}`}>
    {option ? <>
      <div className="temperature-color-scale" aria-label="Temperature color scale: blue at minus 40 degrees Celsius or colder, neutral at zero, red at plus 40 or hotter">
        <span>≤ −40°C</span><span className="temperature-color-ramp" aria-hidden="true" /><span>≥ +40°C</span>
      </div>
      <ScientificChart option={option} label="12 monthly median temperatures as vertical bars in degrees Celsius; blue to red on a fixed minus 40 to plus 40 degree color scale, with a bold zero-degree reference line" />
    </> : <MeasurementState />}
  </ChartPanel>
}
