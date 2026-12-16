import { useEffect, useState } from 'react'
import ScreenHeader from '../components/ScreenHeader'
import { useServerEvents } from '../services/eventContext'
import { orderedSystemRows } from '../services/shipSystems'
import './ShipStatus.css'

export default function ShipStatus() {
  const { systems, clock } = useServerEvents()
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 200)
    return () => clearInterval(timer)
  }, [])
  const remaining = clock ? Math.max(0, Math.ceil(clock.time_remaining -
    (clock.running ? Math.max(0, now - clock.received) / 1000 : 0))) : null
  const countdown = remaining === null ? '—:—' :
    `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`

  return <main className="ship-status-screen">
    <ScreenHeader title="Ship Status" subtitle="Astrobio / Operational overview">
      <div className="ship-status-reserves">
        <p id="reserves-label">Remaining O₂ Reserves</p>
        <output aria-labelledby="reserves-label" className={remaining === 0 ? 'reserves-expired' : undefined}>{countdown}</output>
      </div>
    </ScreenHeader>
    <table className="ship-status-table" aria-label="Ship systems">
      <thead><tr><th scope="col">System</th><th scope="col">Status</th></tr></thead>
      <tbody>{orderedSystemRows(systems).map(([id, label]) => {
        const status = systems?.[id]
        return <tr key={id} className={status ? `status-${status.toLowerCase()}` : undefined}>
          <th scope="row">{label}</th>
          <td className="system-status"><span className="system-status-label">{status ?? '—'}</span></td>
        </tr>
      })}</tbody>
    </table>
  </main>
}
