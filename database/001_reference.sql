-- REFERENCE DESIGN ONLY: not used by the file-backed demo, not a turnkey migration.
-- PostgreSQL 15+. Real auth/service roles, migrations, functions and audit retention
-- must be reviewed before deploying. The insecure x-demo-role header MUST NOT set
-- any database identity/role context. A trusted auth gateway alone sets app.user_id.
-- Runtime service credentials may not be exposed to a browser.
begin;
create schema if not exists festival;
create function festival.current_user_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;
create table festival.profiles (
  id uuid primary key, display_name text not null, handle text not null unique,
  streak integer not null default 0 check (streak >= 0)
);
create table festival.organizers (user_id uuid primary key references festival.profiles(id));
create table festival.artists (id uuid primary key, name text not null);
create table festival.artist_managers (
  artist_id uuid references festival.artists(id), user_id uuid references festival.profiles(id),
  primary key (artist_id, user_id)
);
create table festival.sponsors (id uuid primary key, name text not null);
create table festival.sponsor_reviewers (
  sponsor_id uuid references festival.sponsors(id), user_id uuid references festival.profiles(id),
  primary key (sponsor_id, user_id)
);
create table festival.songs (
  id uuid primary key, artist_id uuid not null references festival.artists(id),
  title text not null, metadata jsonb not null default '{}'
);
create table festival.campaigns (
  id uuid primary key, artist_id uuid references festival.artists(id),
  sponsor_id uuid references festival.sponsors(id), song_id uuid references festival.songs(id),
  title text not null, status text not null check (status in ('draft','active','completed')),
  deadline timestamptz not null, capacity integer not null check (capacity > 0),
  check (artist_id is not null or sponsor_id is not null)
);
create table festival.quest_proposals (
  id uuid primary key, author_id uuid not null references festival.profiles(id),
  proposal jsonb not null, proposal_hash text not null unique,
  approved_by uuid references festival.profiles(id), approved_at timestamptz,
  check ((approved_by is null) = (approved_at is null))
);
create table festival.quests (
  id uuid primary key, proposal_id uuid unique references festival.quest_proposals(id),
  campaign_id uuid references festival.campaigns(id), title text not null,
  xp integer not null check (xp between 1 and 500),
  verification text not null check (verification in ('qr','trivia','video')),
  status text not null check (status in ('draft','active','paused')),
  starts_at timestamptz not null, expires_at timestamptz not null,
  capacity integer not null check (capacity > 0), check (expires_at > starts_at)
);
create table festival.quest_acceptances (
  quest_id uuid references festival.quests(id), user_id uuid references festival.profiles(id),
  accepted_at timestamptz not null default now(), primary key (quest_id, user_id)
);
create table festival.assets (
  id uuid primary key, owner_id uuid not null references festival.profiles(id),
  storage_key text not null unique, mime text not null, size_bytes bigint not null check (size_bytes > 0),
  rights_confirmed boolean not null check (rights_confirmed), created_at timestamptz not null default now()
);
create table festival.submissions (
  id uuid primary key, campaign_id uuid not null references festival.campaigns(id),
  user_id uuid not null references festival.profiles(id), asset_id uuid not null references festival.assets(id),
  caption text not null, consent boolean not null check (consent),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references festival.profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_live_submission on festival.submissions(campaign_id, user_id) where status <> 'rejected';
create table festival.qr_redemptions (
  nonce uuid not null, quest_id uuid not null references festival.quests(id),
  user_id uuid not null references festival.profiles(id), expires_at timestamptz not null,
  used_at timestamptz not null default now(), primary key (nonce, quest_id, user_id)
);
create table festival.xp_awards (
  id bigint generated always as identity primary key,
  user_id uuid not null references festival.profiles(id), quest_id uuid not null references festival.quests(id),
  xp integer not null check (xp > 0), submission_id uuid references festival.submissions(id),
  created_at timestamptz not null default now(), unique (user_id, quest_id)
);
create table festival.rewards (
  id uuid primary key, title text not null, cost integer not null check (cost > 0),
  stock integer not null check (stock >= 0)
);
create table festival.reward_redemptions (
  id uuid primary key, user_id uuid not null references festival.profiles(id),
  reward_id uuid not null references festival.rewards(id), cost integer not null check (cost > 0),
  created_at timestamptz not null default now(), unique (user_id, reward_id)
);
create table festival.render_jobs (
  id uuid primary key, owner_id uuid not null references festival.profiles(id),
  asset_id uuid references festival.assets(id), song_id uuid references festival.songs(id),
  submission_id uuid references festival.submissions(id),
  status text not null check (status in ('queued','analyzing','rendering','completed','failed')),
  start_seconds numeric not null check (start_seconds >= 0),
  duration_seconds numeric not null check (duration_seconds between 1 and 30),
  lease_until timestamptz, worker_id uuid, output_storage_key text,
  created_at timestamptz not null default now()
);

-- SECURITY DEFINER helpers must be owned by a dedicated, non-login, restricted
-- owner and have a pinned search_path. They avoid recursive membership RLS.
create function festival.is_organizer() returns boolean language sql stable security definer
  set search_path = pg_catalog, festival as $$
  select exists(select 1 from festival.organizers where user_id = festival.current_user_id())
$$;
create function festival.can_review(target uuid) returns boolean language sql stable security definer
  set search_path = pg_catalog, festival as $$
  select exists (
    select 1 from festival.campaigns c where c.id = target and (
      (c.sponsor_id is null and exists(select 1 from festival.artist_managers m where m.artist_id = c.artist_id and m.user_id = festival.current_user_id()))
      or exists(select 1 from festival.sponsor_reviewers r where r.sponsor_id = c.sponsor_id and r.user_id = festival.current_user_id())
    )
  )
$$;

-- Default deny ALL writes from clients: authenticated, checked server functions
-- perform transitions and ledger writes. Do not grant ordinary clients table DML.
do $$ declare item text; begin
  foreach item in array array['profiles','organizers','artists','artist_managers','sponsors','sponsor_reviewers','songs','campaigns','quest_proposals','quests','quest_acceptances','assets','submissions','qr_redemptions','xp_awards','rewards','reward_redemptions','render_jobs'] loop
    execute format('alter table festival.%I enable row level security', item);
  end loop;
end $$;
create policy self_profile on festival.profiles for select using (id = festival.current_user_id());
create policy catalog_artists on festival.artists for select using (festival.current_user_id() is not null);
create policy catalog_sponsors on festival.sponsors for select using (festival.current_user_id() is not null);
create policy catalog_campaigns on festival.campaigns for select using ((status = 'active' and festival.current_user_id() is not null) or festival.can_review(id) or festival.is_organizer());
create policy catalog_quests on festival.quests for select using ((status = 'active' and festival.current_user_id() is not null) or festival.is_organizer());
create policy catalog_rewards on festival.rewards for select using (festival.current_user_id() is not null);
create policy read_proposals on festival.quest_proposals for select using (author_id = festival.current_user_id() or festival.is_organizer());
create policy own_acceptances on festival.quest_acceptances for select using (user_id = festival.current_user_id());
create policy own_assets on festival.assets for select using (owner_id = festival.current_user_id());
create policy review_submissions on festival.submissions for select using (user_id = festival.current_user_id() or festival.can_review(campaign_id));
create policy own_xp on festival.xp_awards for select using (user_id = festival.current_user_id());
create policy own_redemptions on festival.reward_redemptions for select using (user_id = festival.current_user_id());
create policy own_renders on festival.render_jobs for select using (owner_id = festival.current_user_id());
-- No public policies for membership, QR nonces, raw storage keys or worker claims.
-- Production asset responses should project metadata and issue short-lived URLs;
-- never SELECT storage_key through a general-purpose client endpoint.

-- Required server transaction contracts (implement/review before production):
-- 1. Verify trusted identity + station signature/expiry, lock acceptance/quest,
--    INSERT nonce and xp_awards; ON CONFLICT must not award twice. Trivia answers
--    and video moderation requirements stay server-side. Never trust client XP.
-- 2. Review: SELECT submission FOR UPDATE; can_review(), consent, pending status;
--    change status + INSERT xp_awards in the SAME transaction. Reviews are final.
-- 3. Reward: lock profile FIRST (serializes all spending), then reward FOR UPDATE;
--    sum awards minus redemption costs, check stock, INSERT redemption and decrement
--    stock in one transaction. Unique(user,reward) prevents duplicate redemption.
--    Any seed/import credit should be an immutable audited ledger entry too.
-- 4. Quest approval: lock proposal, verify organizer and content hash, insert unique
--    proposal_id quest; video quests must attach to a reviewable campaign.
-- 5. Worker: FOR UPDATE SKIP LOCKED, acquire expiring lease, worker-only status/output
--    writes. API creates only queued rows after source ownership/consent checks.
-- Future tables: favorite_artists, squads/memberships, zones, creative_concepts,
-- audit_events, session revocation, station assignments, AI budgets, retention jobs.
-- Add explicit grants/REVOKE PUBLIC, restricted helper owners and reviewed RPCs;
-- enable FORCE RLS where the chosen service-role architecture supports it.
commit;
