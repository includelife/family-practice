-- 已经运行过 schema.sql 的项目，升级到 v0.18 时在 SQL Editor 里整段运行这个文件。可以重复运行。
-- 1. 修复“同步没有成功”：明确允许登录的家长读写自己的表（较新的 Supabase 项目不会自动给权限）
-- 2. 排行榜：新增 my_ranks，显示自己孩子的名次（不在前 100 名也能看到）
-- 3. 家长可以清零自己孩子的积分
-- 4. 取消网页里的“注销账号”功能

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.kids, public.app_state to authenticated;
grant select, insert, delete on public.points to authenticated;
grant usage, select on all sequences in schema public to authenticated;

drop policy if exists "own points delete" on public.points;
create policy "own points delete" on public.points for delete to authenticated using (family_id = auth.uid());

create or replace function public.my_ranks(period text default 'week')
returns table (kid_id uuid, nickname text, grade int, points bigint, rank_all bigint, total_all bigint, rank_grade bigint, total_grade bigint)
language sql stable security definer set search_path = public as $$
  with s as (
    select p.kid_id, sum(p.pts)::bigint as pts
    from public.points p
    where period = 'all' or p.created_at >= date_trunc('week', now())
    group by p.kid_id
  ), r as (
    select k.id, k.nickname, k.grade, k.family_id, coalesce(s.pts, 0)::bigint as pts
    from public.kids k left join s on s.kid_id = k.id
    where k.on_board
  ), ranked as (
    select r.*,
      rank() over (order by r.pts desc) as ra, count(*) over () as ta,
      rank() over (partition by r.grade order by r.pts desc) as rg, count(*) over (partition by r.grade) as tg
    from r
  )
  select id, nickname, grade, pts, ra, ta, rg, tg from ranked where family_id = auth.uid();
$$;
revoke all on function public.my_ranks(text) from public, anon;
grant execute on function public.my_ranks(text) to authenticated;

drop function if exists public.delete_me();
