-- =====================================================================
-- ĐỨC QUANG ELEVATOR ERP · Nền tảng: người dùng, phân quyền 3 lớp, nhật ký
-- Role (vai trò) · Permission (thao tác) · Data Scope (phạm vi dữ liệu)
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Kiểu liệt kê ----------
create type public.app_module as enum (
  'dashboard',   -- Tổng quan
  'customers',   -- Khách hàng
  'sales',       -- Kinh doanh
  'projects',    -- Công trình
  'elevators',   -- Thang máy
  'maintenance', -- Bảo trì & Sửa chữa
  'dispatch',    -- Điều phối kỹ thuật
  'finance',     -- Công nợ & Thu chi
  'warehouse',   -- Kho vật tư
  'system'       -- Báo cáo & Hệ thống
);

create type public.app_action as enum (
  'VIEW', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE',
  'ASSIGN', 'EXPORT', 'CONFIRM_PAYMENT', 'MANAGE'
);

create type public.data_scope as enum ('OWN', 'ASSIGNED', 'DEPARTMENT', 'ALL', 'CUSTOM');

create type public.user_status as enum ('active', 'locked');

-- ---------- Bảng ----------
create table public.departments (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  name       text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null default '',
  username      text unique,
  email         text,
  phone         text,
  department_id uuid references public.departments (id),
  position      text,
  status        public.user_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on public.profiles (department_id);

create table public.roles (
  code        text primary key,
  name        text not null,
  description text,
  sort_order  int not null default 0
);

create table public.user_roles (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role_code  text not null references public.roles (code) on update cascade,
  granted_by uuid references public.profiles (id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role_code)
);
create index on public.user_roles (role_code);

-- MANAGE không tự bao hàm các quyền khác: mọi quyền được cấp tường minh
-- (tài liệu phân quyền mục 4.2: quyền nhạy cảm phải cấp riêng).
create table public.role_permissions (
  role_code text not null references public.roles (code) on delete cascade on update cascade,
  module    public.app_module not null,
  action    public.app_action not null,
  scope     public.data_scope not null default 'OWN',
  primary key (role_code, module, action)
);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   text,
  operation   text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  old_data    jsonb,
  new_data    jsonb,
  actor_id    uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index on public.audit_logs (table_name, record_id);
create index on public.audit_logs (actor_id, created_at desc);
create index on public.audit_logs (created_at desc);

-- ---------- Hàm tiện ích ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Thứ hạng phạm vi: dùng để chọn phạm vi rộng nhất khi user có nhiều role
create or replace function public.scope_rank(s public.data_scope)
returns int language sql immutable as $$
  select case s
    when 'ALL' then 4 when 'DEPARTMENT' then 3 when 'CUSTOM' then 2
    when 'ASSIGNED' then 1 else 0 end
$$;

-- Phạm vi rộng nhất của user hiện tại cho (module, action); NULL = không có quyền.
-- Tài khoản bị khóa luôn trả NULL.
create or replace function public.permission_scope(p_module public.app_module, p_action public.app_action)
returns public.data_scope
language sql stable security definer set search_path = public as $$
  select rp.scope
  from public.role_permissions rp
  join public.user_roles ur on ur.role_code = rp.role_code
  join public.profiles p on p.id = ur.user_id
  where ur.user_id = auth.uid()
    and p.status = 'active'
    and rp.module = p_module
    and rp.action = p_action
  order by public.scope_rank(rp.scope) desc
  limit 1
$$;

create or replace function public.has_permission(p_module public.app_module, p_action public.app_action)
returns boolean language sql stable as $$
  select public.permission_scope(p_module, p_action) is not null
$$;

create or replace function public.current_department_id()
returns uuid language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = auth.uid()
$$;

-- Kiểm tra một bản ghi có nằm trong phạm vi dữ liệu của user không.
--   OWN        : do mình tạo / phụ trách, hoặc được giao
--   ASSIGNED   : được giao
--   DEPARTMENT : thuộc phòng ban của mình (hoặc của mình)
--   ALL        : toàn bộ
--   CUSTOM     : tạm xử lý như OWN, cấu hình riêng sẽ bổ sung khi cần
create or replace function public.can_access(
  p_module      public.app_module,
  p_action      public.app_action,
  p_owner_id    uuid default null,
  p_assignee_id uuid default null,
  p_department  uuid default null
) returns boolean language plpgsql stable as $$
declare
  s public.data_scope := public.permission_scope(p_module, p_action);
  me uuid := auth.uid();
begin
  if s is null then return false; end if;
  return case s
    when 'ALL' then true
    when 'DEPARTMENT' then
      (p_department is not null and p_department = public.current_department_id())
      or p_owner_id = me or p_assignee_id = me
    when 'ASSIGNED' then p_assignee_id = me
    else p_owner_id = me or p_assignee_id = me
  end;
end $$;

-- Danh sách quyền của user hiện tại (giao diện dùng để ẩn/hiện menu, nút)
create or replace function public.my_permissions()
returns table (module public.app_module, action public.app_action, scope public.data_scope)
language sql stable security definer set search_path = public as $$
  select distinct on (rp.module, rp.action) rp.module, rp.action, rp.scope
  from public.role_permissions rp
  join public.user_roles ur on ur.role_code = rp.role_code
  join public.profiles p on p.id = ur.user_id
  where ur.user_id = auth.uid() and p.status = 'active'
  order by rp.module, rp.action, public.scope_rank(rp.scope) desc
$$;

-- ---------- Nhật ký thao tác ----------
create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rec_id text;
begin
  rec_id := coalesce(
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id',
    null
  );
  insert into public.audit_logs (table_name, record_id, operation, old_data, new_data)
  values (
    tg_table_name,
    rec_id,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

-- Gắn nhật ký cho một bảng: select public.enable_audit('public.customers');
create or replace function public.enable_audit(p_table regclass)
returns void language plpgsql as $$
begin
  execute format(
    'create trigger audit_%s after insert or update or delete on %s
       for each row execute function public.audit_trigger()',
    replace(p_table::text, 'public.', ''), p_table
  );
end $$;

select public.enable_audit('public.profiles');
select public.enable_audit('public.user_roles');
select public.enable_audit('public.role_permissions');

-- ---------- Tự tạo hồ sơ khi có tài khoản mới ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, username)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'username', '')
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.departments      enable row level security;
alter table public.profiles         enable row level security;
alter table public.roles            enable row level security;
alter table public.user_roles       enable row level security;
alter table public.role_permissions enable row level security;
alter table public.audit_logs       enable row level security;

-- Danh mục dùng chung: mọi người đăng nhập đều xem được
create policy departments_select on public.departments for select to authenticated using (true);
create policy departments_write on public.departments for all to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

create policy roles_select on public.roles for select to authenticated using (true);
create policy roles_write on public.roles for all to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

-- Hồ sơ nhân sự: cần để hiển thị người phụ trách, người được giao
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_permission('system', 'VIEW') or public.has_permission('system', 'MANAGE'));
create policy user_roles_write on public.user_roles for all to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

create policy role_permissions_select on public.role_permissions for select to authenticated using (true);
create policy role_permissions_write on public.role_permissions for all to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

-- Nhật ký: chỉ xem, không ai ghi/sửa trực tiếp (trigger ghi bằng security definer)
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.permission_scope('system', 'VIEW') = 'ALL' or public.has_permission('system', 'MANAGE'));
