-- B612 單字星球：種子包與短碼（轉換站第二步，2026-12-07）
-- 在 Supabase 專案的 SQL Editor 貼上這整段，按 Run 執行一次就好；之後再執行也不會壞掉。
--
-- 執行完之後，另外執行下面這一行，把「你自己」設成可以建立種子包的人
-- （把 你的Email 換成你登入 B612 用的 Email；這個專案是公開的，Email 不要寫回這個檔案）：
--   insert into public.seed_admins (user_id) select id from auth.users where email = '你的Email' on conflict do nothing;
--
-- 規則：
--   · 一般使用者只能「用短碼看一眼」和「用短碼領取」，不能列出、修改或上傳種子包。
--   · 只有 seed_admins 裡的帳號能建立、列出、停用種子包。
--   · 所有表都開了 RLS 但沒有任何規則，網站不能直接讀寫，只能透過下面的函式。

-- 1. 誰可以建立種子包
create table if not exists public.seed_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.seed_admins enable row level security;
revoke all on public.seed_admins from anon, authenticated;

-- 2. 種子包
create table if not exists public.seed_packs (
  code text primary key,                       -- 例如 ROSE-7K2Q 這種格式：4 碼-4 碼，不用 0 O 1 I L 這些容易看錯的字
  name text not null,
  note text not null default '',               -- 給誰（只有作者看得到）
  words jsonb not null,                        -- [[英文, 詞性, 中文, 例句, 例句翻譯, 記憶法], ...]
  max_uses int,                                -- 可以領幾次；空的＝不限
  uses int not null default 0,
  disabled boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.seed_packs enable row level security;
revoke all on public.seed_packs from anon, authenticated;

-- 3. 誰領過哪一包（同一個人重複領不會多算次數）
create table if not exists public.seed_pack_claims (
  code text references public.seed_packs(code) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.seed_pack_claims enable row level security;
revoke all on public.seed_pack_claims from anon, authenticated;

-- 4. 現在登入的人是不是作者
create or replace function public.is_seed_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.seed_admins where user_id = auth.uid());
$$;

-- 5. 建立種子包（只有作者）：回傳短碼
create or replace function public.create_seed_pack(p_name text, p_note text, p_words jsonb, p_max_uses int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  new_code text;
  i int;
begin
  if not public.is_seed_admin() then
    raise exception 'NOT_ADMIN';
  end if;
  if p_words is null or jsonb_typeof(p_words) <> 'array' or jsonb_array_length(p_words) = 0 or jsonb_array_length(p_words) > 500 then
    raise exception 'BAD_WORDS';
  end if;
  if length(p_words::text) > 400000 then
    raise exception 'TOO_BIG';
  end if;
  loop
    new_code := '';
    for i in 1..8 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      if i = 4 then new_code := new_code || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.seed_packs where code = new_code);
  end loop;
  insert into public.seed_packs (code, name, note, words, max_uses, created_by)
  values (new_code, left(coalesce(nullif(trim(p_name), ''), '種子包'), 40), left(coalesce(p_note, ''), 60), p_words,
          case when p_max_uses is null or p_max_uses < 1 then null else p_max_uses end, auth.uid());
  return new_code;
end;
$$;

-- 6. 用短碼看一眼（不會算一次領取）：名稱、字數、前幾個字
create or replace function public.peek_seed_pack(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  pk public.seed_packs;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if length(c) = 8 then c := substr(c, 1, 4) || '-' || substr(c, 5, 4); end if;
  select * into pk from public.seed_packs where code = c;
  if not found then raise exception 'PACK_NOT_FOUND'; end if;
  if pk.disabled then raise exception 'PACK_DISABLED'; end if;
  if pk.max_uses is not null and pk.uses >= pk.max_uses
     and not exists (select 1 from public.seed_pack_claims where code = c and user_id = auth.uid()) then
    raise exception 'PACK_USED_UP';
  end if;
  return jsonb_build_object('code', c, 'name', pk.name, 'count', jsonb_array_length(pk.words),
    'sample', (select jsonb_agg(w->>0) from (select w from jsonb_array_elements(pk.words) w limit 8) s));
end;
$$;

-- 7. 用短碼領取：回傳整包單字，並記一次領取（同一個人重複領不多算）
create or replace function public.claim_seed_pack(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  pk public.seed_packs;
  again boolean;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if length(c) = 8 then c := substr(c, 1, 4) || '-' || substr(c, 5, 4); end if;
  select * into pk from public.seed_packs where code = c for update;
  if not found then raise exception 'PACK_NOT_FOUND'; end if;
  if pk.disabled then raise exception 'PACK_DISABLED'; end if;
  again := exists (select 1 from public.seed_pack_claims where code = c and user_id = auth.uid());
  if not again then
    if pk.max_uses is not null and pk.uses >= pk.max_uses then raise exception 'PACK_USED_UP'; end if;
    insert into public.seed_pack_claims (code, user_id) values (c, auth.uid());
    update public.seed_packs set uses = uses + 1 where code = c;
  end if;
  return jsonb_build_object('code', c, 'name', pk.name, 'words', pk.words, 'again', again);
end;
$$;

-- 8. 作者看自己做過的種子包（第三步的管理清單會用到）
create or replace function public.list_seed_packs()
returns table (code text, name text, note text, word_count int, uses int, max_uses int, disabled boolean, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_seed_admin() then raise exception 'NOT_ADMIN'; end if;
  return query select p.code, p.name, p.note, jsonb_array_length(p.words), p.uses, p.max_uses, p.disabled, p.created_at
    from public.seed_packs p order by p.created_at desc;
end;
$$;

-- 9. 作者停用／重新啟用一包
create or replace function public.set_seed_pack_disabled(p_code text, p_disabled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_seed_admin() then raise exception 'NOT_ADMIN'; end if;
  update public.seed_packs set disabled = p_disabled where code = p_code;
end;
$$;

-- 只讓登入的人呼叫這些函式
revoke all on function public.is_seed_admin() from public, anon;
revoke all on function public.create_seed_pack(text, text, jsonb, int) from public, anon;
revoke all on function public.peek_seed_pack(text) from public, anon;
revoke all on function public.claim_seed_pack(text) from public, anon;
revoke all on function public.list_seed_packs() from public, anon;
revoke all on function public.set_seed_pack_disabled(text, boolean) from public, anon;
grant execute on function public.is_seed_admin() to authenticated;
grant execute on function public.create_seed_pack(text, text, jsonb, int) to authenticated;
grant execute on function public.peek_seed_pack(text) to authenticated;
grant execute on function public.claim_seed_pack(text) to authenticated;
grant execute on function public.list_seed_packs() to authenticated;
grant execute on function public.set_seed_pack_disabled(text, boolean) to authenticated;
