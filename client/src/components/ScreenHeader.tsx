import type { ReactNode } from 'react'
import logo from '../assets/mixi-astrobio.svg'
import './ScreenHeader.css'

interface ScreenHeaderProps {
  title: string
  subtitle: string
  children?: ReactNode
}

export default function ScreenHeader({ title, subtitle, children }: ScreenHeaderProps) {
  return (
    <header className="screen-header">
      <div className="screen-header-brand">
        <img className="screen-header-logo" src={logo} alt="Mixi Astrobio" width={64} height={64} />
        <div>
          <p className="screen-header-subtitle">{subtitle}</p>
          <h1 className="screen-header-title">{title}</h1>
        </div>
      </div>
      {children && <div className="screen-header-actions">{children}</div>}
    </header>
  )
}
