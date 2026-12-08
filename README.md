# Westby.Tech

Min personlige nettside. Siden er privat og krever innlogging.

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
  sites/               sidene (Login, Hovedside)
  css/                 stilark (ett per side + global.css)
  components/          gjenbrukbare komponenter, én undermappe per side
  services/api.js      kall til databasen
supabase/schema.sql    databaseoppsett (inneholder ingen passord/hasher)
```

## Sikkerhet
- Passordet lagres kun som bcrypt-hash i databasen – aldri i koden.
- Tabellene ligger i et skjema som ikke er eksponert via Supabase-API-et;
  nettsiden kan bare kalle funksjonene `login`, `get_content` og `logout`.
- Rate limiting i databasen: maks 5 feil per brukernavn per 15 min og
  maks 20 feil per IP per time.
- Alle verdier sendes som parametre (ingen dynamisk SQL) og valideres
  med lengde- og tegnsjekk.
- Innholdet på siden hentes fra databasen etter innlogging, så det
  ligger ikke i dette repoet.

## Kjøre lokalt
```bash
npm install
cp .env.example .env.local   # fyll inn Supabase-URL og anon-nøkkel
npm run dev
```
Siden åpnes på http://localhost:5173
