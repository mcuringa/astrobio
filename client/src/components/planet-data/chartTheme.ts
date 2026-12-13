import type { EChartsOption } from 'echarts'

export const chartColors = { text: '#e4f0f3', muted: '#b0c5ce', grid: '#263b47', accent: '#83cbd4', median: '#f6dc9c' }
export const chartTheme = {
  color: [chartColors.accent],
  backgroundColor: 'transparent',
  textStyle: { fontFamily: 'Rajdhani, sans-serif', fontSize: 18, color: chartColors.text },
  categoryAxis: {
    nameMoveOverlap: false,
    axisLine: { lineStyle: { color: chartColors.grid } },
    axisTick: { show: false },
    axisLabel: { color: chartColors.muted, fontSize: 18 },
    nameTextStyle: { color: chartColors.muted, fontSize: 18 },
  },
  valueAxis: {
    nameMoveOverlap: false,
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: chartColors.muted, fontSize: 18 },
    nameTextStyle: { color: chartColors.muted, fontSize: 18 },
    splitLine: { lineStyle: { color: chartColors.grid, width: 1 } },
  },
}

export const baseOption: EChartsOption = {
  animation: false,
  textStyle: chartTheme.textStyle,
  grid: { outerBoundsMode: 'none', left: 80, right: 24, top: 18, bottom: 66 },
}

export const months = Array.from({ length: 24 }, (_, index) => index - 24)
export const monthAxis = {
  type: 'category' as const,
  data: months.map(String),
  name: 'Earth-months before present',
  nameLocation: 'middle' as const,
  nameGap: 38,
  axisLabel: { interval: 0, fontSize: 18 },
}
