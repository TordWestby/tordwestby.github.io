import { useState } from 'react'
import { byttPassord, GRENSER } from '../../services/api.js'
import { sjekkNyttPassord } from '../../services/validering.js'

function PassordSkjema({ token, onUtlogget }) {
  const [naavaerende, setNaavaerende] = useState('')
  const [nytt, setNytt] = useState('')
  const [gjenta, setGjenta] = useState('')
  const [melding, setMelding] = useState({ type: '', tekst: '' })
  const [laster, setLaster] = useState(false)

  async function handterInnsending(e) {
    e.preventDefault()
    if (laster) return

    const feil = sjekkNyttPassord(nytt, gjenta)
    if (feil) {
      setMelding({ type: 'feil', tekst: feil })
      return
    }
    if (nytt === naavaerende) {
      setMelding({ type: 'feil', tekst: 'Det nye passordet må være forskjellig fra det gamle.' })
      return
    }

    setMelding({ type: '', tekst: '' })
    setLaster(true)
    try {
      const resultat = await byttPassord(token, naavaerende, nytt)
      if (resultat.utlogget) {
        onUtlogget()
        return
      }
      if (resultat.ok) {
        setMelding({ type: 'ok', tekst: 'Passordet er byttet. Andre innlogginger er logget ut.' })
        setNytt('')
        setGjenta('')
      } else {
        setMelding({ type: 'feil', tekst: resultat.feil })
      }
    } catch (err) {
      setMelding({ type: 'feil', tekst: err.message || 'Noe gikk galt. Prøv igjen.' })
    } finally {
      setNaavaerende('')
      setLaster(false)
    }
  }

  return (
    <section className="profil-kort">
      <h2>Bytt passord</h2>
      <form className="profil-skjema" onSubmit={handterInnsending} noValidate>
        <label htmlFor="passord-naa">Nåværende passord</label>
        <input
          id="passord-naa"
          type="password"
          autoComplete="current-password"
          maxLength={GRENSER.passordMaks}
          value={naavaerende}
          onChange={(e) => setNaavaerende(e.target.value)}
        />

        <div className="profil-rad">
          <div>
            <label htmlFor="passord-nytt">Nytt passord</label>
            <input
              id="passord-nytt"
              type="password"
              autoComplete="new-password"
              maxLength={GRENSER.passordMaks}
              value={nytt}
              onChange={(e) => setNytt(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="passord-gjenta">Gjenta nytt passord</label>
            <input
              id="passord-gjenta"
              type="password"
              autoComplete="new-password"
              maxLength={GRENSER.passordMaks}
              value={gjenta}
              onChange={(e) => setGjenta(e.target.value)}
            />
          </div>
        </div>
        <p className="profil-hint">Minst {GRENSER.passordMin} tegn.</p>

        <div className="profil-handlinger">
          {melding.tekst && (
            <p className={`profil-melding ${melding.type}`} role={melding.type === 'feil' ? 'alert' : 'status'}>
              {melding.tekst}
            </p>
          )}
          <button type="submit" disabled={laster || !naavaerende || !nytt || !gjenta}>
            {laster ? 'Bytter …' : 'Bytt passord'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default PassordSkjema
