// Kommunikasjon med Supabase-databasen.
// Nettsiden har bare lov til å kalle tre databasefunksjoner:
// login, get_content og logout. Alle verdier sendes som JSON-parametre,
// aldri som tekst inn i en SQL-spørring.

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const TOKEN_KEY = 'westby_sesjon'

export const GRENSER = {
  brukernavnMaks: 32,
  passordMaks: 128,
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
