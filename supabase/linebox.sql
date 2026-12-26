-- B612 單字星球：LINE 單字信箱（2026-12-27）
-- 在 Supabase 專案的 SQL Editor 貼上這整段，按 Run 執行一次就好；之後再執行也不會壞掉。
-- 要先執行過 seedpacks.sql（這裡會用到 is_seed_admin）。
--
-- 規則：
--   · 目前只有作者能連結 LINE（第 ① 步）。開放給朋友時，改 create_line_link_code() 裡標「只給作者」的那一段。
--   · 網站不能直接讀寫這些表，只能透過下面的函式；機器人用雲端裡的管理金鑰讀寫。

-- 1. 哪個 LINE 對應哪個 B612 帳號（一對一）
create table if not exists public.line_links (
  line_user_id text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 2. 連結用的一次性碼（10 分鐘內有效）
create table if not exists public.line_link_codes (
  code text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);

-- 3. 信箱：每個人記下的單字
--    status：box＝在信箱裡、sent＝按了放進花園，等 B612 來收、done＝B612 收好了
create table if not exists public.line_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  k text not null,                             -- 小寫的單字，用來判斷重複
  data jsonb,                                  -- {w,pos,zh,ex,exZh,tip}；空的＝還沒查到解釋
  status text not null default 'box' check (status in ('box', 'sent', 'done')),
  created_at timestamptz not null default now(),
  unique (user_id, k)
);

-- 4. 查過的字（大家共用，同一個字不用再問一次 AI）
create table if not exists public.line_lookups (
  k text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.line_links enable row level security;
alter table public.line_link_codes enable row level security;
alter table public.line_words enable row level security;
alter table public.line_lookups enable row level security;
revoke all on public.line_links, public.line_link_codes, public.line_words, public.line_lookups from anon, authenticated;
grant select, insert, update, delete on public.line_links, public.line_link_codes, public.line_words, public.line_lookups to service_role;
grant select on public.progress to service_role;

-- 5. B612 設定頁：拿一組連結碼（例如 B612-7F3A9C21），再傳給 LINE 機器人
create or replace function public.create_line_link_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text := 'B612-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  -- 只給作者：開放給朋友時拿掉下面這一行
  if not public.is_seed_admin() then raise exception 'NOT_ADMIN'; end if;
  insert into public.line_link_codes (code, user_id, expires_at) values (new_code, auth.uid(), now() + interval '10 minutes')
  on conflict (user_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return new_code;
end;
$$;

-- 6. 機器人：用連結碼把 LINE 和帳號連起來（碼只能用一次）
create or replace function public.claim_line_link_code(p_code text, p_line_user_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
begin
  delete from public.line_link_codes where code = upper(p_code) and expires_at > now() returning user_id into uid;
  if uid is null then return false; end if;
  delete from public.line_links where user_id = uid or line_user_id = p_line_user_id;
  insert into public.line_links (line_user_id, user_id) values (p_line_user_id, uid);
  return true;
end;
$$;

-- 7. B612 設定頁：有沒有連結、解除連結
create or replace function public.is_line_linked()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.line_links where user_id = auth.uid());
$$;

create or replace function public.unlink_line()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.line_links where user_id = auth.uid();
$$;

-- 8. B612 打開時收種子：先拿，存好之後再回報「收好了」。中途斷線時下次會再拿到，不會漏字。
create or replace function public.list_line_seeds()
returns table (id uuid, data jsonb)
language sql
security definer
set search_path = public
stable
as $$
  select w.id, w.data from public.line_words w
  where w.user_id = auth.uid() and w.status = 'sent' and w.data is not null
  order by w.created_at limit 500;
$$;

create or replace function public.ack_line_seeds(p_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.line_words set status = 'done' where user_id = auth.uid() and status = 'sent' and id = any(p_ids);
$$;

-- 誰可以呼叫：網站的函式給登入的人；連結碼的兌換只給機器人
revoke all on function public.create_line_link_code(), public.is_line_linked(), public.unlink_line(), public.list_line_seeds(), public.ack_line_seeds(uuid[]) from public, anon;
grant execute on function public.create_line_link_code(), public.is_line_linked(), public.unlink_line(), public.list_line_seeds(), public.ack_line_seeds(uuid[]) to authenticated;
revoke all on function public.claim_line_link_code(text, text) from public, anon, authenticated;
grant execute on function public.claim_line_link_code(text, text) to service_role;
