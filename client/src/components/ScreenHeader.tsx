import type { ReactNode } from 'react'
import logo from '../assets/mixi-astrobio.svg'
import './ScreenHeader.css'

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  image?: { src: string; alt: string }
  children?: ReactNode
}

export default function ScreenHeader({ title, subtitle, image, children }: ScreenHeaderProps) {
  return (
    <header className="screen-header">
      <div className="screen-header-brand">
        <img className="screen-header-logo" src={image?.src ?? logo} alt={image?.alt ?? 'Mixi Astrobio'} width={64} height={64} />
        <div>
          {subtitle && <p className="screen-header-subtitle">{subtitle}</p>}
          <h1 className="screen-header-title">{title}</h1>
        </div>
      </div>
      {children && <div className="screen-header-actions">{children}</div>}
    </header>
  )
}
