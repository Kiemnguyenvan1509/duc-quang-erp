-- =====================================================================
-- ĐỢT 1 · Khách hàng (CRM) · Kinh doanh (cơ hội, báo giá, hợp đồng)
--         Công trình · Hồ sơ thang máy
-- Nguyên tắc: nhập liệu một lần, quản lý theo thiết bị, có dấu vết,
-- không xóa cứng (xóa mềm qua RPC, chỉ Giám đốc + Admin).
-- =====================================================================

-- ---------- Kiểu liệt kê ----------
create type public.customer_kind   as enum ('company', 'individual');
create type public.customer_source as enum ('new', 'returning', 'referral', 'external');
create type public.activity_type   as enum ('call', 'meeting', 'survey', 'email', 'message', 'note');
create type public.opportunity_stage as enum (
  'received',          -- 1. Nhận khách hàng
  'consulting',        -- 2. Gọi điện tư vấn
  'need_recorded',     -- 3. Ghi nhận nhu cầu
  'survey_scheduled',  -- 4. Đặt lịch khảo sát
  'quoted',            -- 5. Gửi báo giá
  'negotiating',       -- 6. Theo dõi & đàm phán
  'won',               -- 7. Ký hợp đồng
  'handed_over',       -- 8. Chuyển bộ phận triển khai
  'lost'               -- Thất bại
);
create type public.quotation_status as enum (
  'draft', 'pending_approval', 'approved', 'rejected', 'sent', 'accepted', 'declined', 'cancelled'
);
create type public.contract_type   as enum ('installation', 'maintenance', 'repair', 'parts');
create type public.contract_status as enum (
  'draft', 'pending_approval', 'approved', 'rejected', 'active', 'completed', 'cancelled'
);
create type public.project_status  as enum ('planning', 'installing', 'testing', 'handed_over', 'on_hold', 'cancelled');
create type public.elevator_origin as enum ('ducquang', 'takeover', 'repair_only');
create type public.elevator_status as enum ('operating', 'faulty', 'stopped', 'decommissioned');

-- ---------- Mã chứng từ tự sinh ----------
create sequence public.customer_code_seq;
create sequence public.opportunity_code_seq;
create sequence public.quotation_code_seq;
create sequence public.contract_code_seq;
create sequence public.project_code_seq;
create sequence public.elevator_code_seq;

-- ---------- Hàm dùng chung ----------
-- Phòng ban của bản ghi = phòng ban của người phụ trách
create or replace function public.fill_owner_department()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null then
    new.department_id := (select department_id from public.profiles where id = new.owner_id);
  end if;
  return new;
end $$;

-- Chỉ người có quyền DELETE mới đổi deleted_at (tg_argv[0] = phân hệ)
create or replace function public.guard_soft_delete()
returns trigger language plpgsql as $$
begin
  if new.deleted_at is distinct from old.deleted_at
     and not public.has_permission(tg_argv[0]::public.app_module, 'DELETE') then
    raise exception 'Bạn không có quyền xóa hoặc khôi phục dữ liệu' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------- KHÁCH HÀNG ----------
create table public.customers (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique default 'KH' || lpad(nextval('public.customer_code_seq')::text, 5, '0'),
  name             text not null check (length(trim(name)) > 0),
  kind             public.customer_kind not null default 'company',
  source           public.customer_source not null default 'new',
  source_note      text,
  phone            text not null,
  -- Chuẩn hóa để chống trùng: chỉ giữ số, +84 → 0
  phone_normalized text generated always as (
    regexp_replace(regexp_replace(phone, '\D', '', 'g'), '^84', '0')
  ) stored,
  email            text,
  address          text,
  tax_code         text,
  contact_name     text,
  contact_title    text,
  need_note        text,
  owner_id         uuid references public.profiles (id) default auth.uid(),
  department_id    uuid references public.departments (id),
  assigned_at      timestamptz default now(),
  last_activity_at timestamptz,
  next_follow_up_at timestamptz,
  created_by       uuid references public.profiles (id) default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);
create unique index customers_phone_unique on public.customers (phone_normalized) where deleted_at is null;
create index on public.customers (owner_id);
create index on public.customers (next_follow_up_at);

create table public.customer_assignments (
  id          bigint generated always as identity primary key,
  customer_id uuid not null references public.customers (id) on delete cascade,
  from_user   uuid references public.profiles (id),
  to_user     uuid references public.profiles (id),
  reason      text,
  assigned_by uuid references public.profiles (id) default auth.uid(),
  assigned_at timestamptz not null default now()
);
create index on public.customer_assignments (customer_id);

create table public.care_activities (
  id                uuid primary key default gen_random_uuid(),
  customer_id       uuid not null references public.customers (id),
  opportunity_id    uuid,
  type              public.activity_type not null default 'call',
  content           text not null check (length(trim(content)) > 0),
  occurred_at       timestamptz not null default now(),
  next_follow_up_at timestamptz,
  created_by        uuid not null references public.profiles (id) default auth.uid(),
  created_at        timestamptz not null default now()
);
create index on public.care_activities (customer_id, occurred_at desc);

-- ---------- CƠ HỘI KINH DOANH (pipeline 8 bước) ----------
create table public.opportunities (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique default 'CH' || lpad(nextval('public.opportunity_code_seq')::text, 5, '0'),
  customer_id      uuid not null references public.customers (id),
  title            text not null,
  stage            public.opportunity_stage not null default 'received',
  expected_value   numeric(15, 0) not null default 0 check (expected_value >= 0),
  elevator_count   int not null default 1 check (elevator_count >= 0),
  next_action_at   timestamptz,
  next_action_note text,
  lost_reason      text,
  closed_at        timestamptz,
  owner_id         uuid references public.profiles (id) default auth.uid(),
  department_id    uuid references public.departments (id),
  created_by       uuid references public.profiles (id) default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);
create index on public.opportunities (owner_id, stage);
create index on public.opportunities (customer_id);
alter table public.care_activities
  add constraint care_activities_opportunity_fk foreign key (opportunity_id) references public.opportunities (id);

-- ---------- BÁO GIÁ ----------
create table public.quotations (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique default 'BG' || to_char(now(), 'YY') || '-' || lpad(nextval('public.quotation_code_seq')::text, 4, '0'),
  customer_id    uuid not null references public.customers (id),
  opportunity_id uuid references public.opportunities (id),
  title          text not null,
  status         public.quotation_status not null default 'draft',
  subtotal       numeric(15, 0) not null default 0,
  discount       numeric(15, 0) not null default 0 check (discount >= 0),
  vat_rate       numeric(5, 2) not null default 8 check (vat_rate between 0 and 100),
  total          numeric(15, 0) not null default 0,
  valid_until    date,
  note           text,
  approved_by    uuid references public.profiles (id),
  approved_at    timestamptz,
  approval_note  text,
  sent_at        timestamptz,
  owner_id       uuid references public.profiles (id) default auth.uid(),
  department_id  uuid references public.departments (id),
  created_by     uuid references public.profiles (id) default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index on public.quotations (owner_id, status);
create index on public.quotations (customer_id);

create table public.quotation_items (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  sort_order   int not null default 0,
  description  text not null,
  unit         text not null default 'bộ',
  quantity     numeric(12, 2) not null default 1 check (quantity > 0),
  unit_price   numeric(15, 0) not null default 0 check (unit_price >= 0),
  amount       numeric(15, 0) generated always as (round(quantity * unit_price)) stored
);
create index on public.quotation_items (quotation_id);

-- ---------- HỢP ĐỒNG ----------
create table public.contracts (
  id                         uuid primary key default gen_random_uuid(),
  code                       text not null unique default 'HD' || to_char(now(), 'YY') || '-' || lpad(nextval('public.contract_code_seq')::text, 4, '0'),
  contract_type              public.contract_type not null,
  customer_id                uuid not null references public.customers (id),
  quotation_id               uuid references public.quotations (id),
  opportunity_id             uuid references public.opportunities (id),
  title                      text not null,
  status                     public.contract_status not null default 'draft',
  value                      numeric(15, 0) not null default 0 check (value >= 0),
  vat_rate                   numeric(5, 2) not null default 8,
  signed_date                date,
  start_date                 date,
  end_date                   date,
  maintenance_interval_months int check (maintenance_interval_months between 1 and 12),
  approved_by                uuid references public.profiles (id),
  approved_at                timestamptz,
  approval_note              text,
  handed_over_at             timestamptz,
  note                       text,
  owner_id                   uuid references public.profiles (id) default auth.uid(),
  department_id              uuid references public.departments (id),
  created_by                 uuid references public.profiles (id) default auth.uid(),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  deleted_at                 timestamptz,
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index on public.contracts (owner_id, status);
create index on public.contracts (customer_id);
create index on public.contracts (end_date);

create table public.contract_payment_terms (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  seq         int not null,
  name        text not null,
  percent     numeric(5, 2),
  amount      numeric(15, 0) not null check (amount >= 0),
  due_date    date,
  condition_note text,
  unique (contract_id, seq)
);

-- ---------- CHỈ TIÊU DOANH SỐ (KPI Sale) ----------
create table public.sales_targets (
  user_id       uuid not null references public.profiles (id),
  month         date not null check (extract(day from month) = 1),
  target_amount numeric(15, 0) not null check (target_amount >= 0),
  primary key (user_id, month)
);

-- ---------- CÔNG TRÌNH ----------
create table public.projects (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique default 'CT' || lpad(nextval('public.project_code_seq')::text, 5, '0'),
  name              text not null,
  customer_id       uuid not null references public.customers (id),
  contract_id       uuid references public.contracts (id),
  address           text,
  status            public.project_status not null default 'planning',
  elevator_count    int not null default 1,
  start_date        date,
  expected_handover date,
  handover_date     date,
  progress          int not null default 0 check (progress between 0 and 100),
  sale_owner_id     uuid references public.profiles (id),
  technical_lead_id uuid references public.profiles (id),
  note              text,
  created_by        uuid references public.profiles (id) default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz
);
create index on public.projects (customer_id);
create index on public.projects (technical_lead_id);

-- ---------- THANG MÁY ----------
create table public.elevators (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique default 'TM' || lpad(nextval('public.elevator_code_seq')::text, 5, '0'),
  customer_id             uuid not null references public.customers (id),
  project_id              uuid references public.projects (id),
  origin                  public.elevator_origin not null default 'ducquang',
  original_installer      text,
  brand                   text,
  model                   text,
  elevator_kind           text,
  capacity_kg             int check (capacity_kg > 0),
  speed_mps               numeric(4, 2),
  floors                  int check (floors > 0),
  location                text,
  serial_no               text,
  handover_date           date,
  warranty_until          date,
  maintenance_contract_id uuid references public.contracts (id),
  technician_id           uuid references public.profiles (id),
  status                  public.elevator_status not null default 'operating',
  note                    text,
  created_by              uuid references public.profiles (id) default auth.uid(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  deleted_at              timestamptz
);
create index on public.elevators (customer_id);
create index on public.elevators (project_id);
create index on public.elevators (technician_id);

create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  note       text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value, note) values
  ('lead_uncontacted_hours', '24', 'Cảnh báo khách chưa được liên hệ sau số giờ'),
  ('no_activity_days',      '14', 'Cảnh báo khách không có hoạt động chăm sóc sau số ngày'),
  ('contract_expiring_days','30', 'Cảnh báo hợp đồng sắp hết hạn trong số ngày');

-- =====================================================================
-- Hàm hỗ trợ RLS (security definer để tránh vòng lặp policy giữa các bảng)
-- =====================================================================
create or replace function public.customer_owner(p_customer uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select owner_id from public.customers where id = p_customer
$$;

create or replace function public.customer_department(p_customer uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select department_id from public.customers where id = p_customer
$$;

-- Kỹ thuật viên "được giao" khách hàng khi phụ trách thang máy / công trình của khách
create or replace function public.is_assigned_to_customer(p_customer uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.elevators where customer_id = p_customer and technician_id = auth.uid() and deleted_at is null)
      or exists (select 1 from public.projects  where customer_id = p_customer and technical_lead_id = auth.uid() and deleted_at is null)
$$;

create or replace function public.can_see_customer(p_customer uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.customers c
    where c.id = p_customer
      and (c.deleted_at is null or public.has_permission('customers', 'DELETE'))
      and public.can_access('customers', 'VIEW', c.owner_id,
            case when public.is_assigned_to_customer(c.id) then auth.uid() end, c.department_id)
  )
$$;

-- =====================================================================
-- Trigger nghiệp vụ
-- =====================================================================
create trigger customers_updated_at     before update on public.customers     for each row execute function public.set_updated_at();
create trigger opportunities_updated_at before update on public.opportunities for each row execute function public.set_updated_at();
create trigger quotations_updated_at    before update on public.quotations    for each row execute function public.set_updated_at();
create trigger contracts_updated_at     before update on public.contracts     for each row execute function public.set_updated_at();
create trigger projects_updated_at      before update on public.projects      for each row execute function public.set_updated_at();
create trigger elevators_updated_at     before update on public.elevators     for each row execute function public.set_updated_at();

create trigger customers_department     before insert or update of owner_id on public.customers     for each row execute function public.fill_owner_department();
create trigger opportunities_department before insert or update of owner_id on public.opportunities for each row execute function public.fill_owner_department();
create trigger quotations_department    before insert or update of owner_id on public.quotations    for each row execute function public.fill_owner_department();
create trigger contracts_department     before insert or update of owner_id on public.contracts     for each row execute function public.fill_owner_department();

create trigger customers_soft_delete     before update of deleted_at on public.customers     for each row execute function public.guard_soft_delete('customers');
create trigger opportunities_soft_delete before update of deleted_at on public.opportunities for each row execute function public.guard_soft_delete('sales');
create trigger quotations_soft_delete    before update of deleted_at on public.quotations    for each row execute function public.guard_soft_delete('sales');
create trigger contracts_soft_delete     before update of deleted_at on public.contracts     for each row execute function public.guard_soft_delete('sales');
create trigger projects_soft_delete      before update of deleted_at on public.projects      for each row execute function public.guard_soft_delete('projects');
create trigger elevators_soft_delete     before update of deleted_at on public.elevators     for each row execute function public.guard_soft_delete('elevators');

-- Giao / chuyển giao khách hàng: cần quyền ASSIGN, lưu lịch sử
create or replace function public.customers_guard_owner()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() and auth.uid() is not null
       and not public.has_permission('customers', 'ASSIGN') then
      raise exception 'Bạn chỉ được tạo khách hàng do chính mình phụ trách' using errcode = '42501';
    end if;
  elsif new.owner_id is distinct from old.owner_id then
    if auth.uid() is not null and not public.has_permission('customers', 'ASSIGN') then
      raise exception 'Bạn không có quyền chuyển giao khách hàng' using errcode = '42501';
    end if;
    new.assigned_at := now();
  end if;
  return new;
end $$;
create trigger customers_owner_guard before insert or update of owner_id on public.customers
  for each row execute function public.customers_guard_owner();

create or replace function public.customers_log_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id then
    insert into public.customer_assignments (customer_id, from_user, to_user, reason)
    values (new.id, case when tg_op = 'UPDATE' then old.owner_id end, new.owner_id,
            nullif(current_setting('app.assign_reason', true), ''));
  end if;
  return null;
end $$;
create trigger customers_assignment_log after insert or update of owner_id on public.customers
  for each row execute function public.customers_log_assignment();

-- Hoạt động chăm sóc → cập nhật lần chăm sóc gần nhất và lịch gọi lại
create or replace function public.care_activity_touch_customer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.customers
     set last_activity_at  = greatest(coalesce(last_activity_at, new.occurred_at), new.occurred_at),
         next_follow_up_at = new.next_follow_up_at
   where id = new.customer_id;
  if new.opportunity_id is not null and new.next_follow_up_at is not null then
    update public.opportunities set next_action_at = new.next_follow_up_at where id = new.opportunity_id;
  end if;
  return null;
end $$;
create trigger care_activities_touch after insert on public.care_activities
  for each row execute function public.care_activity_touch_customer();

-- Tổng tiền báo giá = tổng dòng − chiết khấu + VAT
create or replace function public.quotation_recalc(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.quotations q
     set subtotal = s.subtotal,
         total = round(greatest(s.subtotal - q.discount, 0) * (1 + q.vat_rate / 100))
    from (select coalesce(sum(amount), 0) as subtotal from public.quotation_items where quotation_id = p_id) s
   where q.id = p_id
$$;

create or replace function public.quotation_items_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  qid uuid := coalesce(new.quotation_id, old.quotation_id);
  st public.quotation_status;
begin
  select status into st from public.quotations where id = qid;
  if st not in ('draft', 'rejected') then
    raise exception 'Báo giá đã gửi duyệt hoặc đã duyệt, không được sửa nội dung' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.quotation_id <> old.quotation_id then
    raise exception 'Không được chuyển dòng sang báo giá khác';
  end if;
  perform public.quotation_recalc(qid);
  return null;
end $$;
create trigger quotation_items_recalc after insert or update or delete on public.quotation_items
  for each row execute function public.quotation_items_changed();

-- Luồng trạng thái báo giá. Duyệt/từ chối chỉ người có quyền APPROVE (Giám đốc).
create or replace function public.quotations_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Báo giá mới phải ở trạng thái nháp'; end if;
    return new;
  end if;

  if new.status in ('approved', 'rejected') and new.status <> old.status
     and not public.has_permission('sales', 'APPROVE') then
    raise exception 'Chỉ người có thẩm quyền mới được duyệt báo giá' using errcode = '42501';
  end if;

  if new.status <> old.status and not (
       (old.status = 'draft'            and new.status in ('pending_approval', 'cancelled'))
    or (old.status = 'pending_approval' and new.status in ('approved', 'rejected', 'draft'))
    or (old.status = 'rejected'         and new.status in ('draft', 'cancelled'))
    or (old.status = 'approved'         and new.status in ('sent', 'cancelled'))
    or (old.status = 'sent'             and new.status in ('accepted', 'declined'))
  ) then
    raise exception 'Không thể chuyển báo giá từ "%" sang "%"', old.status, new.status;
  end if;

  -- Khóa nội dung khi không còn ở nháp / bị từ chối
  if old.status not in ('draft', 'rejected')
     and (new.discount, new.vat_rate, new.customer_id, new.title)
         is distinct from (old.discount, old.vat_rate, old.customer_id, old.title) then
    raise exception 'Báo giá đã gửi duyệt hoặc đã duyệt, không được sửa nội dung' using errcode = '42501';
  end if;

  if new.status = 'sent' and old.status <> 'sent' then new.sent_at := now(); end if;
  if (new.discount, new.vat_rate) is distinct from (old.discount, old.vat_rate) then
    new.total := round(greatest(new.subtotal - new.discount, 0) * (1 + new.vat_rate / 100));
  end if;
  return new;
end $$;
create trigger quotations_status_guard before insert or update on public.quotations
  for each row execute function public.quotations_guard();

-- Luồng trạng thái hợp đồng. Duyệt chỉ Giám đốc; ký (active) cần ngày ký.
create or replace function public.contracts_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'Hợp đồng mới phải ở trạng thái nháp'; end if;
    return new;
  end if;

  if new.status in ('approved', 'rejected') and new.status <> old.status
     and not public.has_permission('sales', 'APPROVE') then
    raise exception 'Chỉ người có thẩm quyền mới được duyệt hợp đồng' using errcode = '42501';
  end if;

  if new.status <> old.status and not (
       (old.status = 'draft'            and new.status in ('pending_approval', 'cancelled'))
    or (old.status = 'pending_approval' and new.status in ('approved', 'rejected', 'draft'))
    or (old.status = 'rejected'         and new.status in ('draft', 'cancelled'))
    or (old.status = 'approved'         and new.status in ('active', 'cancelled'))
    or (old.status = 'active'           and new.status in ('completed', 'cancelled'))
  ) then
    raise exception 'Không thể chuyển hợp đồng từ "%" sang "%"', old.status, new.status;
  end if;

  if new.status = 'active' and new.signed_date is null then
    raise exception 'Cần nhập ngày ký trước khi kích hoạt hợp đồng';
  end if;

  if old.status not in ('draft', 'rejected')
     and (new.value, new.contract_type, new.customer_id, new.maintenance_interval_months)
         is distinct from (old.value, old.contract_type, old.customer_id, old.maintenance_interval_months) then
    raise exception 'Hợp đồng đã gửi duyệt hoặc đã duyệt, không được sửa giá trị và điều khoản' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger contracts_status_guard before insert or update on public.contracts
  for each row execute function public.contracts_guard();

create or replace function public.payment_terms_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare st public.contract_status;
begin
  select status into st from public.contracts where id = coalesce(new.contract_id, old.contract_id);
  if st not in ('draft', 'rejected') then
    raise exception 'Hợp đồng đã gửi duyệt hoặc đã duyệt, không được sửa đợt thanh toán' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger contract_payment_terms_guard before insert or update or delete on public.contract_payment_terms
  for each row execute function public.payment_terms_guard();

-- =====================================================================
-- RPC nghiệp vụ
-- =====================================================================

-- Kiểm tra trùng số điện thoại: cho biết khách đã tồn tại và ai đang chăm sóc
create or replace function public.find_customer_by_phone(p_phone text)
returns table (id uuid, code text, name text, owner_name text, is_visible boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.code, c.name, p.full_name, public.can_see_customer(c.id)
    from public.customers c
    left join public.profiles p on p.id = c.owner_id
   where c.deleted_at is null
     and (public.has_permission('customers', 'VIEW') or public.has_permission('customers', 'CREATE'))
     and c.phone_normalized = regexp_replace(regexp_replace(p_phone, '\D', '', 'g'), '^84', '0')
     and length(regexp_replace(p_phone, '\D', '', 'g')) >= 8
$$;

-- Chuyển giao khách hàng (thủ công) kèm lý do
create or replace function public.assign_customer(p_customer uuid, p_to uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('customers', 'ASSIGN') then
    raise exception 'Bạn không có quyền giao khách hàng' using errcode = '42501';
  end if;
  if not public.can_access('customers', 'ASSIGN', public.customer_owner(p_customer), null, public.customer_department(p_customer)) then
    raise exception 'Khách hàng ngoài phạm vi quản lý của bạn' using errcode = '42501';
  end if;
  perform set_config('app.assign_reason', coalesce(p_reason, ''), true);
  update public.customers set owner_id = p_to where id = p_customer and deleted_at is null;
  update public.opportunities set owner_id = p_to
   where customer_id = p_customer and stage not in ('won', 'handed_over', 'lost') and deleted_at is null;
end $$;

-- Giao tự động: Sale đang hoạt động có ít khách đang mở nhất
create or replace function public.auto_assign_customer(p_customer uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  select p.id into v_to
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id and ur.role_code = 'SALES'
   where p.status = 'active'
   order by (select count(*) from public.opportunities o
              where o.owner_id = p.id and o.deleted_at is null
                and o.stage not in ('won', 'handed_over', 'lost')),
            random()
   limit 1;
  if v_to is null then raise exception 'Chưa có nhân viên kinh doanh đang hoạt động'; end if;
  perform public.assign_customer(p_customer, v_to, 'Giao tự động');
  return v_to;
end $$;

-- Duyệt / từ chối báo giá
create or replace function public.approve_quotation(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('sales', 'APPROVE') then
    raise exception 'Bạn không có quyền duyệt báo giá' using errcode = '42501';
  end if;
  update public.quotations
     set status = case when p_approve then 'approved'::public.quotation_status else 'rejected' end,
         approved_by = auth.uid(), approved_at = now(), approval_note = p_note
   where id = p_id and status = 'pending_approval' and deleted_at is null;
  if not found then raise exception 'Báo giá không ở trạng thái chờ duyệt'; end if;
end $$;

-- Duyệt / từ chối hợp đồng
create or replace function public.approve_contract(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('sales', 'APPROVE') then
    raise exception 'Bạn không có quyền duyệt hợp đồng' using errcode = '42501';
  end if;
  update public.contracts
     set status = case when p_approve then 'approved'::public.contract_status else 'rejected' end,
         approved_by = auth.uid(), approved_at = now(), approval_note = p_note
   where id = p_id and status = 'pending_approval' and deleted_at is null;
  if not found then raise exception 'Hợp đồng không ở trạng thái chờ duyệt'; end if;
end $$;

-- Chuyển bộ phận triển khai: hợp đồng lắp đặt sinh công trình (nhập liệu một lần)
create or replace function public.handover_contract(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  c public.contracts;
  v_project uuid;
begin
  select * into c from public.contracts where id = p_id and deleted_at is null;
  if not found then raise exception 'Không tìm thấy hợp đồng'; end if;
  if not public.can_access('sales', 'UPDATE', c.owner_id, null, c.department_id) then
    raise exception 'Bạn không có quyền với hợp đồng này' using errcode = '42501';
  end if;
  if c.status <> 'active' then raise exception 'Chỉ chuyển triển khai hợp đồng đã ký (đang hiệu lực)'; end if;
  if c.handed_over_at is not null then raise exception 'Hợp đồng đã được chuyển triển khai'; end if;

  if c.contract_type = 'installation' then
    insert into public.projects (name, customer_id, contract_id, address, sale_owner_id, elevator_count)
    select c.title, c.customer_id, c.id, cu.address, c.owner_id,
           coalesce((select elevator_count from public.opportunities where id = c.opportunity_id), 1)
      from public.customers cu where cu.id = c.customer_id
    returning id into v_project;
  end if;

  update public.contracts set handed_over_at = now() where id = p_id;
  if c.opportunity_id is not null then
    update public.opportunities set stage = 'handed_over', closed_at = coalesce(closed_at, now())
     where id = c.opportunity_id;
  end if;
  return v_project;
end $$;

-- Xóa mềm / khôi phục: chỉ Giám đốc + Admin (quyền DELETE)
create or replace function public.soft_delete(p_table text, p_id uuid, p_restore boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare m public.app_module;
begin
  m := case p_table
    when 'customers' then 'customers' when 'opportunities' then 'sales'
    when 'quotations' then 'sales'    when 'contracts' then 'sales'
    when 'projects' then 'projects'   when 'elevators' then 'elevators'
  end;
  if m is null then raise exception 'Bảng không hỗ trợ xóa mềm'; end if;
  if not public.has_permission(m, 'DELETE') then
    raise exception 'Bạn không có quyền xóa hoặc khôi phục dữ liệu' using errcode = '42501';
  end if;
  execute format('update public.%I set deleted_at = %s where id = $1', p_table,
                 case when p_restore then 'null' else 'now()' end) using p_id;
end $$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.customers              enable row level security;
alter table public.customer_assignments   enable row level security;
alter table public.care_activities        enable row level security;
alter table public.opportunities          enable row level security;
alter table public.quotations             enable row level security;
alter table public.quotation_items        enable row level security;
alter table public.contracts              enable row level security;
alter table public.contract_payment_terms enable row level security;
alter table public.sales_targets          enable row level security;
alter table public.projects               enable row level security;
alter table public.elevators              enable row level security;
alter table public.app_settings           enable row level security;

-- Không có policy DELETE nào: xóa cứng bị chặn, chỉ xóa mềm qua soft_delete().

-- Khách hàng
-- Viết trực tiếp (không qua can_see_customer) để INSERT ... RETURNING thấy được dòng mới
create policy customers_select on public.customers for select to authenticated
  using ((deleted_at is null or public.has_permission('customers', 'DELETE'))
         and public.can_access('customers', 'VIEW', owner_id,
               case when public.is_assigned_to_customer(id) then auth.uid() end, department_id));
create policy customers_insert on public.customers for insert to authenticated
  with check (public.can_access('customers', 'CREATE', owner_id, null, department_id)
              or public.has_permission('customers', 'ASSIGN'));
create policy customers_update on public.customers for update to authenticated
  using (deleted_at is null and public.can_access('customers', 'UPDATE', owner_id, null, department_id))
  with check (public.can_access('customers', 'UPDATE', owner_id, null, department_id)
              or public.has_permission('customers', 'ASSIGN'));

create policy customer_assignments_select on public.customer_assignments for select to authenticated
  using (public.can_see_customer(customer_id));

create policy care_activities_select on public.care_activities for select to authenticated
  using (public.can_see_customer(customer_id));
create policy care_activities_insert on public.care_activities for insert to authenticated
  with check (created_by = auth.uid()
              and public.can_access('customers', 'UPDATE', public.customer_owner(customer_id), null,
                                    public.customer_department(customer_id)));

-- Kinh doanh
create policy opportunities_select on public.opportunities for select to authenticated
  using ((deleted_at is null or public.has_permission('sales', 'DELETE'))
         and public.can_access('sales', 'VIEW', owner_id, null, department_id));
create policy opportunities_insert on public.opportunities for insert to authenticated
  with check (public.can_access('sales', 'CREATE', owner_id, null, department_id) and public.can_see_customer(customer_id));
create policy opportunities_update on public.opportunities for update to authenticated
  using (deleted_at is null and public.can_access('sales', 'UPDATE', owner_id, null, department_id))
  with check (public.can_access('sales', 'UPDATE', owner_id, null, department_id) or public.has_permission('sales', 'ASSIGN'));

create policy quotations_select on public.quotations for select to authenticated
  using ((deleted_at is null or public.has_permission('sales', 'DELETE'))
         and public.can_access('sales', 'VIEW', owner_id, null, department_id));
create policy quotations_insert on public.quotations for insert to authenticated
  with check (public.can_access('sales', 'CREATE', owner_id, null, department_id) and public.can_see_customer(customer_id));
create policy quotations_update on public.quotations for update to authenticated
  using (deleted_at is null and public.can_access('sales', 'UPDATE', owner_id, null, department_id))
  with check (public.can_access('sales', 'UPDATE', owner_id, null, department_id));

create policy quotation_items_select on public.quotation_items for select to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_id));
create policy quotation_items_write on public.quotation_items for all to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_id
                 and public.can_access('sales', 'UPDATE', q.owner_id, null, q.department_id)))
  with check (exists (select 1 from public.quotations q where q.id = quotation_id
                 and public.can_access('sales', 'UPDATE', q.owner_id, null, q.department_id)));

create policy contracts_select on public.contracts for select to authenticated
  using ((deleted_at is null or public.has_permission('sales', 'DELETE'))
         and (public.can_access('sales', 'VIEW', owner_id, null, department_id)
              -- Kỹ thuật / Kế toán cần xem hợp đồng bảo trì gắn với thang máy
              or public.permission_scope('finance', 'VIEW') = 'ALL'
              or exists (select 1 from public.elevators e where e.maintenance_contract_id = contracts.id
                         and public.can_access('elevators', 'VIEW', null, e.technician_id, null)
                         and public.permission_scope('elevators', 'VIEW') in ('ALL', 'ASSIGNED'))));
create policy contracts_insert on public.contracts for insert to authenticated
  with check (public.can_access('sales', 'CREATE', owner_id, null, department_id) and public.can_see_customer(customer_id));
create policy contracts_update on public.contracts for update to authenticated
  using (deleted_at is null and public.can_access('sales', 'UPDATE', owner_id, null, department_id))
  with check (public.can_access('sales', 'UPDATE', owner_id, null, department_id));

create policy payment_terms_select on public.contract_payment_terms for select to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id));
create policy payment_terms_write on public.contract_payment_terms for all to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access('sales', 'UPDATE', c.owner_id, null, c.department_id)))
  with check (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access('sales', 'UPDATE', c.owner_id, null, c.department_id)));

create policy sales_targets_select on public.sales_targets for select to authenticated
  using (user_id = auth.uid()
         or public.can_access('sales', 'VIEW', user_id, null, (select department_id from public.profiles where id = user_id)));
create policy sales_targets_write on public.sales_targets for all to authenticated
  using (public.has_permission('sales', 'ASSIGN'))
  with check (public.has_permission('sales', 'ASSIGN'));

-- Công trình (người phụ trách = Sale, người được giao = kỹ thuật phụ trách)
create policy projects_select on public.projects for select to authenticated
  using ((deleted_at is null or public.has_permission('projects', 'DELETE'))
         and public.can_access('projects', 'VIEW', sale_owner_id, technical_lead_id, null));
create policy projects_insert on public.projects for insert to authenticated
  with check (public.has_permission('projects', 'CREATE')
              and public.can_access('projects', 'CREATE', coalesce(sale_owner_id, auth.uid()), technical_lead_id, null)
              and public.can_see_customer(customer_id));
create policy projects_update on public.projects for update to authenticated
  using (deleted_at is null and public.can_access('projects', 'UPDATE', sale_owner_id, technical_lead_id, null))
  with check (public.can_access('projects', 'UPDATE', sale_owner_id, technical_lead_id, null)
              or public.has_permission('projects', 'ASSIGN'));

-- Thang máy (Sale thấy thang của khách mình; kỹ thuật viên thấy thang được giao)
create policy elevators_select on public.elevators for select to authenticated
  using ((deleted_at is null or public.has_permission('elevators', 'DELETE'))
         and public.can_access('elevators', 'VIEW', public.customer_owner(customer_id), technician_id, null));
create policy elevators_insert on public.elevators for insert to authenticated
  with check (public.has_permission('elevators', 'CREATE') and public.can_see_customer(customer_id));
create policy elevators_update on public.elevators for update to authenticated
  using (deleted_at is null and public.can_access('elevators', 'UPDATE', public.customer_owner(customer_id), technician_id, null))
  with check (public.can_access('elevators', 'UPDATE', public.customer_owner(customer_id), technician_id, null));

-- Cấu hình
create policy app_settings_select on public.app_settings for select to authenticated using (true);
create policy app_settings_write on public.app_settings for all to authenticated
  using (public.has_permission('system', 'MANAGE'))
  with check (public.has_permission('system', 'MANAGE'));

-- Nhật ký thao tác
select public.enable_audit('public.customers');
select public.enable_audit('public.opportunities');
select public.enable_audit('public.quotations');
select public.enable_audit('public.quotation_items');
select public.enable_audit('public.contracts');
select public.enable_audit('public.contract_payment_terms');
select public.enable_audit('public.sales_targets');
select public.enable_audit('public.projects');
select public.enable_audit('public.elevators');
select public.enable_audit('public.app_settings');
