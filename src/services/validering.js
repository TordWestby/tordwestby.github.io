// Sjekker i nettleseren før noe sendes. Databasen sjekker det samme på nytt,
// så dette er bare for raske og tydelige tilbakemeldinger.
import { GRENSER } from './api.js'

const EPOST = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const BRUKERNAVN = /^[a-z0-9_]{3,32}$/

export function sjekkBrukernavn(verdi) {
  if (!BRUKERNAVN.test(verdi.trim().toLowerCase())) {
    return 'Brukernavnet må være 3–32 tegn: bokstaver a–z, tall og _.'
  }
  return ''
}

export function sjekkNavn(verdi) {
  const navn = verdi.trim()
  if (!navn) return 'Skriv inn navnet ditt.'
  if (navn.length > GRENSER.navnMaks) return `Navnet kan være maks ${GRENSER.navnMaks} tegn.`
  return ''
}

export function sjekkEpost(verdi) {
  const epost = verdi.trim()
  if (!EPOST.test(epost) || epost.length > GRENSER.epostMaks) return 'Skriv inn en gyldig e-postadresse.'
  return ''
}

export function sjekkBio(verdi) {
  if (verdi.trim().length > GRENSER.bioMaks) return `Biografien kan være maks ${GRENSER.bioMaks} tegn.`
  return ''
}

export function sjekkNyttPassord(passord, gjenta) {
  if (passord.length < GRENSER.passordMin) return `Passordet må være minst ${GRENSER.passordMin} tegn.`
  if (passord.length > GRENSER.passordMaks) return `Passordet kan være maks ${GRENSER.passordMaks} tegn.`
  if (passord !== gjenta) return 'Passordene er ikke like.'
  return ''
}
