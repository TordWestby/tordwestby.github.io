import { useCallback, useEffect, useRef, useState } from 'react'
import { hentToken, loggUt } from './services/api.js'
import { useRute, gaaTil, RUTER, OFFENTLIGE_RUTER } from './services/ruter.js'
import Sideoppsett from './components/felles/Sideoppsett.jsx'
import Login from './sites/Login.jsx'
import Registrer from './sites/Registrer.jsx'
import Hovedside from './sites/Hovedside.jsx'
import Profil from './sites/Profil.jsx'

// App binder sidene sammen: uten gyldig sesjon vises bare
// innlogging og registrering. Navbar og footer ligger rundt alt.
function App() {
  const [token, setToken] = useState(() => hentToken())
  const rute = useRute()
  const innlogget = Boolean(token)

  // Siste token i en ref, så utloggingsfunksjonen kan være stabil
  const tokenRef = useRef(token)
  useEffect(() => {
    tokenRef.current = token
  }, [token])

  const handterUtlogging = useCallback(async () => {
    const gammeltToken = tokenRef.current
    setToken(null)
    gaaTil(RUTER.loggInn)
    if (gammeltToken) await loggUt(gammeltToken)
  }, [])

  const handterInnlogget = useCallback((nyttToken) => {
    setToken(nyttToken)
  }, [])

  // Innlogget bruker på innloggings-/registreringssiden sendes til forsiden
  useEffect(() => {
    if (innlogget && OFFENTLIGE_RUTER.includes(rute)) gaaTil(RUTER.hjem)
  }, [innlogget, rute])

  let side
  if (!innlogget) {
    side =
      rute === RUTER.registrer ? (
        <Registrer onInnlogget={handterInnlogget} />
      ) : (
        <Login onInnlogget={handterInnlogget} />
      )
  } else if (rute === RUTER.profil) {
    side = <Profil token={token} onUtlogget={handterUtlogging} />
  } else {
    side = <Hovedside token={token} onUtlogget={handterUtlogging} />
  }

  // Når man ikke er innlogget vises Login for alle andre adresser
  const aktivRute = !innlogget && rute !== RUTER.registrer ? RUTER.loggInn : rute

  return (
    <Sideoppsett innlogget={innlogget} rute={aktivRute} onUtlogget={handterUtlogging}>
      {side}
    </Sideoppsett>
  )
}

export default App
