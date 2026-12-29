import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption, monthAxis, months } from './chartTheme'
import { monthlySeismicColors, monthlySeismicMax } from './seismicColors'
import { isGasGiant, isNumber, type SurveyPlanet } from './types'

// Export the option builder for scientific-data contract checks.
// oxlint-disable-next-line react/only-export-components
export function seismicMonthlyOption(planet: SurveyPlanet): EChartsOption | null {
  if (!Array.isArray(planet.seismic_monthly) || planet.seismic_monthly.length === 0) return null
  const observations = planet.seismic_monthly
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 90, right: 28, top: 36, bottom: 66 },
    visualMap: { type: 'continuous', show: false, min: 0, max: monthlySeismicMax,
      dimension: 1, seriesIndex: 0, inRange: { color: monthlySeismicColors },
      outOfRange: { color: [monthlySeismicColors[2]] } },
    xAxis: { ...monthAxis, boundaryGap: false },
    yAxis: { type: 'value', min: 0, minInterval: 1, name: 'Number of seismic events', nameLocation: 'end', nameRotate: 0, nameGap: 12, nameTextStyle: { align: 'left' } },
    series: [{ type: 'line', smooth: false, connectNulls: false, symbolSize: 7, silent: true,
      lineStyle: { width: 2 },
      areaStyle: { color: monthlySeismicColors[0], opacity: 0.1 },
      data: months.map(month => {
        const observation = observations.find(d => d?.month === month)
        return isNumber(observation?.count) ? observation.count : null
      }) }],
  }
}

export default function SeismicMonthlyChart({ planet }: { planet: SurveyPlanet }) {
  const option = useMemo(() => seismicMonthlyOption(planet), [planet])
  const missing = !planet.seismic_monthly
  return <ChartPanel title="Recent Seismic Activity" subtitle="M ≥ 4.0" className="survey-recent">
    {option ? <>
      <div className="seismic-count-key" aria-label="Monthly event color scale: teal at zero, gold at 800, orange at 1600 or more">
        <span>Events/month</span><span>0</span><span className="seismic-count-ramp" style={{ background: `linear-gradient(to right, ${monthlySeismicColors.join(', ')})` }} aria-hidden="true" /><span>1,600+</span>
      </div>
      <ScientificChart option={option} label="Monthly number of seismic events of magnitude 4 or greater; teal to orange indicates increasing counts on a fixed zero to 1600 scale" />
    </> :
      <MeasurementState>{missing && isGasGiant(planet) ? 'Not applicable.' : 'Data unavailable.'}</MeasurementState>}
  </ChartPanel>
}
