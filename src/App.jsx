import { useState } from 'react'
import { hentToken, loggUt } from './services/api.js'
import Login from './sites/Login.jsx'
import Hovedside from './sites/Hovedside.jsx'

// App binder sidene sammen: uten gyldig sesjon vises bare innloggingen.
function App() {
  const [token, setToken] = useState(() => hentToken())

  async function handterUtlogging() {
    const gammeltToken = token
    setToken(null)
    if (gammeltToken) await loggUt(gammeltToken)
  }

  if (!token) {
    return <Login onInnlogget={setToken} />
  }

  return <Hovedside token={token} onUtlogget={handterUtlogging} />
}

export default App
