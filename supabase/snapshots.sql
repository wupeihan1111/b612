-- B612 單字星球：進度時光機（每天一份快照，保留 7 天）
-- 在 Supabase 專案的 SQL Editor 貼上這整段，按 Run 執行一次就好。

create table if not exists public.snapshots (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        integer not null,                 -- App 的日期編號，一天一份
  state      jsonb not null,                   -- 那天第一次同步前的整份進度
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- 每個人只能讀寫、刪除自己的快照
alter table public.snapshots enable row level security;

create policy "read own snapshots"   on public.snapshots for select using (auth.uid() = user_id);
create policy "insert own snapshots" on public.snapshots for insert with check (auth.uid() = user_id);
create policy "update own snapshots" on public.snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own snapshots" on public.snapshots for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.snapshots to authenticated;
