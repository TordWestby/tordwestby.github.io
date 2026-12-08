import { useState } from 'react'
import { loggInn, GRENSER } from '../../services/api.js'

function LoginSkjema({ onInnlogget }) {
  const [brukernavn, setBrukernavn] = useState('')
  const [passord, setPassord] = useState('')
  const [feil, setFeil] = useState('')
  const [laster, setLaster] = useState(false)

  async function handterInnsending(e) {
    e.preventDefault()
    if (laster) return
    setFeil('')
    setLaster(true)
    try {
      const resultat = await loggInn(brukernavn, passord)
      if (resultat.ok) {
        setPassord('')
        onInnlogget(resultat.token)
      } else {
        setFeil(resultat.feil)
        setPassord('')
      }
    } catch (err) {
      setFeil(err.message || 'Noe gikk galt. Prøv igjen.')
    } finally {
      setLaster(false)
    }
  }

  return (
    <form className="login-skjema" onSubmit={handterInnsending} noValidate>
      <label htmlFor="brukernavn">Brukernavn</label>
      <input
        id="brukernavn"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck="false"
        maxLength={GRENSER.brukernavnMaks}
        value={brukernavn}
        onChange={(e) => setBrukernavn(e.target.value)}
        required
      />

      <label htmlFor="passord">Passord</label>
      <input
        id="passord"
        type="password"
        autoComplete="current-password"
        maxLength={GRENSER.passordMaks}
        value={passord}
        onChange={(e) => setPassord(e.target.value)}
        required
      />

      {feil && <p className="login-feil" role="alert">{feil}</p>}

      <button type="submit" disabled={laster || !brukernavn || !passord}>
        {laster ? 'Logger inn …' : 'Logg inn'}
      </button>
    </form>
  )
}

export default LoginSkjema
