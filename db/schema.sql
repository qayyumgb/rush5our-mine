-- RUSH 5OUR — the database (PostgreSQL).
--
-- Apply with `npm run db:migrate`, which runs this file against
-- DATABASE_URL. Every statement is safe to run again: tables and indexes
-- are only created when missing, so the same command brings a new database
-- up and leaves an existing one as it is. Later changes go at the end as
-- further `if not exists` statements.

-- Members. Email and username are unique regardless of letter case.
create table if not exists users (
  id                bigserial primary key,
  name              text        not null,
  email             text        not null,
  username          text        not null,
  password_hash     text        not null,
  -- The member's own code, e.g. "R5-7KQ2MX" (Phase 3.2: referrals, QR).
  rush_code         text        not null,
  -- "Send me updates about hunts, drops & opportunities."
  updates           boolean     not null default false,
  -- Null until the member clicks the link in their verification email.
  email_verified_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists users_email_key    on users (lower(email));
create unique index if not exists users_username_key on users (lower(username));
create unique index if not exists users_rush_code_key on users (rush_code);

-- Signed-in browsers. Only a hash of each session token is stored, so the
-- table alone can't be used to sign in as anyone.
create table if not exists sessions (
  token_hash text        primary key,
  user_id    bigint      not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists sessions_user_idx on sessions (user_id);

-- One-time links sent by email: verifying an address, resetting a
-- password. Hashed like sessions; each is deleted when used.
create table if not exists auth_tokens (
  token_hash text        primary key,
  user_id    bigint      not null references users (id) on delete cascade,
  purpose    text        not null check (purpose in ('verify-email', 'reset-password')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists auth_tokens_user_idx on auth_tokens (user_id, purpose);

-- ===========================================================================
-- Phase 3, Milestone 1 — QR codes and referrals
-- ===========================================================================

-- Two facts kept about each member for the referral checks:
--   email_key       the address as one inbox sees it — lower case, any
--                   "+tag" dropped, and Gmail's ignored dots removed — so
--                   alex+1@gmail.com and a.lex@gmail.com count as the same
--                   person as alex@gmail.com
--   signup_ip_hash  a keyed hash of the network the account was made from
--                   (never the address itself; null without
--                   REFERRAL_HASH_SECRET)
alter table users add column if not exists email_key text;
alter table users add column if not exists signup_ip_hash text;

-- Existing members get their email_key once (lib/referrals/email.ts does
-- the same for new ones).
update users set email_key =
  case when split_part(lower(email), '@', 2) in ('gmail.com', 'googlemail.com')
    then replace(regexp_replace(split_part(lower(email), '@', 1), '\+.*$', ''), '.', '') || '@gmail.com'
    else regexp_replace(split_part(lower(email), '@', 1), '\+.*$', '') || '@' || split_part(lower(email), '@', 2)
  end
where email_key is null;

create index if not exists users_email_key_idx on users (email_key);

-- Who invited whom. A row is written when someone signs up through a
-- member's RUSH Code (their QR or link) — scanning alone writes nothing.
-- One row per new account at most, so an account only ever counts once.
--   pending   waiting for the new member to confirm their email
--   credited  confirmed: the inviter got their point
--   held      looks like the inviter (same network) or over the daily
--             limit: no point unless approved later
--   rejected  can't count: the inviter's own inbox under another spelling,
--             another account's inbox, or a throwaway email service
create table if not exists referrals (
  id          bigserial   primary key,
  referrer_id bigint      not null references users (id) on delete cascade,
  referred_id bigint      not null references users (id) on delete cascade,
  code        text        not null,
  status      text        not null default 'pending'
                          check (status in ('pending', 'credited', 'held', 'rejected')),
  reason      text,
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  constraint referrals_not_self check (referrer_id <> referred_id)
);

create unique index if not exists referrals_referred_key on referrals (referred_id);
create index if not exists referrals_referrer_idx on referrals (referrer_id, status, created_at);

-- Points, as a ledger: a member's points are the sum of their rows. Every
-- point says why it was given; a referral can pay out once at most.
create table if not exists point_events (
  id          bigserial   primary key,
  user_id     bigint      not null references users (id) on delete cascade,
  points      integer     not null,
  reason      text        not null,
  referral_id bigint      references referrals (id) on delete set null,
  created_at  timestamptz not null default now()
);

create unique index if not exists point_events_referral_key on point_events (referral_id) where referral_id is not null;
create index if not exists point_events_user_idx on point_events (user_id);
