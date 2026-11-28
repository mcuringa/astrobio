import mixiAstrobio from '../assets/mixi-astrobio.svg'
import './LockScreen.css'

export default function LockScreen() {
  return (
    <main className="lock-screen">
      <img src={mixiAstrobio} alt="Mixi Astrobio" />
    </main>
  )
}
