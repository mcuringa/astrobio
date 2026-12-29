import { useEffect, useRef } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { BarChart, BoxplotChart, LineChart, ScatterChart } from 'echarts/charts'
import { GridComponent, MarkLineComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import { chartTheme } from './chartTheme'

echarts.use([BarChart, BoxplotChart, LineChart, ScatterChart, GridComponent, MarkLineComponent, VisualMapComponent, CanvasRenderer])
const canvasOptions = { renderer: 'canvas' as const }
const chartStyle = { height: '100%', width: '100%' }

export default function ScientificChart({ option, label }: { option: EChartsOption; label: string }) {
  const chart = useRef<ReactEChartsCore>(null)
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let disposed = false
    const resize = () => {
      if (!disposed && container.current) chart.current?.getEchartsInstance()?.resize({
        width: container.current.clientWidth, height: container.current.clientHeight,
      })
    }
    const observer = new ResizeObserver(resize)
    if (container.current) observer.observe(container.current)
    // ECharts measures Canvas text itself; redraw after the local font loads.
    document.fonts.ready.then(() => {
      if (!disposed) {
        resize()
        chart.current?.getEchartsInstance()?.setOption(option, { notMerge: true })
      }
    })
    return () => { disposed = true; observer.disconnect() }
  }, [option])
  return <div ref={container} className="survey-chart" role="img" aria-label={label}>
    <ReactEChartsCore ref={chart} echarts={echarts} option={option} theme={chartTheme}
      notMerge opts={canvasOptions} style={chartStyle} />
  </div>
}
