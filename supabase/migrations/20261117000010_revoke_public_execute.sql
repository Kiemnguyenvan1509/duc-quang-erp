-- Postgres cấp EXECUTE cho PUBLIC mặc định → anon vẫn gọi được hàm dù đã revoke từ anon.
-- Giữ nguyên quyền hiện có của authenticated / service_role (cấp tường minh), rồi thu của PUBLIC và anon.
-- Các hàm nội bộ đã khóa ở migration 5 vẫn khóa (authenticated không có quyền nên không được cấp lại).
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f'
  loop
    if has_function_privilege('authenticated', f, 'EXECUTE') then
      execute format('grant execute on function %s to authenticated', f);
    end if;
    if has_function_privilege('service_role', f, 'EXECUTE') then
      execute format('grant execute on function %s to service_role', f);
    end if;
    execute format('revoke execute on function %s from public, anon', f);
  end loop;
end $$;

grant execute on function public.public_elevator_info(text) to anon;
grant execute on function public.public_report_incident(text, public.incident_severity, text, text, text) to anon;

alter default privileges for role postgres in schema public revoke execute on functions from public;
alter default privileges for role postgres in schema public grant execute on functions to authenticated, service_role;
