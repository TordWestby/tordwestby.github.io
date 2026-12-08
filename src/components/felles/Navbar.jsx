import { useState } from 'react'
import { RUTER, lenke } from '../../services/ruter.js'
import '../../css/Navbar.css'

function Navbar({ innlogget, rute, onUtlogget }) {
  const [apen, setApen] = useState(false)

  const lenker = innlogget
    ? [
        { rute: RUTER.hjem, tekst: 'Hjem' },
        { rute: RUTER.profil, tekst: 'Profil' },
      ]
    : [
        { rute: RUTER.loggInn, tekst: 'Logg inn' },
        { rute: RUTER.registrer, tekst: 'Registrer deg' },
      ]

  function lukk() {
    setApen(false)
  }

  return (
    <header className="navbar">
      <nav className="navbar-innhold" aria-label="Hovedmeny">
        <a className="navbar-logo" href={lenke(innlogget ? RUTER.hjem : RUTER.loggInn)} onClick={lukk}>
          westby<span>.tech</span>
        </a>

        <button
          type="button"
          className="navbar-meny-knapp"
          aria-expanded={apen}
          aria-controls="navbar-lenker"
          aria-label={apen ? 'Lukk meny' : 'Åpne meny'}
          onClick={() => setApen((a) => !a)}
        >
          <span />
          <span />
          <span />
        </button>

        <ul id="navbar-lenker" className={`navbar-lenker${apen ? ' apen' : ''}`}>
          {lenker.map((l) => (
            <li key={l.rute}>
              <a
                href={lenke(l.rute)}
                aria-current={rute === l.rute ? 'page' : undefined}
                onClick={lukk}
              >
                {l.tekst}
              </a>
            </li>
          ))}
          {innlogget && (
            <li>
              <button
                type="button"
                className="navbar-loggut"
                onClick={() => {
                  lukk()
                  onUtlogget()
                }}
              >
                Logg ut
              </button>
            </li>
          )}
        </ul>
      </nav>
    </header>
  )
}

export default Navbar
