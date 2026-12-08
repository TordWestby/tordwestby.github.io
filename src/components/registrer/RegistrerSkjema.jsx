import { useState } from 'react'
import { registrer, GRENSER } from '../../services/api.js'
import {
  sjekkBrukernavn,
  sjekkNavn,
  sjekkEpost,
  sjekkNyttPassord,
} from '../../services/validering.js'

const TOMT_SKJEMA = {
  kode: '',
  brukernavn: '',
  navn: '',
  epost: '',
  passord: '',
  gjenta: '',
}

function RegistrerSkjema({ onInnlogget }) {
  const [verdier, setVerdier] = useState(TOMT_SKJEMA)
  const [feil, setFeil] = useState('')
  const [laster, setLaster] = useState(false)

  function endre(felt) {
    return (e) => setVerdier((v) => ({ ...v, [felt]: e.target.value }))
  }

  function finnFeil() {
    if (!verdier.kode.trim()) return 'Skriv inn invitasjonskoden.'
    return (
      sjekkBrukernavn(verdier.brukernavn) ||
      sjekkNavn(verdier.navn) ||
      sjekkEpost(verdier.epost) ||
      sjekkNyttPassord(verdier.passord, verdier.gjenta)
    )
  }

  async function handterInnsending(e) {
    e.preventDefault()
    if (laster) return

    const valideringsfeil = finnFeil()
    if (valideringsfeil) {
      setFeil(valideringsfeil)
      return
    }

    setFeil('')
    setLaster(true)
    try {
      const resultat = await registrer(verdier)
      if (resultat.ok) {
        setVerdier(TOMT_SKJEMA)
        onInnlogget(resultat.token)
      } else {
        setFeil(resultat.feil)
        setVerdier((v) => ({ ...v, passord: '', gjenta: '' }))
      }
    } catch (err) {
      setFeil(err.message || 'Noe gikk galt. Prøv igjen.')
    } finally {
      setLaster(false)
    }
  }

  const altFylt = Object.values(verdier).every((v) => v.trim() !== '')

  return (
    <form className="login-skjema" onSubmit={handterInnsending} noValidate>
      <label htmlFor="reg-kode">Invitasjonskode</label>
      <input
        id="reg-kode"
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck="false"
        maxLength={GRENSER.kodeMaks}
        value={verdier.kode}
        onChange={endre('kode')}
        required
      />

      <label htmlFor="reg-brukernavn">Brukernavn</label>
      <input
        id="reg-brukernavn"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck="false"
        maxLength={GRENSER.brukernavnMaks}
        value={verdier.brukernavn}
        onChange={endre('brukernavn')}
        required
      />
      <p className="login-hint">3–32 tegn: a–z, tall og _</p>

      <label htmlFor="reg-navn">Navn</label>
      <input
        id="reg-navn"
        type="text"
        autoComplete="name"
        maxLength={GRENSER.navnMaks}
        value={verdier.navn}
        onChange={endre('navn')}
        required
      />

      <label htmlFor="reg-epost">E-post</label>
      <input
        id="reg-epost"
        type="email"
        autoComplete="email"
        maxLength={GRENSER.epostMaks}
        value={verdier.epost}
        onChange={endre('epost')}
        required
      />

      <label htmlFor="reg-passord">Passord</label>
      <input
        id="reg-passord"
        type="password"
        autoComplete="new-password"
        maxLength={GRENSER.passordMaks}
        value={verdier.passord}
        onChange={endre('passord')}
        required
      />
      <p className="login-hint">Minst {GRENSER.passordMin} tegn</p>

      <label htmlFor="reg-gjenta">Gjenta passord</label>
      <input
        id="reg-gjenta"
        type="password"
        autoComplete="new-password"
        maxLength={GRENSER.passordMaks}
        value={verdier.gjenta}
        onChange={endre('gjenta')}
        required
      />

      {feil && <p className="login-feil" role="alert">{feil}</p>}

      <button type="submit" disabled={laster || !altFylt}>
        {laster ? 'Lager bruker …' : 'Lag bruker'}
      </button>
    </form>
  )
}

export default RegistrerSkjema
