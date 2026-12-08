import { useState } from 'react'
import { oppdaterProfil, GRENSER } from '../../services/api.js'
import { sjekkNavn, sjekkEpost, sjekkBio } from '../../services/validering.js'

function ProfilSkjema({ token, profil, onLagret, onUtlogget }) {
  const [navn, setNavn] = useState(profil.display_name ?? '')
  const [epost, setEpost] = useState(profil.email ?? '')
  const [bio, setBio] = useState(profil.bio ?? '')
  const [melding, setMelding] = useState({ type: '', tekst: '' })
  const [laster, setLaster] = useState(false)

  const endret =
    navn.trim() !== (profil.display_name ?? '') ||
    epost.trim().toLowerCase() !== (profil.email ?? '') ||
    bio.trim() !== (profil.bio ?? '')

  async function handterInnsending(e) {
    e.preventDefault()
    if (laster || !endret) return

    const feil = sjekkNavn(navn) || sjekkEpost(epost) || sjekkBio(bio)
    if (feil) {
      setMelding({ type: 'feil', tekst: feil })
      return
    }

    setMelding({ type: '', tekst: '' })
    setLaster(true)
    try {
      const resultat = await oppdaterProfil(token, { navn, epost, bio })
      if (resultat.utlogget) {
        onUtlogget()
        return
      }
      if (resultat.ok) {
        const lagret = {
          display_name: navn.trim(),
          email: epost.trim().toLowerCase(),
          bio: bio.trim(),
        }
        setNavn(lagret.display_name)
        setEpost(lagret.email)
        setBio(lagret.bio)
        onLagret(lagret)
        setMelding({ type: 'ok', tekst: 'Profilen er lagret.' })
      } else {
        setMelding({ type: 'feil', tekst: resultat.feil })
      }
    } catch (err) {
      setMelding({ type: 'feil', tekst: err.message || 'Noe gikk galt. Prøv igjen.' })
    } finally {
      setLaster(false)
    }
  }

  return (
    <section className="profil-kort">
      <h2>Profilinformasjon</h2>
      <form className="profil-skjema" onSubmit={handterInnsending} noValidate>
        <label htmlFor="profil-brukernavn">Brukernavn</label>
        <input id="profil-brukernavn" type="text" value={profil.username} disabled />
        <p className="profil-hint">Brukernavnet brukes til innlogging og kan ikke endres.</p>

        <div className="profil-rad">
          <div>
            <label htmlFor="profil-navn">Navn</label>
            <input
              id="profil-navn"
              type="text"
              autoComplete="name"
              maxLength={GRENSER.navnMaks}
              value={navn}
              onChange={(e) => setNavn(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="profil-epost">E-post</label>
            <input
              id="profil-epost"
              type="email"
              autoComplete="email"
              maxLength={GRENSER.epostMaks}
              value={epost}
              onChange={(e) => setEpost(e.target.value)}
            />
          </div>
        </div>

        <label htmlFor="profil-bio">Biografi</label>
        <textarea
          id="profil-bio"
          rows={5}
          maxLength={GRENSER.bioMaks}
          placeholder="Fortell litt om deg selv …"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
        <p className="profil-hint profil-teller">
          {bio.length} / {GRENSER.bioMaks}
        </p>

        <div className="profil-handlinger">
          {melding.tekst && (
            <p className={`profil-melding ${melding.type}`} role={melding.type === 'feil' ? 'alert' : 'status'}>
              {melding.tekst}
            </p>
          )}
          <button type="submit" disabled={laster || !endret}>
            {laster ? 'Lagrer …' : 'Lagre endringer'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default ProfilSkjema
