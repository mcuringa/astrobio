import type { ReactNode } from 'react'

export default function ChartPanel({ title, subtitle, className = '', children }: {
  title: string
  subtitle?: string
  className?: string
  children: ReactNode
}) {
  return <section className={`survey-panel ${className}`} aria-label={title}>
    <header className="survey-panel-heading">
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </header>
    {children}
  </section>
}

export function MeasurementState({ children = 'Data unavailable.' }: { children?: ReactNode }) {
  return <p className="survey-measurement-state">{children}</p>
}
