-- 런몬 채팅: Supabase SQL Editor에 통째로 붙여 넣고 Run. 다시 실행해도 안전해요.
-- 먼저 Authentication > Sign In / Providers 에서 "Allow anonymous sign-ins"를 켜 주세요.
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  room text not null check (room ~ '^(seoul|[A-Z][0-9]{2,3})$'),
  uid uuid not null default auth.uid(),
  nick text not null check (char_length(btrim(nick)) between 2 and 12),
  mon text check (mon ~ '^[A-Z][0-9]{2,3}$'),
  lv int check (lv between 1 and 999),
  body text not null default '' check (char_length(body) <= 200),
  km numeric(5,2) check (km > 0),
  sec int check (sec > 0),
  hidden boolean not null default false,
  at timestamptz not null default now(),
  check (btrim(body) <> '' or (km is not null and sec is not null))
);
create index if not exists messages_room on public.messages (room, id desc);
create index if not exists messages_uid on public.messages (uid, at desc);
create table if not exists public.reports (
  msg bigint not null references public.messages on delete cascade,
  uid uuid not null default auth.uid(),
  at timestamptz not null default now(),
  primary key (msg, uid)
);
alter table public.messages enable row level security;
alter table public.reports enable row level security;
revoke all on public.messages, public.reports from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (room, nick, mon, lv, body, km, sec) on public.messages to authenticated;
grant insert (msg) on public.reports to authenticated;

drop policy if exists "read" on public.messages;
create policy "read" on public.messages for select to authenticated using (not hidden);
drop policy if exists "write own" on public.messages;
create policy "write own" on public.messages for insert to authenticated with check (uid = (select auth.uid()));
drop policy if exists "delete own" on public.messages;
create policy "delete own" on public.messages for delete to authenticated using (uid = (select auth.uid()));
drop policy if exists "report" on public.reports;
create policy "report" on public.reports for insert to authenticated with check (uid = (select auth.uid()));

-- 도배 방지: 1분에 10개까지
create or replace function public.msg_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.uid::text));
  if (select count(*) from public.messages where uid = new.uid and at > now() - interval '1 minute') >= 10 then
    raise exception 'too fast' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists msg_limit on public.messages;
create trigger msg_limit before insert on public.messages for each row execute function public.msg_limit();

-- 서로 다른 3명이 신고하면 숨김
create or replace function public.msg_hide() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where msg = new.msg) >= 3 then
    update public.messages set hidden = true where id = new.msg;
  end if;
  return null;
end $$;
drop trigger if exists msg_hide on public.reports;
create trigger msg_hide after insert on public.reports for each row execute function public.msg_hide();
revoke execute on function public.msg_limit(), public.msg_hide() from public, anon, authenticated;
