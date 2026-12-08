import LoginSkjema from '../components/login/LoginSkjema.jsx'
import { RUTER, lenke } from '../services/ruter.js'
import '../css/Login.css'

function Login({ onInnlogget }) {
  return (
    <main className="login-side">
      <div className="login-kort">
        <p className="login-logo">westby<span>.tech</span></p>
        <h1>Logg inn</h1>
        <p className="login-undertekst">Denne siden er privat.</p>
        <LoginSkjema onInnlogget={onInnlogget} />
        <p className="login-bytt">
          Har du fått en invitasjonskode? <a href={lenke(RUTER.registrer)}>Registrer deg</a>
        </p>
      </div>
    </main>
  )
}

export default Login
