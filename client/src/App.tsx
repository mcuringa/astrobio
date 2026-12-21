import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { EventProvider } from './services/EventProvider'
import Admin from './views/Admin'
import LockScreen from './views/LockScreen'
import PlanetData from './views/PlanetData'
import NavScreen from './views/NavScreen'
import ShipStatus from './views/ShipStatus'
import Engine from './views/Engine'
import PlanetDB from './views/PlanetDB'
import ScreenHeader from './components/ScreenHeader'
import { SpeechProvider, SpeechControls, Speech } from './services/SpeechProvider'

export default function App() {
  return (
    <BrowserRouter>
      <EventProvider>
      <SpeechProvider>
      <Routes>
        <Route
          path="/"
          element={
            <main className="screen-selection">
              <ScreenHeader title="Astrobio" subtitle="Mission console" />
              <p>Choose a screen to open.</p>
              <SpeechControls />
              <nav
                aria-label="Screen selection"
                style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 24 }}
              >
                <Link to="/planet-db" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  PlanetDB
                </Link>
                <Link to="/admin" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  Admin
                </Link>
                <Link to="/lockscreen" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  LockScreen
                </Link>
                <Link to="/planet-data" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  Planet Data
                </Link>
                <Link to="/ship-status" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  Ship Status
                </Link>
                <Link to="/engine" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  Engine
                </Link>
                <Link to="/nav" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>
                  Nav Screen
                </Link>
                <Link to="/speech" style={{ padding: '12px 24px', color: 'var(--accent)', border: '1px solid currentColor', borderRadius: 8 }}>Speech</Link>
              </nav>
            </main>
          }
        />
        <Route path="/admin" element={<Admin />} />
        <Route path="/planet-db" element={<PlanetDB />} />
        <Route path="/lockscreen" element={<LockScreen />} />
        <Route path="/planet-data" element={<PlanetData />} />
        <Route path="/ship-status" element={<ShipStatus />} />
        <Route path="/engine" element={<Engine />} />
        <Route path="/nav" element={<NavScreen />} />
        <Route path="/speech" element={<Speech />} />
        <Route path="*" element={<LockScreen />} />
      </Routes>
      </SpeechProvider>
      </EventProvider>
    </BrowserRouter>
  )
}
