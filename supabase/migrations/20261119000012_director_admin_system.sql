-- =====================================================================
-- Điều chỉnh phân quyền (19/11/2026):
--  * Giám đốc có toàn bộ quyền của Quản trị hệ thống (thêm CREATE, UPDATE, ASSIGN,
--    EXPORT và system MANAGE), vẫn giữ APPROVE/DELETE như trước.
--  * "Báo cáo & Hệ thống" chỉ dành cho Giám đốc và Quản trị hệ thống: các role khác
--    bị gỡ quyền system. Xuất file ngay tại từng phân hệ vẫn giữ (#10).
--  * Tài khoản nhận tiền (bank_*) chỉ Giám đốc + Quản trị sửa; Kế toán không còn sửa.
-- =====================================================================

do $$
declare
  m public.app_module;
begin
  foreach m in array enum_range(null::public.app_module) loop
    perform public.grant_perms('DIRECTOR', m, 'ALL', '{VIEW,CREATE,UPDATE,DELETE,ASSIGN,EXPORT,APPROVE}');
  end loop;
  perform public.grant_perms('DIRECTOR', 'system', 'ALL', '{MANAGE}');
end $$;

delete from public.role_permissions
 where module = 'system' and role_code not in ('SUPER_ADMIN', 'DIRECTOR');

-- Kế toán không còn tự sửa tài khoản nhận tiền
drop policy if exists app_settings_bank on public.app_settings;

-- Thông báo lỗi phản ánh đúng người được quản trị
create or replace function public.require_manage()
returns void language plpgsql stable as $$
begin
  if not public.has_permission('system', 'MANAGE') then
    raise exception 'Chỉ Giám đốc hoặc Quản trị hệ thống được thực hiện' using errcode = '42501';
  end if;
end $$;

-- Không cho tự gỡ vai trò quản trị của chính mình (SUPER_ADMIN hoặc DIRECTOR)
create or replace function public.admin_set_roles(p_user uuid, p_roles text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage();
  if p_user = auth.uid() and not ('SUPER_ADMIN' = any (p_roles) or 'DIRECTOR' = any (p_roles)) then
    raise exception 'Không thể tự gỡ vai trò quản trị (Giám đốc / Quản trị hệ thống) của mình';
  end if;
  delete from public.user_roles where user_id = p_user and not (role_code = any (p_roles));
  insert into public.user_roles (user_id, role_code, granted_by)
  select p_user, r, auth.uid() from unnest(p_roles) r where r in (select code from public.roles)
  on conflict do nothing;
end $$;

-- Không cho gỡ quyền quản trị của SUPER_ADMIN và DIRECTOR (tránh khóa chết hệ thống)
create or replace function public.role_permissions_guard()
returns trigger language plpgsql as $$
begin
  if old.role_code in ('SUPER_ADMIN', 'DIRECTOR') and old.module = 'system' and old.action = 'MANAGE'
     and (tg_op = 'DELETE' or (new.role_code, new.module, new.action, new.scope) is distinct from (old.role_code, old.module, old.action, old.scope)) then
    raise exception 'Không được gỡ quyền quản trị hệ thống của vai trò %', old.role_code;
  end if;
  return coalesce(new, old);
end $$;

update public.roles
   set description = 'Toàn quyền như Quản trị hệ thống, xem báo cáo và phê duyệt'
 where code = 'DIRECTOR';

drop trigger if exists audit_care_activities on public.care_activities;
select public.enable_audit('public.care_activities');
