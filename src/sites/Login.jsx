import LoginSkjema from '../components/login/LoginSkjema.jsx'
import '../css/Login.css'

function Login({ onInnlogget }) {
  return (
    <main className="login-side">
      <div className="login-kort">
        <p className="login-logo">westby<span>.tech</span></p>
        <h1>Logg inn</h1>
        <p className="login-undertekst">Denne siden er privat.</p>
        <LoginSkjema onInnlogget={onInnlogget} />
      </div>
    </main>
  )
}

export default Login
