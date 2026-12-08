-- =====================================================================
-- Westby.Tech – innlogging, sesjoner, rate limiting og beskyttet innhold
-- Kjøres én gang i Supabase: Dashboard → SQL Editor → lim inn → Run.
--
-- Denne fila inneholder INGEN passord eller hasher. Admin-brukeren
-- legges inn separat med en seed-fil som aldri skal ligge i repoet.
--
-- Sikkerhet i korte trekk:
--  * Alle tabeller ligger i skjemaet "private", som Supabase IKKE
--    eksponerer via API-et. RLS er i tillegg slått på uten policyer.
--  * Passord lagres kun som bcrypt-hash (cost 12, pgcrypto).
--  * Nettsiden kan bare kalle funksjonene login, get_content, logout,
--    register, get_profile, update_profile og change_password.
--  * Registrering krever en invitasjonskode (kun hash lagres), og er
--    begrenset til 3 nye brukere og 10 feilforsøk per IP per time.
--  * Ingen dynamisk SQL – alle verdier er parametre, og all input
--    valideres med lengde- og tegnsjekk (beskytter mot SQL-injeksjon).
--  * Rate limiting: maks 5 feil per brukernavn per 15 min,
--    maks 20 feil per IP per time. Forsøk per brukernavn kjøres i kø
--    (advisory lock) så parallelle forsøk ikke kan snike seg forbi.
--  * Sesjonstokens er tilfeldige 256-bit verdier; kun SHA-256 av
--    tokenet lagres i databasen.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema private from anon, authenticated';
  end if;
end $$;

-- ---------- Tabeller ----------

create table if not exists private.site_users (
  id            bigint generated always as identity primary key,
  username      text not null unique check (username ~ '^[a-z0-9_]{3,32}$'),
  password_hash text not null check (password_hash like '$2_$%'),
  created_at    timestamptz not null default now()
);

create table if not exists private.login_attempts (
  id           bigint generated always as identity primary key,
  username     text not null,
  ip           text not null,
  success      boolean not null,
  attempted_at timestamptz not null default now()
);
create index if not exists login_attempts_user_idx on private.login_attempts (username, attempted_at);
create index if not exists login_attempts_ip_idx   on private.login_attempts (ip, attempted_at);

create table if not exists private.sessions (
  token_hash text primary key,
  user_id    bigint not null references private.site_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Innhold som bare vises etter innlogging (tekst for forsiden osv.).
-- Ligger i databasen, ikke i det offentlige repoet.
create table if not exists private.site_content (
  key        text primary key check (key ~ '^[a-z0-9_]{1,64}$'),
  content    jsonb not null,
  updated_at timestamptz not null default now()
);

alter table private.site_users     enable row level security;
alter table private.login_attempts enable row level security;
alter table private.sessions       enable row level security;
alter table private.site_content   enable row level security;

-- ---------- Profil og registrering ----------

-- Profilfelter. Kolonnene kan være tomme for brukere laget før dette.
alter table private.site_users add column if not exists display_name text;
alter table private.site_users add column if not exists email        text;
alter table private.site_users add column if not exists bio          text not null default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'site_users_display_name_chk') then
    alter table private.site_users add constraint site_users_display_name_chk
      check (display_name is null or char_length(display_name) between 1 and 60);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'site_users_email_chk') then
    alter table private.site_users add constraint site_users_email_chk
      check (email is null or (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'site_users_bio_chk') then
    alter table private.site_users add constraint site_users_bio_chk
      check (char_length(bio) <= 500);
  end if;
end $$;

create unique index if not exists site_users_email_idx on private.site_users (lower(email));

-- Invitasjonskoder: siden er privat, så man trenger en kode for å
-- registrere seg. Kun SHA-256 av koden lagres. Lag en kode slik
-- (i SQL Editor, IKKE i repoet):
--   insert into private.invite_codes (code_hash, uses_left, expires_at)
--   values (encode(extensions.digest('DIN-HEMMELIGE-KODE', 'sha256'), 'hex'), 1, now() + interval '7 days');
create table if not exists private.invite_codes (
  code_hash  text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  uses_left  int not null default 1 check (uses_left >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table private.invite_codes enable row level security;

-- ---------- Hjelpefunksjoner (ikke tilgjengelige fra nettsiden) ----------

create or replace function private.client_ip()
returns text
language plpgsql stable
set search_path = ''
as $$
declare
  h  json;
  ip text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  ip := coalesce(
    nullif(h ->> 'cf-connecting-ip', ''),
    nullif(trim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''),
    'ukjent'
  );
  return left(ip, 64);
end;
$$;

create or replace function private.session_user_id(p_token text)
returns bigint
language sql stable
set search_path = ''
as $$
  select s.user_id
  from private.sessions s
  where p_token ~ '^[0-9a-f]{64}$'
    and s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and s.expires_at > now();
$$;

-- ---------- Offentlige funksjoner (kalles fra nettsiden) ----------

create or replace function public.login(p_username text, p_password text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- bcrypt-hash av en tilfeldig verdi: brukes når brukernavnet ikke finnes,
  -- slik at svartiden blir lik og man ikke kan gjette gyldige brukernavn.
  c_dummy_hash constant text := '$2a$12$.ayBEmUkuDbxipVY2LVMTeZPEkeLBCx/NsY9sG/SGGDFGifzjf2Ai';
  c_max_user_fail constant int := 5;   -- per brukernavn per 15 min
  c_max_ip_fail   constant int := 20;  -- per IP per time
  v_ip        text := private.client_ip();
  v_username  text;
  v_user_id   bigint;
  v_hash      text;
  v_ok        boolean := false;
  v_token     text;
  v_expires   timestamptz;
begin
  -- 1) Validering av input
  if p_username is null or p_password is null
     or length(p_username) > 64 or length(p_password) = 0 or length(p_password) > 128 then
    return json_build_object('ok', false, 'error', 'invalid_input');
  end if;

  v_username := lower(trim(p_username));
  if v_username !~ '^[a-z0-9_]{3,32}$' then
    v_username := '(ugyldig)';
  end if;

  -- 2) Ett forsøk om gangen per brukernavn
  perform pg_advisory_xact_lock(hashtext('login:' || v_username));

  -- 3) Rydd opp gamle data
  delete from private.login_attempts where attempted_at < now() - interval '1 day';
  delete from private.sessions       where expires_at   < now();

  -- 4) Rate limiting
  if (select count(*) from private.login_attempts
        where username = v_username and not success
          and attempted_at > now() - interval '15 minutes') >= c_max_user_fail
     or
     (select count(*) from private.login_attempts
        where ip = v_ip and not success
          and attempted_at > now() - interval '1 hour') >= c_max_ip_fail
  then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- 5) Sjekk passord mot bcrypt-hash
  select id, password_hash into v_user_id, v_hash
  from private.site_users
  where username = v_username;

  if v_user_id is not null then
    v_ok := v_hash = extensions.crypt(p_password, v_hash);
  else
    perform extensions.crypt(p_password, c_dummy_hash);
  end if;

  insert into private.login_attempts (username, ip, success)
  values (v_username, v_ip, v_ok);

  if not v_ok then
    return json_build_object('ok', false, 'error', 'invalid_credentials');
  end if;

  -- 6) Lag sesjon. Kun hash av tokenet lagres.
  delete from private.login_attempts where username = v_username and not success;

  v_token   := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + interval '8 hours';

  insert into private.sessions (token_hash, user_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_user_id, v_expires);

  return json_build_object('ok', true, 'token', v_token, 'expires_at', v_expires);
end;
$$;

create or replace function public.get_content(p_token text, p_key text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_content jsonb;
begin
  if private.session_user_id(p_token) is null then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if p_key is null or p_key !~ '^[a-z0-9_]{1,64}$' then
    return json_build_object('ok', false, 'error', 'invalid_input');
  end if;

  select content into v_content from private.site_content where key = p_key;

  return json_build_object('ok', true, 'content', v_content);
end;
$$;

create or replace function public.logout(p_token text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token ~ '^[0-9a-f]{64}$' then
    delete from private.sessions
    where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  end if;
  return json_build_object('ok', true);
end;
$$;

-- Sjekker at fritekst ikke inneholder kontrolltegn (linjeskift er lov i biografien).
create or replace function private.ren_tekst(p_tekst text, p_tillat_linjeskift boolean)
returns boolean
language sql immutable
set search_path = ''
as $$
  select case
    when p_tillat_linjeskift then p_tekst !~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]'
    else p_tekst !~ '[\x01-\x1F\x7F]'
  end;
$$;

create or replace function public.register(
  p_invite_code  text,
  p_username     text,
  p_password     text,
  p_display_name text,
  p_email        text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_fail_ip constant int := 10; -- mislykkede registreringer per IP per time
  c_max_ok_ip   constant int := 3;  -- vellykkede registreringer per IP per time
  c_marker      constant text := '(registrering)';
  v_ip       text := private.client_ip();
  v_username text;
  v_name     text;
  v_email    text;
  v_code     text;
  v_user_id  bigint;
  v_token    text;
  v_expires  timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('register:' || v_ip));

  delete from private.login_attempts where attempted_at < now() - interval '1 day';

  -- Rate limiting per IP
  if (select count(*) from private.login_attempts
        where ip = v_ip and username = c_marker and not success
          and attempted_at > now() - interval '1 hour') >= c_max_fail_ip
     or
     (select count(*) from private.login_attempts
        where ip = v_ip and username = c_marker and success
          and attempted_at > now() - interval '1 hour') >= c_max_ok_ip
  then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- Validering av input
  v_username := lower(trim(coalesce(p_username, '')));
  v_name     := trim(coalesce(p_display_name, ''));
  v_email    := lower(trim(coalesce(p_email, '')));
  v_code     := trim(coalesce(p_invite_code, ''));

  if v_username !~ '^[a-z0-9_]{3,32}$' then
    return json_build_object('ok', false, 'error', 'invalid_username');
  end if;
  if p_password is null or length(p_password) < 8 or length(p_password) > 128 then
    return json_build_object('ok', false, 'error', 'invalid_password');
  end if;
  if char_length(v_name) not between 1 and 60 or not private.ren_tekst(v_name, false) then
    return json_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return json_build_object('ok', false, 'error', 'invalid_email');
  end if;
  if length(v_code) = 0 or length(v_code) > 128 then
    insert into private.login_attempts (username, ip, success) values (c_marker, v_ip, false);
    return json_build_object('ok', false, 'error', 'invalid_invite');
  end if;

  -- Invitasjonskode (låses så samme kode ikke kan brukes to ganger samtidig)
  update private.invite_codes
     set uses_left = uses_left - 1
   where code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')
     and uses_left > 0
     and (expires_at is null or expires_at > now());

  if not found then
    insert into private.login_attempts (username, ip, success) values (c_marker, v_ip, false);
    return json_build_object('ok', false, 'error', 'invalid_invite');
  end if;

  -- Brukernavn og e-post må være ledige
  if exists (select 1 from private.site_users where username = v_username) then
    raise exception using errcode = 'P0001', message = 'username_taken';
  end if;
  if exists (select 1 from private.site_users where lower(email) = v_email) then
    raise exception using errcode = 'P0001', message = 'email_taken';
  end if;

  insert into private.site_users (username, password_hash, display_name, email)
  values (v_username, extensions.crypt(p_password, extensions.gen_salt('bf', 12)), v_name, v_email)
  returning id into v_user_id;

  insert into private.login_attempts (username, ip, success) values (c_marker, v_ip, true);

  -- Logg inn den nye brukeren med en gang
  v_token   := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + interval '8 hours';
  insert into private.sessions (token_hash, user_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_user_id, v_expires);

  return json_build_object('ok', true, 'token', v_token, 'expires_at', v_expires);

exception
  -- Opptatt brukernavn/e-post: hele transaksjonen (også bruken av koden)
  -- rulles tilbake, så koden kan brukes på nytt.
  when raise_exception or unique_violation then
    return json_build_object('ok', false, 'error',
      case when sqlerrm like '%email%' then 'email_taken' else 'username_taken' end);
end;
$$;

create or replace function public.get_profile(p_token text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id bigint := private.session_user_id(p_token);
  v_profil  json;
begin
  if v_user_id is null then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;

  select json_build_object(
           'username',     u.username,
           'display_name', coalesce(u.display_name, u.username),
           'email',        coalesce(u.email, ''),
           'bio',          u.bio,
           'created_at',   u.created_at)
    into v_profil
    from private.site_users u
   where u.id = v_user_id;

  return json_build_object('ok', true, 'profile', v_profil);
end;
$$;

create or replace function public.update_profile(
  p_token        text,
  p_display_name text,
  p_email        text,
  p_bio          text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id bigint := private.session_user_id(p_token);
  v_name    text := trim(coalesce(p_display_name, ''));
  v_email   text := lower(trim(coalesce(p_email, '')));
  v_bio     text := trim(coalesce(p_bio, ''));
begin
  if v_user_id is null then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if char_length(v_name) not between 1 and 60 or not private.ren_tekst(v_name, false) then
    return json_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    return json_build_object('ok', false, 'error', 'invalid_email');
  end if;
  if char_length(v_bio) > 500 or not private.ren_tekst(v_bio, true) then
    return json_build_object('ok', false, 'error', 'invalid_bio');
  end if;

  if exists (select 1 from private.site_users
              where lower(email) = v_email and id <> v_user_id) then
    return json_build_object('ok', false, 'error', 'email_taken');
  end if;

  update private.site_users
     set display_name = v_name, email = v_email, bio = v_bio
   where id = v_user_id;

  return json_build_object('ok', true);

exception when unique_violation then
  return json_build_object('ok', false, 'error', 'email_taken');
end;
$$;

create or replace function public.change_password(
  p_token            text,
  p_current_password text,
  p_new_password     text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_user_fail constant int := 5;
  v_user_id  bigint := private.session_user_id(p_token);
  v_username text;
  v_hash     text;
  v_ip       text := private.client_ip();
begin
  if v_user_id is null then
    return json_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_current_password is null or length(p_current_password) = 0 or length(p_current_password) > 128 then
    return json_build_object('ok', false, 'error', 'wrong_password');
  end if;
  if p_new_password is null or length(p_new_password) < 8 or length(p_new_password) > 128 then
    return json_build_object('ok', false, 'error', 'invalid_password');
  end if;

  select username, password_hash into v_username, v_hash
    from private.site_users where id = v_user_id;

  -- Samme teller som innloggingen: feil nåværende passord er et gjetteforsøk
  perform pg_advisory_xact_lock(hashtext('login:' || v_username));

  if (select count(*) from private.login_attempts
        where username = v_username and not success
          and attempted_at > now() - interval '15 minutes') >= c_max_user_fail then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;

  if v_hash <> extensions.crypt(p_current_password, v_hash) then
    insert into private.login_attempts (username, ip, success) values (v_username, v_ip, false);
    return json_build_object('ok', false, 'error', 'wrong_password');
  end if;

  update private.site_users
     set password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 12))
   where id = v_user_id;

  -- Logg ut alle andre økter, behold den som byttet passordet
  delete from private.sessions
   where user_id = v_user_id
     and token_hash <> encode(extensions.digest(p_token, 'sha256'), 'hex');
  delete from private.login_attempts where username = v_username and not success;

  return json_build_object('ok', true);
end;
$$;

-- ---------- Rettigheter ----------

revoke all on all tables    in schema private from public;
revoke all on all functions in schema private from public;
revoke all on function public.login(text, text)       from public;
revoke all on function public.get_content(text, text) from public;
revoke all on function public.logout(text)            from public;
revoke all on function public.register(text, text, text, text, text)  from public;
revoke all on function public.get_profile(text)                       from public;
revoke all on function public.update_profile(text, text, text, text)  from public;
revoke all on function public.change_password(text, text, text)       from public;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables    in schema private from anon, authenticated';
    execute 'revoke all on all functions in schema private from anon, authenticated';
    execute 'grant execute on function public.login(text, text)       to anon, authenticated';
    execute 'grant execute on function public.get_content(text, text) to anon, authenticated';
    execute 'grant execute on function public.logout(text)            to anon, authenticated';
    execute 'grant execute on function public.register(text, text, text, text, text) to anon, authenticated';
    execute 'grant execute on function public.get_profile(text)                      to anon, authenticated';
    execute 'grant execute on function public.update_profile(text, text, text, text) to anon, authenticated';
    execute 'grant execute on function public.change_password(text, text, text)      to anon, authenticated';
  end if;
end $$;
