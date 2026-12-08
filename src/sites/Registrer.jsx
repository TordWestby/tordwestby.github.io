import RegistrerSkjema from '../components/registrer/RegistrerSkjema.jsx'
import { RUTER, lenke } from '../services/ruter.js'
import '../css/Login.css'
import '../css/Registrer.css'

// Registreringssiden bruker samme kort-utseende som innloggingen.
function Registrer({ onInnlogget }) {
  return (
    <main className="login-side">
      <div className="login-kort registrer-kort">
        <p className="login-logo">westby<span>.tech</span></p>
        <h1>Lag bruker</h1>
        <p className="login-undertekst">Du trenger en invitasjonskode for å registrere deg.</p>
        <RegistrerSkjema onInnlogget={onInnlogget} />
        <p className="login-bytt">
          Har du allerede en bruker? <a href={lenke(RUTER.loggInn)}>Logg inn</a>
        </p>
      </div>
    </main>
  )
}

export default Registrer
