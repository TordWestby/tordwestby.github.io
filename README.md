# Westby.Tech

Min personlige nettside. Siden er privat og krever innlogging.
Nye brukere kan registrere seg med en invitasjonskode, og alle kan
redigere sin egen profil (navn, e-post, biografi og passord).

🌐 Live: https://tordwestby.github.io

## Teknologi
- React + Vite
- GitHub Pages (publiseres automatisk med GitHub Actions)
- Supabase (Postgres) for innlogging og beskyttet innhold

## Struktur
```
src/
  App.jsx              binder sidene sammen (innlogget / ikke innlogget)
  main.jsx
  sites/               sidene (Login, Registrer, Hovedside, Profil)
  css/                 stilark (ett per side + Navbar, Footer og global.css)
  components/          gjenbrukbare komponenter, én undermappe per side
    felles/            Navbar, Footer og Sideoppsett (brukes på alle sider)
  services/api.js      kall til databasen
  services/ruter.js    enkel hash-ruting (#/, #/profil, #/logg-inn, #/registrer)
  services/validering.js  sjekker skjemaene før de sendes
supabase/schema.sql    databaseoppsett (inneholder ingen passord/hasher)
```

## Sikkerhet
- Passordet lagres kun som bcrypt-hash i databasen – aldri i koden.
- Tabellene ligger i et skjema som ikke er eksponert via Supabase-API-et;
  nettsiden kan bare kalle funksjonene `login`, `get_content`, `logout`,
  `register`, `get_profile`, `update_profile` og `change_password`.
- Registrering krever en invitasjonskode (kun SHA-256 av koden lagres),
  og er begrenset til 3 nye brukere og 10 feilforsøk per IP per time.
- Bytte av passord krever nåværende passord, teller som et innloggings-
  forsøk i rate limitingen, og logger ut alle andre økter.
- Rate limiting i databasen: maks 5 feil per brukernavn per 15 min og
  maks 20 feil per IP per time.
- Alle verdier sendes som parametre (ingen dynamisk SQL) og valideres
  med lengde- og tegnsjekk.
- Innholdet på siden hentes fra databasen etter innlogging, så det
  ligger ikke i dette repoet.

## Lage en invitasjonskode
Kjøres i Supabase → SQL Editor (koden skal aldri ligge i repoet):
```sql
insert into private.invite_codes (code_hash, uses_left, expires_at)
values (encode(extensions.digest('DIN-HEMMELIGE-KODE', 'sha256'), 'hex'), 1, now() + interval '7 days');
```

## Kjøre lokalt
```bash
npm install
cp .env.example .env.local   # fyll inn Supabase-URL og anon-nøkkel
npm run dev
```
Siden åpnes på http://localhost:5173
