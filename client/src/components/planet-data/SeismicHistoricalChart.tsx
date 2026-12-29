import { useMemo } from 'react'
import type { EChartsOption } from 'echarts'
import ChartPanel, { MeasurementState } from './ChartPanel'
import ScientificChart from './ScientificChart'
import { baseOption } from './chartTheme'
import { magnitudeBands } from './seismicColors'
import { isGasGiant, isNumber, type SurveyPlanet } from './types'

// Export the option builder for scientific-data contract checks.
// oxlint-disable-next-line react/only-export-components
export function seismicHistoricalOption(planet: SurveyPlanet): EChartsOption | null {
  if (!Array.isArray(planet.seismic_events)) return null
  const data = planet.seismic_events.filter(d => d && isNumber(d.year) && isNumber(d.magnitude))
    .map(d => [d.year, d.magnitude])
  let minYear = -100, maxYear = 0, minMagnitude = 6, maxMagnitude = 10
  for (const [year, magnitude] of data) {
    minYear = Math.min(minYear, Math.floor(year))
    maxYear = Math.max(maxYear, Math.ceil(year))
    minMagnitude = Math.min(minMagnitude, Math.floor(magnitude))
    maxMagnitude = Math.max(maxMagnitude, Math.ceil(magnitude))
  }
  return {
    ...baseOption,
    grid: { outerBoundsMode: 'none', left: 70, right: 26, top: 36, bottom: 66 },
    visualMap: { type: 'piecewise', show: false, dimension: 1, seriesIndex: 0,
      pieces: magnitudeBands.map(band => ({ gte: band.min, ...(band.max === undefined ? {} : { lt: band.max }), color: band.color })) },
    xAxis: { type: 'value', min: minYear, max: maxYear, interval: 20, name: 'Earth-years before present', nameLocation: 'middle', nameGap: 38 },
    yAxis: { type: 'value', axisLine: { onZero: false }, name: 'Seismic magnitude', nameLocation: 'end', nameRotate: 0, nameGap: 12, nameTextStyle: { align: 'left' }, min: minMagnitude, max: maxMagnitude },
    series: [{ type: 'scatter', data, symbolSize: value => 4 + Math.max(0, Math.min(4, Number(value[1]) - 6)) * 2, silent: true, progressive: 5000,
      itemStyle: { opacity: 0.8 } }],
  }
}

export default function SeismicHistoricalChart({ planet }: { planet: SurveyPlanet }) {
  const option = useMemo(() => seismicHistoricalOption(planet), [planet])
  return <ChartPanel title="Historical Seismic Activity" subtitle={`M ≥ 6.0${planet.seismic_events?.length === 0 ? ' · No events recorded' : ''}`} className="survey-history">
    {option ? <>
      <ul className="seismic-magnitude-key" aria-label="Seismic magnitude colors">
        {magnitudeBands.map(band => <li key={band.min}><span style={{ backgroundColor: band.color }} aria-hidden="true" />{band.label}</li>)}
      </ul>
      <ScientificChart option={option} label="Individual seismic events over the past 100 Earth-years; stronger events have larger dots, colored gold for magnitude 6, orange for 7, red for 8, and purple for 9 or greater" />
    </> :
      <MeasurementState>{isGasGiant(planet) ? 'Not applicable.' : 'Data unavailable.'}</MeasurementState>}
  </ChartPanel>
}
