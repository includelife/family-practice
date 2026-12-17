-- 已经运行过 schema.sql 的项目，升级到 v0.13 时只需要在 SQL Editor 里运行这个文件。
-- 新增：家长可以在“家长中心 → 账号”里自己注销账号。

create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
