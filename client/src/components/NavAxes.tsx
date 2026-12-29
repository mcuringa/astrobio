import ship from '../assets/img/ship.svg'
import type { ShipStatus } from '../services/eventContext'

const angle = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', maximumFractionDigits: 2 })

function Axis({ rotation, length }: { rotation: number; length: number }) {
  return <g transform={`rotate(${rotation})`}>
    <line x1={-length} x2="0" stroke="currentColor" strokeDasharray="5 9" strokeWidth="2" opacity=".4" />
    <line x2={length - 15} stroke="currentColor" strokeWidth="4" />
    <path d="M0 0L-23 -10L-19 0L-23 10Z" transform={`translate(${length})`} fill="currentColor" />
  </g>
}

export default function NavAxes({ shipStatus }: { shipStatus: ShipStatus }) {
  const pitch = `${angle.format(shipStatus.pitch)}°`
  const yaw = `${angle.format(shipStatus.yaw)}°`
  const distance = `${shipStatus.distance.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`

  return <svg className="nav-axes" viewBox="0 0 1100 680" role="img"
    aria-label={`Ship controls. X distance ${distance}, Y pitch ${pitch}, Z yaw ${yaw}`}>
    <defs>
      <pattern id="nav-grid" width="124.708" height="72" patternUnits="userSpaceOnUse">
        <path d="M0 0L124.708 72M0 72L124.708 0" fill="none" stroke="#284758" strokeWidth="1" />
      </pattern>
      <radialGradient id="nav-hull">
        <stop offset=".62" stopColor="#0b1c29" />
        <stop offset="1" stopColor="#0b1c29" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g transform="translate(550 320)">
      <rect x="-1600" y="-1100" width="3200" height="2200" fill="url(#nav-grid)" opacity=".52" />
      <g fill="none" stroke="#375867" strokeWidth="1.5">
        <ellipse rx="365" ry="182.5" strokeDasharray="6 7" />
        <ellipse rx="290" ry="145" />
      </g>
      <g className="nav-x"><Axis rotation={30} length={452} /></g>
      <g className="nav-y"><Axis rotation={-90} length={280} /></g>
      <g className="nav-z"><Axis rotation={150} length={452} /></g>
      <ellipse rx="273" ry="191" fill="url(#nav-hull)" />
      <image href={ship} x="-184" y="-132" width="368" height="264" />
    </g>
    <g className="nav-axis-label">
      <text className="nav-x" x="941" y="594">X · Distance</text>
      <text className="nav-y" x="587" y="71" textAnchor="start">Y · Pitch</text>
      <text className="nav-z" x="159" y="594">Z · Yaw</text>
    </g>
    <g className="nav-axis-value">
      <text x="941" y="647">{distance}</text>
      <text x="587" y="124" textAnchor="start">{pitch}</text>
      <text x="159" y="647">{yaw}</text>
    </g>
  </svg>
}
