-- 已经运行过 schema.sql 的项目，升级到 v0.16 时在 SQL Editor 里运行这个文件。
-- 排行榜只排小朋友：去掉家庭榜，孩子榜不再返回家庭昵称。

drop function if exists public.family_board(text);
drop function if exists public.kid_board(text, int);

create or replace function public.kid_board(period text default 'week', grade_filter int default null)
returns table (rank bigint, nickname text, grade int, color text, points bigint, days bigint, mine boolean)
language sql stable security definer set search_path = public as $$
  with s as (
    select p.kid_id, sum(p.pts)::bigint as pts, count(distinct (p.created_at at time zone 'UTC')::date)::bigint as days
    from public.points p
    where period = 'all' or p.created_at >= date_trunc('week', now())
    group by p.kid_id
  )
  select rank() over (order by s.pts desc), k.nickname, k.grade, k.color, s.pts, s.days, k.family_id = auth.uid()
  from s
  join public.kids k on k.id = s.kid_id
  where k.on_board and (grade_filter is null or k.grade = grade_filter)
  order by s.pts desc
  limit 100;
$$;

revoke all on function public.kid_board(text, int) from public, anon;
grant execute on function public.kid_board(text, int) to authenticated;
