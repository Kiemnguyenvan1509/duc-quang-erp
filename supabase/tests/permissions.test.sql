-- Kiểm thử phân quyền: chạy bằng `npx supabase test db` (cần seed.sql đã nạp)
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- Đăng nhập giả lập theo email
create or replace function pg_temp.login_as(p_email text) returns void language plpgsql as $$
declare uid uuid;
begin
  select id into uid from auth.users where email = p_email;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- ===== SALES =====
select pg_temp.login_as('sale1@ducquang.local');
select is(public.permission_scope('sales', 'VIEW'), 'OWN', '#3 Sale chỉ xem báo giá của mình');
select ok(not public.has_permission('finance', 'CONFIRM_PAYMENT'), 'Sale không được xác nhận thanh toán');
select ok(not public.has_permission('finance', 'UPDATE'), 'Sale không được sửa công nợ');
select ok(not public.has_permission('system', 'VIEW'), 'Sale không vào Báo cáo & Hệ thống');
select throws_ok(
  $$ insert into public.role_permissions values ('SALES', 'finance', 'CONFIRM_PAYMENT', 'ALL') $$,
  '42501', null, 'Sale không tự cấp quyền được');
select ok(public.can_access('sales', 'VIEW', auth.uid(), null, null), 'Sale thấy bản ghi của mình');
select ok(not public.can_access('sales', 'VIEW', gen_random_uuid(), null, null), 'Sale không thấy bản ghi người khác');
reset role;

-- ===== SALES_MANAGER =====
select pg_temp.login_as('tpkd@ducquang.local');
select is(public.permission_scope('customers', 'VIEW'), 'ALL', '#2 TP Sale xem khách toàn công ty');
select ok(not public.has_permission('sales', 'APPROVE'), '#4 TP Sale không tự duyệt báo giá/hợp đồng');
reset role;

-- ===== DIRECTOR =====
select pg_temp.login_as('giamdoc@ducquang.local');
select ok(public.has_permission('sales', 'APPROVE'), '#4 Giám đốc duyệt báo giá & hợp đồng');
select ok(public.has_permission('warehouse', 'APPROVE'), '#6 Giám đốc duyệt xuất kho & điều chỉnh tồn');
select ok(public.has_permission('finance', 'DELETE'), '#9 Giám đốc được xóa/hủy');
select ok(public.has_permission('system', 'MANAGE'), 'Giám đốc quản trị hệ thống như Admin');
select ok(public.has_permission('customers', 'CREATE') and public.has_permission('sales', 'ASSIGN'), 'Giám đốc tạo/giao việc như Admin');
reset role;

-- ===== TECHNICAL_MANAGER / TECHNICIAN =====
select pg_temp.login_as('tpkt@ducquang.local');
select ok(public.has_permission('maintenance', 'APPROVE'), '#5 TP Kỹ thuật duyệt biên bản hoàn thành');
reset role;
select pg_temp.login_as('kythuat1@ducquang.local');
select is(public.permission_scope('maintenance', 'UPDATE'), 'ASSIGNED', 'Kỹ thuật viên chỉ sửa việc được giao');
reset role;

-- ===== ACCOUNTANT / WAREHOUSE / ADMIN =====
select pg_temp.login_as('ketoan@ducquang.local');
select ok(public.has_permission('finance', 'CONFIRM_PAYMENT'), 'Kế toán xác nhận thanh toán');
select ok(not public.has_permission('system', 'VIEW'), 'Kế toán không vào Báo cáo & Hệ thống');
reset role;
select pg_temp.login_as('tpkt@ducquang.local');
select ok(not public.has_permission('system', 'VIEW'), 'TP Kỹ thuật không vào Báo cáo & Hệ thống');
reset role;
select pg_temp.login_as('kho@ducquang.local');
select ok(not public.has_permission('warehouse', 'APPROVE'), '#6 Quản lý kho không tự duyệt xuất kho');
reset role;
select pg_temp.login_as('admin@ducquang.local');
select ok(not public.has_permission('finance', 'CONFIRM_PAYMENT'), 'Admin không xác nhận thanh toán');

-- Admin đổi quyền → có nhật ký
update public.role_permissions set scope = 'DEPARTMENT'
 where role_code = 'SALES' and module = 'customers' and action = 'VIEW';
select ok(exists (select 1 from public.audit_logs where table_name = 'role_permissions' and operation = 'UPDATE'),
  'Thay đổi phân quyền được ghi nhật ký');
reset role;

-- ===== Tài khoản bị khóa mất toàn bộ quyền =====
update public.profiles set status = 'locked' where email = 'sale1@ducquang.local';
select pg_temp.login_as('sale1@ducquang.local');
select ok(public.permission_scope('customers', 'VIEW') is null, 'Tài khoản bị khóa không còn quyền');
reset role;

select * from finish();
rollback;
