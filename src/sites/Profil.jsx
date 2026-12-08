import { useEffect, useState } from 'react'
import { hentProfil } from '../services/api.js'
import ProfilTopp from '../components/profil/ProfilTopp.jsx'
import ProfilSkjema from '../components/profil/ProfilSkjema.jsx'
import PassordSkjema from '../components/profil/PassordSkjema.jsx'
import '../css/Profil.css'

function Profil({ token, onUtlogget }) {
  const [profil, setProfil] = useState(null)
  const [status, setStatus] = useState('laster')

  useEffect(() => {
    let avbrutt = false
    hentProfil(token)
      .then((resultat) => {
        if (avbrutt) return
        if (resultat.utlogget) {
          onUtlogget()
          return
        }
        setProfil(resultat.profil)
        setStatus(resultat.ok ? 'klar' : 'feil')
      })
      .catch(() => !avbrutt && setStatus('feil'))
    return () => {
      avbrutt = true
    }
  }, [token, onUtlogget])

  return (
    <main className="profil-side">
      {status === 'laster' && <p className="profil-status">Laster profil …</p>}
      {status === 'feil' && <p className="profil-status">Klarte ikke å hente profilen.</p>}
      {status === 'klar' && profil && (
        <>
          <ProfilTopp profil={profil} />
          <ProfilSkjema
            token={token}
            profil={profil}
            onLagret={(endringer) => setProfil((p) => ({ ...p, ...endringer }))}
            onUtlogget={onUtlogget}
          />
          <PassordSkjema token={token} onUtlogget={onUtlogget} />
        </>
      )}
    </main>
  )
}

export default Profil
