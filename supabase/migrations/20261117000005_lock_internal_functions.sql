-- Hàm nội bộ (chỉ trigger / cron / hàm khác gọi): không cho gọi trực tiếp qua API.
-- Các hàm dùng trong RLS (has_permission, can_access, customer_owner…) vẫn phải giữ quyền EXECUTE.
do $$
declare f text;
begin
  foreach f in array array[
    'public.notify(uuid, text, text, text, text, text)',
    'public.notify_role(text, text, text, text, text, text)',
    'public.generate_maintenance_orders(uuid, uuid)',
    'public.generate_receivables(uuid, uuid)',
    'public.run_daily_jobs()',
    'public.recalc_receivable(uuid)',
    'public.recalc_payable(uuid)',
    'public.quotation_recalc(uuid)',
    'public.users_with_role(text)',
    'public.grant_perms(text, public.app_module, public.data_scope, public.app_action[])',
    'public.enable_audit(regclass)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
