-- 家庭练习：账号、积分、排行榜
-- 在 Supabase 后台 SQL Editor 里整段粘贴运行一次即可。可以重复运行。

-- 1. 家长（家庭）资料：每个登录账号一行
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '家长' check (char_length(nickname) between 1 and 20),
  created_at timestamptz not null default now()
);

-- 2. 孩子：只存昵称、年级、头像颜色；on_board 表示是否参加排行榜
create table if not exists public.kids (
  id uuid primary key,
  family_id uuid not null references public.profiles (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  grade int not null check (grade between 0 and 8),
  color text not null default '#1f6feb' check (color ~ '^#[0-9a-fA-F]{6}$'),
  on_board boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. 积分流水：只能新增，不能修改或删除（删除孩子时一起删除）
create table if not exists public.points (
  id bigint generated always as identity primary key,
  kid_id uuid not null references public.kids (id) on delete cascade,
  family_id uuid not null references public.profiles (id) on delete cascade,
  pts int not null check (pts between 1 and 50),
  reason text check (char_length(reason) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists points_created_idx on public.points (created_at);
create index if not exists points_kid_idx on public.points (kid_id);

-- 4. 整个家庭的学习数据（孩子档案、推荐任务、学习记录、错题本），用于换设备同步
create table if not exists public.app_state (
  family_id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint app_state_size check (pg_column_size(data) < 3000000)
);

-- 积分时间不能是未来，也不能早于 30 天前；family_id 一律设成当前登录的人
create or replace function public.points_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.family_id := auth.uid();
  if new.created_at is null or new.created_at > now() then new.created_at := now(); end if;
  if new.created_at < now() - interval '30 days' then new.created_at := now() - interval '30 days'; end if;
  return new;
end $$;
drop trigger if exists points_guard on public.points;
create trigger points_guard before insert on public.points for each row execute function public.points_guard();

-- 新注册的账号自动建一行家长资料（昵称来自注册时填写的内容）
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), '家长'), 20))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 行级安全：每个家庭只能读写自己的数据
alter table public.profiles enable row level security;
alter table public.kids enable row level security;
alter table public.points enable row level security;
alter table public.app_state enable row level security;

drop policy if exists "own profile read" on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
drop policy if exists "own profile delete" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own profile delete" on public.profiles for delete to authenticated using (id = auth.uid());

drop policy if exists "own kids" on public.kids;
create policy "own kids" on public.kids for all to authenticated using (family_id = auth.uid()) with check (family_id = auth.uid());

drop policy if exists "own points read" on public.points;
drop policy if exists "own points insert" on public.points;
create policy "own points read" on public.points for select to authenticated using (family_id = auth.uid());
create policy "own points insert" on public.points for insert to authenticated
  with check (exists (select 1 from public.kids k where k.id = kid_id and k.family_id = auth.uid()));

drop policy if exists "own state" on public.app_state;
create policy "own state" on public.app_state for all to authenticated using (family_id = auth.uid()) with check (family_id = auth.uid());

-- 排行榜：只返回昵称、年级、颜色、家庭昵称和积分，不返回任何账号信息
create or replace function public.kid_board(period text default 'week', grade_filter int default null)
returns table (rank bigint, nickname text, grade int, color text, family text, points bigint, days bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  with s as (
    select p.kid_id, sum(p.pts)::bigint as pts, count(distinct (p.created_at at time zone 'UTC')::date)::bigint as days
    from public.points p
    where period = 'all' or p.created_at >= date_trunc('week', now())
    group by p.kid_id
  )
  select rank() over (order by s.pts desc), k.nickname, k.grade, k.color, f.nickname, s.pts, s.days, k.family_id = auth.uid()
  from s
  join public.kids k on k.id = s.kid_id
  join public.profiles f on f.id = k.family_id
  where k.on_board and (grade_filter is null or k.grade = grade_filter)
  order by s.pts desc
  limit 100;
$$;

create or replace function public.family_board(period text default 'week')
returns table (rank bigint, family text, kids bigint, points bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  with s as (
    select p.family_id, sum(p.pts)::bigint as pts, count(distinct p.kid_id)::bigint as kids
    from public.points p
    join public.kids k on k.id = p.kid_id and k.on_board
    where period = 'all' or p.created_at >= date_trunc('week', now())
    group by p.family_id
  )
  select rank() over (order by s.pts desc), f.nickname, s.kids, s.pts, s.family_id = auth.uid()
  from s join public.profiles f on f.id = s.family_id
  order by s.pts desc
  limit 100;
$$;

revoke all on function public.kid_board(text, int) from public, anon;
revoke all on function public.family_board(text) from public, anon;
grant execute on function public.kid_board(text, int) to authenticated;
grant execute on function public.family_board(text) to authenticated;

-- 注销账号：删除自己的登录账号，家庭的所有数据会跟着删除（v0.13 新增）
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
