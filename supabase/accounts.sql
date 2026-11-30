-- B612 單字星球：邀請碼註冊 + 刪除自己的帳號
-- 在 Supabase 專案的 SQL Editor 貼上這整段，按 Run 執行一次就好。
-- 想換邀請碼：只改下面 'B612-ROSE' 那一行再執行一次（大小寫不分）。

-- 1. 放邀請碼的表。開了 RLS 但沒有任何規則，所以網站和使用者都讀不到，只有資料庫自己看得到。
create table if not exists public.app_secrets (
  k text primary key,
  v text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

insert into public.app_secrets (k, v) values ('invite_code', 'B612-ROSE')
  on conflict (k) do update set v = excluded.v;

-- 2. 每次有人註冊，先檢查邀請碼；不對就整個擋下來，帳號不會建立。
create or replace function public.check_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  want text;
begin
  select v into want from public.app_secrets where k = 'invite_code';
  if want is null or upper(trim(coalesce(new.raw_user_meta_data->>'invite', ''))) <> upper(trim(want)) then
    raise exception 'INVITE_INVALID';
  end if;
  return new;
end;
$$;

drop trigger if exists check_invite on auth.users;
create trigger check_invite
  before insert on auth.users
  for each row execute function public.check_invite();

-- 3. 讓登入的人刪除「自己」的帳號。進度表和時光機會跟著一起刪掉（on delete cascade）。
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
