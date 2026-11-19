-- =====================================================================
-- Cấu hình 8 role, phòng ban và ma trận quyền giai đoạn 1.
-- Quyết định doanh nghiệp xác nhận ngày 17/11/2026 (xem KE_HOACH_CODE.md mục 7):
--  #1 Giám đốc duyệt tất cả nghiệp vụ        #6 Giám đốc duyệt xuất kho & điều chỉnh tồn
--  #2 TP Sale xem khách toàn công ty          #7 Không tách Kế toán trưởng
--  #3 Sale chỉ xem báo giá của mình           #8 Không giới hạn chi nhánh
--  #4 Giám đốc duyệt báo giá & hợp đồng       #9 Xóa/hủy/khôi phục: Giám đốc + Admin
--  #5 TP Kỹ thuật duyệt biên bản hoàn thành   #10 Xuất file theo từng role (= phân hệ được xem, đúng phạm vi)
-- =====================================================================

insert into public.departments (code, name) values
  ('BGD',   'Ban Giám đốc'),
  ('QT',    'Quản trị hệ thống'),
  ('KD',    'Phòng Kinh doanh'),
  ('KT',    'Phòng Kỹ thuật'),
  ('KTOAN', 'Phòng Kế toán'),
  ('KHO',   'Kho vật tư');

insert into public.roles (code, name, description, sort_order) values
  ('SUPER_ADMIN',       'Quản trị hệ thống',      'Quản lý tài khoản, phân quyền và cấu hình hệ thống', 1),
  ('DIRECTOR',          'Giám đốc',               'Theo dõi doanh nghiệp, báo cáo và phê duyệt', 2),
  ('SALES_MANAGER',     'Trưởng phòng kinh doanh','Quản lý Sale, khách hàng, cơ hội, báo giá, hợp đồng, KPI', 3),
  ('SALES',             'Nhân viên kinh doanh',   'Chăm sóc khách, Lead được giao, báo giá, theo dõi hợp đồng', 4),
  ('TECHNICAL_MANAGER', 'Trưởng bộ phận kỹ thuật','Quản lý kỹ thuật viên, điều phối, bảo trì, sửa chữa', 5),
  ('TECHNICIAN',        'Nhân viên kỹ thuật',     'Thực hiện bảo trì, sửa chữa, cập nhật hồ sơ kỹ thuật', 6),
  ('ACCOUNTANT',        'Kế toán',                'Công nợ, thu chi, xác nhận thanh toán, đối soát', 7),
  ('WAREHOUSE_MANAGER', 'Quản lý kho',            'Vật tư, linh kiện, nhập xuất tồn', 8);

-- Hàm nạp quyền gọn: grant_perms(role, module, scope, actions[])
create or replace function public.grant_perms(
  p_role text, p_module public.app_module, p_scope public.data_scope, p_actions public.app_action[]
) returns void language sql as $$
  insert into public.role_permissions (role_code, module, action, scope)
  select p_role, p_module, a, p_scope from unnest(p_actions) a
  on conflict (role_code, module, action) do update set scope = excluded.scope
$$;

do $$
declare
  m public.app_module;
begin
  -- SUPER_ADMIN: quản trị kỹ thuật toàn hệ thống. Không có APPROVE và CONFIRM_PAYMENT
  -- (tài liệu 2.1: quản trị hệ thống không đồng nghĩa với phê duyệt tài chính).
  foreach m in array enum_range(null::public.app_module) loop
    perform public.grant_perms('SUPER_ADMIN', m, 'ALL', '{VIEW,CREATE,UPDATE,DELETE,ASSIGN}');
  end loop;
  perform public.grant_perms('SUPER_ADMIN', 'system', 'ALL', '{MANAGE}');

  -- DIRECTOR: xem toàn bộ (#1 duyệt tất cả, #4, #6), xóa/hủy/khôi phục (#9)
  foreach m in array enum_range(null::public.app_module) loop
    perform public.grant_perms('DIRECTOR', m, 'ALL', '{VIEW,APPROVE,DELETE}');
  end loop;

  -- SALES_MANAGER
  perform public.grant_perms('SALES_MANAGER', 'dashboard', 'DEPARTMENT', '{VIEW}');
  perform public.grant_perms('SALES_MANAGER', 'customers', 'ALL',        '{VIEW,CREATE,UPDATE,ASSIGN}'); -- #2
  perform public.grant_perms('SALES_MANAGER', 'sales',     'DEPARTMENT', '{VIEW,CREATE,UPDATE,ASSIGN}');
  perform public.grant_perms('SALES_MANAGER', 'projects',  'ALL',        '{VIEW}');
  perform public.grant_perms('SALES_MANAGER', 'elevators', 'ALL',        '{VIEW}');
  perform public.grant_perms('SALES_MANAGER', 'finance',   'DEPARTMENT', '{VIEW}');
  perform public.grant_perms('SALES_MANAGER', 'system',    'DEPARTMENT', '{VIEW}');

  -- SALES: chỉ dữ liệu của mình (#3). Không có CONFIRM_PAYMENT, không sửa công nợ.
  perform public.grant_perms('SALES', 'dashboard', 'OWN', '{VIEW}');
  perform public.grant_perms('SALES', 'customers', 'OWN', '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('SALES', 'sales',     'OWN', '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('SALES', 'projects',  'OWN', '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('SALES', 'elevators', 'OWN', '{VIEW}');
  perform public.grant_perms('SALES', 'finance',   'OWN', '{VIEW}');

  -- TECHNICAL_MANAGER (#5 duyệt biên bản hoàn thành)
  perform public.grant_perms('TECHNICAL_MANAGER', 'dashboard',   'DEPARTMENT', '{VIEW}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'customers',   'ALL', '{VIEW}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'projects',    'ALL', '{VIEW,CREATE,UPDATE,ASSIGN}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'elevators',   'ALL', '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'maintenance', 'ALL', '{VIEW,CREATE,UPDATE,ASSIGN,APPROVE}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'dispatch',    'ALL', '{VIEW,CREATE,UPDATE,ASSIGN}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'finance',     'ALL', '{VIEW}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'warehouse',   'ALL', '{VIEW}');
  perform public.grant_perms('TECHNICAL_MANAGER', 'system',      'DEPARTMENT', '{VIEW}');

  -- TECHNICIAN: chỉ việc được giao
  perform public.grant_perms('TECHNICIAN', 'dashboard',   'OWN',      '{VIEW}');
  perform public.grant_perms('TECHNICIAN', 'customers',   'ASSIGNED', '{VIEW}');
  perform public.grant_perms('TECHNICIAN', 'projects',    'ASSIGNED', '{VIEW,UPDATE}');
  perform public.grant_perms('TECHNICIAN', 'elevators',   'ASSIGNED', '{VIEW,UPDATE}');
  perform public.grant_perms('TECHNICIAN', 'maintenance', 'ASSIGNED', '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('TECHNICIAN', 'dispatch',    'OWN',      '{VIEW}');
  perform public.grant_perms('TECHNICIAN', 'warehouse',   'OWN',      '{VIEW,CREATE}');

  -- ACCOUNTANT: người duy nhất xác nhận tiền thực thu (#7 không tách kế toán trưởng)
  perform public.grant_perms('ACCOUNTANT', 'dashboard',   'DEPARTMENT', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'customers',   'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'sales',       'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'projects',    'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'elevators',   'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'maintenance', 'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'finance',     'ALL', '{VIEW,CREATE,UPDATE,CONFIRM_PAYMENT}');
  perform public.grant_perms('ACCOUNTANT', 'warehouse',   'ALL', '{VIEW}');
  perform public.grant_perms('ACCOUNTANT', 'system',      'DEPARTMENT', '{VIEW}');

  -- WAREHOUSE_MANAGER: lập phiếu; Giám đốc duyệt xuất kho & điều chỉnh tồn (#6)
  perform public.grant_perms('WAREHOUSE_MANAGER', 'dashboard', 'DEPARTMENT', '{VIEW}');
  perform public.grant_perms('WAREHOUSE_MANAGER', 'warehouse', 'ALL',        '{VIEW,CREATE,UPDATE}');
  perform public.grant_perms('WAREHOUSE_MANAGER', 'system',    'DEPARTMENT', '{VIEW}');

  -- #10 Xuất Excel/PDF theo từng role: mỗi role xuất được các phân hệ mình xem,
  -- với cùng phạm vi dữ liệu. Muốn chặn xuất ở đâu thì xóa dòng EXPORT tương ứng.
  insert into public.role_permissions (role_code, module, action, scope)
  select role_code, module, 'EXPORT', scope from public.role_permissions where action = 'VIEW'
  on conflict do nothing;
end $$;
