// Kommunikasjon med Supabase-databasen.
// Nettsiden har bare lov til å kalle noen få databasefunksjoner:
// login, get_content, logout, register, get_profile, update_profile
// og change_password. Alle verdier sendes som JSON-parametre,
// aldri som tekst inn i en SQL-spørring.

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const TOKEN_KEY = 'westby_sesjon'

export const GRENSER = {
  brukernavnMin: 3,
  brukernavnMaks: 32,
  passordMin: 8,
  passordMaks: 128,
  navnMaks: 60,
  epostMaks: 254,
  bioMaks: 500,
  kodeMaks: 128,
}

const FEILMELDINGER = {
  invalid_invite: 'Invitasjonskoden er ugyldig, utløpt eller allerede brukt.',
  invalid_username: 'Brukernavnet må være 3–32 tegn: små bokstaver, tall og _.',
  invalid_password: 'Passordet må være mellom 8 og 128 tegn.',
  invalid_name: 'Navnet må være mellom 1 og 60 tegn.',
  invalid_email: 'Skriv inn en gyldig e-postadresse.',
  invalid_bio: 'Biografien kan være maks 500 tegn.',
  username_taken: 'Brukernavnet er allerede tatt.',
  email_taken: 'E-postadressen er allerede i bruk.',
  wrong_password: 'Nåværende passord er feil.',
  rate_limited: 'For mange forsøk. Vent litt og prøv igjen.',
}

function feilmelding(kode) {
  return FEILMELDINGER[kode] ?? 'Noe gikk galt. Prøv igjen.'
}

async function rpc(funksjon, parametre) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Supabase er ikke konfigurert (mangler miljøvariabler).')
  }

  const headers = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_KEY,
  }
  // Eldre "anon"-nøkler er JWT-er og må også sendes som Bearer-token.
  if (SUPABASE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`
  }

  const svar = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${funksjon}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(parametre),
  })

  if (!svar.ok) {
    throw new Error('Kunne ikke kontakte serveren. Prøv igjen senere.')
  }
  return svar.json()
}

export function hentToken() {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY)
    return token && /^[0-9a-f]{64}$/.test(token) ? token : null
  } catch {
    return null
  }
}

function lagreToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // sessionStorage kan være blokkert – da varer innloggingen bare til siden lastes på nytt
  }
}

export async function loggInn(brukernavn, passord) {
  const navn = brukernavn.trim()
  if (!navn || !passord || navn.length > GRENSER.brukernavnMaks || passord.length > GRENSER.passordMaks) {
    return { ok: false, feil: 'Fyll inn gyldig brukernavn og passord.' }
  }

  const resultat = await rpc('login', { p_username: navn, p_password: passord })

  if (resultat?.ok && resultat.token) {
    lagreToken(resultat.token)
    return { ok: true, token: resultat.token }
  }
  if (resultat?.error === 'rate_limited') {
    return { ok: false, feil: 'For mange mislykkede forsøk. Vent 15 minutter og prøv igjen.' }
  }
  return { ok: false, feil: 'Feil brukernavn eller passord.' }
}

export async function hentInnhold(token, nokkel) {
  const resultat = await rpc('get_content', { p_token: token, p_key: nokkel })
  if (resultat?.error === 'unauthorized') {
    lagreToken(null)
    return { ok: false, utlogget: true }
  }
  return { ok: Boolean(resultat?.ok), innhold: resultat?.content ?? null }
}

export async function loggUt(token) {
  lagreToken(null)
  try {
    await rpc('logout', { p_token: token })
  } catch {
    // Sesjonen utløper uansett av seg selv etter 8 timer
  }
}

// Felles håndtering av svar fra funksjoner som krever innlogging.
function medSesjon(resultat) {
  if (resultat?.error === 'unauthorized') {
    lagreToken(null)
    return { ok: false, utlogget: true }
  }
  if (!resultat?.ok) {
    return { ok: false, feil: feilmelding(resultat?.error) }
  }
  return { ok: true }
}

export async function registrer({ kode, brukernavn, passord, navn, epost }) {
  const resultat = await rpc('register', {
    p_invite_code: kode.trim(),
    p_username: brukernavn.trim().toLowerCase(),
    p_password: passord,
    p_display_name: navn.trim(),
    p_email: epost.trim(),
  })

  if (resultat?.ok && resultat.token) {
    lagreToken(resultat.token)
    return { ok: true, token: resultat.token }
  }
  return { ok: false, feil: feilmelding(resultat?.error) }
}

export async function hentProfil(token) {
  const resultat = await rpc('get_profile', { p_token: token })
  const svar = medSesjon(resultat)
  return svar.ok ? { ok: true, profil: resultat.profile } : svar
}

export async function oppdaterProfil(token, { navn, epost, bio }) {
  const resultat = await rpc('update_profile', {
    p_token: token,
    p_display_name: navn.trim(),
    p_email: epost.trim(),
    p_bio: bio.trim(),
  })
  return medSesjon(resultat)
}

export async function byttPassord(token, naavaerende, nytt) {
  const resultat = await rpc('change_password', {
    p_token: token,
    p_current_password: naavaerende,
    p_new_password: nytt,
  })
  return medSesjon(resultat)
}
