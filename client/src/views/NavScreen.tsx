import navScreen from '../assets/nav-screen.png'
import './PlaceholderScreen.css'
import ScreenHeader from '../components/ScreenHeader'
import { useServerEvents } from '../services/eventContext'

export default function NavScreen() {
  const { planetLeaving } = useServerEvents()
  return (
    <main className={`nav-screen${planetLeaving ? ' planet-screen-leaving' : ''}`}>
      <ScreenHeader title="Navigation" subtitle="Flight console" />
      <div className="nav-screen-preview">
        <img src={navScreen} alt="Navigation screen placeholder" />
      </div>
    </main>
  )
}
