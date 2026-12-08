// Enkel ruting med hash-adresser (#/profil osv.).
// Hash-ruting fungerer på GitHub Pages uten ekstra oppsett,
// fordi serveren alltid bare leverer index.html.
import { useEffect, useState } from 'react'

export const RUTER = {
  hjem: '/',
  profil: '/profil',
  loggInn: '/logg-inn',
  registrer: '/registrer',
}

// Sider som bare gir mening når man IKKE er innlogget
export const OFFENTLIGE_RUTER = [RUTER.loggInn, RUTER.registrer]

function lesRute() {
  const rute = window.location.hash.replace(/^#/, '')
  return rute || RUTER.hjem
}

export function useRute() {
  const [rute, setRute] = useState(lesRute)

  useEffect(() => {
    const oppdater = () => {
      setRute(lesRute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', oppdater)
    return () => window.removeEventListener('hashchange', oppdater)
  }, [])

  return rute
}

export function gaaTil(rute) {
  if (lesRute() !== rute) window.location.hash = rute
}

export function lenke(rute) {
  return `#${rute}`
}
