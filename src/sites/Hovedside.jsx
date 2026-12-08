import { useEffect, useState } from 'react'
import { hentInnhold } from '../services/api.js'
import Toppmeny from '../components/hovedside/Toppmeny.jsx'
import Intro from '../components/hovedside/Intro.jsx'
import '../css/Hovedside.css'

// Teksten på forsiden hentes fra databasen etter innlogging,
// så den ligger ikke i det offentlige repoet.
function Hovedside({ token, onUtlogget }) {
  const [innhold, setInnhold] = useState(null)
  const [status, setStatus] = useState('laster')

  useEffect(() => {
    let avbrutt = false
    hentInnhold(token, 'hovedside')
      .then((resultat) => {
        if (avbrutt) return
        if (resultat.utlogget) {
          onUtlogget()
          return
        }
        setInnhold(resultat.innhold)
        setStatus(resultat.ok ? 'klar' : 'feil')
      })
      .catch(() => !avbrutt && setStatus('feil'))
    return () => {
      avbrutt = true
    }
  }, [token, onUtlogget])

  return (
    <div className="hovedside">
      <Toppmeny onUtlogget={onUtlogget} />
      <main className="hovedside-innhold">
        {status === 'laster' && <p className="hovedside-status">Laster …</p>}
        {status === 'feil' && <p className="hovedside-status">Klarte ikke å hente innholdet.</p>}
        {status === 'klar' && <Intro innhold={innhold} />}
      </main>
    </div>
  )
}

export default Hovedside
