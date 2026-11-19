-- =====================================================================
-- ĐỢT 2 · Bảo trì & Sửa chữa · Sự cố · Điều phối kỹ thuật
--         Công nợ & Thu chi · Thông báo / nhắc việc tự động
-- Nguyên tắc (đặc tả mục 4, 5, 9):
--  - Hợp đồng bảo trì kích hoạt → tự sinh lịch bảo trì theo chu kỳ.
--  - Đến kỳ thanh toán → tự tạo khoản phải thu.
--  - KHÔNG tự tạo khoản thu chỉ vì có phiếu sửa chữa: chỉ khi có báo giá
--    được duyệt VÀ phiếu đã được nghiệm thu (duyệt biên bản).
--  - Chỉ Kế toán (CONFIRM_PAYMENT) xác nhận tiền thực thu / thực chi.
-- =====================================================================

create type public.work_order_type as enum (
  'maintenance',        -- Bảo trì định kỳ
  'repair_in_contract', -- Sửa chữa trong phạm vi hợp đồng
  'repair_paid',        -- Sửa chữa tính phí ngoài hợp đồng
  'part_replacement',   -- Thay thế linh kiện
  'emergency'           -- Sửa chữa khẩn cấp
);
create type public.work_order_status as enum ('new', 'assigned', 'in_progress', 'completed', 'approved', 'cancelled');
create type public.work_priority     as enum ('low', 'normal', 'high', 'urgent');
create type public.incident_severity as enum ('normal', 'urgent', 'trapped');
create type public.incident_status   as enum ('open', 'in_progress', 'resolved', 'cancelled');
create type public.receivable_source as enum ('installation_term', 'maintenance_term', 'repair_quotation', 'parts_order', 'other');
create type public.debt_status       as enum ('unpaid', 'partial', 'paid', 'cancelled');
create type public.voucher_status    as enum ('draft', 'confirmed', 'cancelled');
create type public.payment_method    as enum ('cash', 'bank_transfer', 'other');
create type public.expense_category  as enum ('supplier', 'materials', 'salary', 'operating', 'other');

create sequence public.work_order_code_seq;
create sequence public.incident_code_seq;
create sequence public.receivable_code_seq;
create sequence public.receipt_code_seq;
create sequence public.supplier_code_seq;
create sequence public.payable_code_seq;
create sequence public.payment_code_seq;

insert into public.app_settings (key, value, note) values
  ('receivable_lead_days',        '7', 'Tạo khoản phải thu trước ngày đến hạn đợt thanh toán (ngày)'),
  ('repair_receivable_due_days',  '7', 'Hạn thanh toán khoản thu sửa chữa sau nghiệm thu (ngày)'),
  ('maintenance_remind_days',     '1', 'Nhắc kỹ thuật viên trước ngày bảo trì (ngày)'),
  ('receivable_remind_days',      '3', 'Nhắc khoản phải thu sắp đến hạn (ngày)')
on conflict (key) do nothing;

-- Ngày hiện tại theo giờ Việt Nam (server Supabase chạy UTC)
create or replace function public.vn_today()
returns date language sql stable as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

create or replace function public.setting_int(p_key text, p_default int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = p_key), p_default)
$$;

-- Người dùng đang hoạt động có role
create or replace function public.users_with_role(p_role text)
returns setof uuid language sql stable security definer set search_path = public as $$
  select ur.user_id from public.user_roles ur join public.profiles p on p.id = ur.user_id
   where ur.role_code = p_role and p.status = 'active'
$$;

-- =====================================================================
-- THÔNG BÁO
-- =====================================================================
create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text,
  link       text,
  dedupe_key text,
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (user_id, dedupe_key)
);
create index on public.notifications (user_id, read_at, created_at desc);

create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  select p_user, p_kind, p_title, p_body, p_link, p_dedupe where p_user is not null
  on conflict (user_id, dedupe_key) do nothing
$$;

create or replace function public.notify_role(p_role text, p_kind text, p_title text, p_body text, p_link text, p_dedupe text default null)
returns void language sql security definer set search_path = public as $$
  select public.notify(u, p_kind, p_title, p_body, p_link, p_dedupe) from public.users_with_role(p_role) u
$$;

-- =====================================================================
-- PHIẾU CÔNG VIỆC (bảo trì & sửa chữa) · SỰ CỐ
-- =====================================================================
create table public.incidents (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique default 'SC' || to_char(now(), 'YY') || '-' || lpad(nextval('public.incident_code_seq')::text, 4, '0'),
  elevator_id    uuid not null references public.elevators (id),
  customer_id    uuid references public.customers (id),
  severity       public.incident_severity not null default 'normal',
  status         public.incident_status not null default 'open',
  description    text not null check (length(trim(description)) > 0),
  reporter_name  text,
  reporter_phone text,
  reported_at    timestamptz not null default now(),
  resolved_at    timestamptz,
  proposal       text,  -- đề xuất xử lý của kỹ thuật viên
  created_by     uuid references public.profiles (id) default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index on public.incidents (elevator_id);
create index on public.incidents (status);

create table public.work_orders (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique default 'PV' || to_char(now(), 'YY') || '-' || lpad(nextval('public.work_order_code_seq')::text, 5, '0'),
  type               public.work_order_type not null,
  status             public.work_order_status not null default 'new',
  priority           public.work_priority not null default 'normal',
  elevator_id        uuid not null references public.elevators (id),
  customer_id        uuid references public.customers (id),
  contract_id        uuid references public.contracts (id),
  incident_id        uuid references public.incidents (id),
  quotation_id       uuid references public.quotations (id),  -- căn cứ thu tiền sửa chữa ngoài HĐ
  title              text not null,
  description        text,
  planned_date       date not null,
  technician_id      uuid references public.profiles (id),
  assigned_by        uuid references public.profiles (id),
  assigned_at        timestamptz,
  started_at         timestamptz,
  completed_at       timestamptz,
  result_note        text,                       -- biên bản / kết quả thực hiện
  elevator_condition public.elevator_status,     -- tình trạng thang sau khi xử lý
  customer_signoff   text,                       -- người đại diện khách xác nhận
  approved_by        uuid references public.profiles (id),
  approved_at        timestamptz,
  approval_note      text,
  created_by         uuid references public.profiles (id) default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz
);
create index on public.work_orders (technician_id, planned_date);
create index on public.work_orders (elevator_id, planned_date desc);
create index on public.work_orders (status, planned_date);
create index on public.work_orders (contract_id);
-- Lịch bảo trì sinh tự động không bị trùng
create unique index work_orders_maintenance_unique on public.work_orders (elevator_id, contract_id, planned_date)
  where type = 'maintenance' and deleted_at is null;

create table public.work_order_photos (
  id            uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders (id) on delete cascade,
  storage_path  text not null unique,
  caption       text,
  uploaded_by   uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now()
);
create index on public.work_order_photos (work_order_id);

create table public.work_order_materials (
  id            uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders (id) on delete cascade,
  material_name text not null,
  unit          text not null default 'cái',
  quantity      numeric(12, 2) not null check (quantity > 0),
  note          text,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now()
);
create index on public.work_order_materials (work_order_id);

alter table public.incidents add column work_order_id uuid references public.work_orders (id);

-- =====================================================================
-- CÔNG NỢ & THU CHI
-- =====================================================================
create table public.receivables (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique default 'CN' || to_char(now(), 'YY') || '-' || lpad(nextval('public.receivable_code_seq')::text, 5, '0'),
  source          public.receivable_source not null,
  customer_id     uuid not null references public.customers (id),
  contract_id     uuid references public.contracts (id),
  payment_term_id uuid unique references public.contract_payment_terms (id),
  quotation_id    uuid references public.quotations (id),
  work_order_id   uuid unique references public.work_orders (id),
  description     text not null,
  amount          numeric(15, 0) not null check (amount >= 0),
  paid_amount     numeric(15, 0) not null default 0,
  due_date        date,
  status          public.debt_status not null default 'unpaid',
  collector_id    uuid references public.profiles (id),  -- người phụ trách thu hồi
  note            text,
  created_by      uuid references public.profiles (id) default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index on public.receivables (customer_id);
create index on public.receivables (status, due_date);
create index on public.receivables (collector_id);

create table public.receipts (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique default 'PT' || to_char(now(), 'YY') || '-' || lpad(nextval('public.receipt_code_seq')::text, 5, '0'),
  receivable_id  uuid references public.receivables (id),
  customer_id    uuid references public.customers (id),
  payer_name     text,
  amount         numeric(15, 0) not null check (amount > 0),
  method         public.payment_method not null default 'bank_transfer',
  received_date  date not null default public.vn_today(),
  reference      text,  -- số UNC / mã giao dịch
  note           text,
  status         public.voucher_status not null default 'draft',
  confirmed_by   uuid references public.profiles (id),
  confirmed_at   timestamptz,
  cancel_reason  text,
  reconciled_at  timestamptz,
  reconciled_by  uuid references public.profiles (id),
  created_by     uuid references public.profiles (id) default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.receipts (receivable_id);
create index on public.receipts (received_date desc);

create table public.suppliers (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique default 'NCC' || lpad(nextval('public.supplier_code_seq')::text, 4, '0'),
  name       text not null,
  phone      text,
  email      text,
  tax_code   text,
  address    text,
  bank_info  text,
  note       text,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.payables (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique default 'PTR' || to_char(now(), 'YY') || '-' || lpad(nextval('public.payable_code_seq')::text, 5, '0'),
  supplier_id uuid not null references public.suppliers (id),
  description text not null,
  invoice_no  text,
  amount      numeric(15, 0) not null check (amount >= 0),
  paid_amount numeric(15, 0) not null default 0,
  due_date    date,
  status      public.debt_status not null default 'unpaid',
  note        text,
  created_by  uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index on public.payables (supplier_id);
create index on public.payables (status, due_date);

create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique default 'PC' || to_char(now(), 'YY') || '-' || lpad(nextval('public.payment_code_seq')::text, 5, '0'),
  payable_id    uuid references public.payables (id),
  supplier_id   uuid references public.suppliers (id),
  payee_name    text,
  category      public.expense_category not null default 'supplier',
  amount        numeric(15, 0) not null check (amount > 0),
  method        public.payment_method not null default 'bank_transfer',
  paid_date     date not null default public.vn_today(),
  reference     text,
  note          text,
  status        public.voucher_status not null default 'draft',
  confirmed_by  uuid references public.profiles (id),
  confirmed_at  timestamptz,
  cancel_reason text,
  reconciled_at timestamptz,
  reconciled_by uuid references public.profiles (id),
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on public.payments (payable_id);
create index on public.payments (paid_date desc);

-- =====================================================================
-- HÀM HỖ TRỢ
-- =====================================================================
create or replace function public.is_system_context()
returns boolean language sql stable as $$ select coalesce(current_setting('app.system', true), '') = 'on' $$;

create or replace function public.can_assign_work()
returns boolean language sql stable as $$
  select public.has_permission('maintenance', 'ASSIGN') or public.has_permission('dispatch', 'ASSIGN')
$$;

create or replace function public.can_see_work_order(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.work_orders w where w.id = p_id
    and public.can_access('maintenance', 'VIEW', w.created_by, w.technician_id, null))
$$;

create or replace function public.can_edit_work_order(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.work_orders w where w.id = p_id
    and w.status not in ('approved', 'cancelled') and w.deleted_at is null
    and (public.can_access('maintenance', 'UPDATE', w.created_by, w.technician_id, null)))
$$;

-- Thang máy: kỹ thuật viên được giao phiếu cũng được xem thang của phiếu đó
create or replace function public.is_assigned_elevator(p_elevator uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.work_orders where elevator_id = p_elevator and technician_id = auth.uid() and deleted_at is null)
$$;

-- Khách hàng: kỹ thuật viên được giao phiếu việc cũng thấy khách của phiếu đó
create or replace function public.is_assigned_to_customer(p_customer uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.elevators where customer_id = p_customer and technician_id = auth.uid() and deleted_at is null)
      or exists (select 1 from public.projects  where customer_id = p_customer and technical_lead_id = auth.uid() and deleted_at is null)
      or exists (select 1 from public.work_orders where customer_id = p_customer and technician_id = auth.uid() and deleted_at is null)
$$;

drop policy elevators_select on public.elevators;
create policy elevators_select on public.elevators for select to authenticated
  using ((deleted_at is null or public.has_permission('elevators', 'DELETE'))
         and public.can_access('elevators', 'VIEW', public.customer_owner(customer_id),
               case when technician_id = auth.uid() or public.is_assigned_elevator(id) then auth.uid() end, null));

-- =====================================================================
-- SINH LỊCH BẢO TRÌ TỪ HỢP ĐỒNG
-- =====================================================================
create or replace function public.generate_maintenance_orders(p_contract uuid, p_elevator uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  c public.contracts;
  e record;
  d date;
  last_d date;
  n int := 0;
  k int;
begin
  select * into c from public.contracts where id = p_contract;
  if not found or c.contract_type <> 'maintenance' or c.status <> 'active'
     or c.maintenance_interval_months is null or c.deleted_at is not null then
    return 0;
  end if;
  perform set_config('app.system', 'on', true);
  for e in select id, technician_id from public.elevators
            where maintenance_contract_id = p_contract and deleted_at is null
              and (p_elevator is null or id = p_elevator)
  loop
    d := coalesce(c.start_date, c.signed_date, public.vn_today());
    last_d := coalesce(c.end_date, (d + interval '12 months' - interval '1 day')::date);
    while d <= last_d loop
      insert into public.work_orders (type, elevator_id, contract_id, title, planned_date, technician_id, created_by)
      values ('maintenance', e.id, c.id, 'Bảo trì định kỳ', d, e.technician_id, c.owner_id)
      on conflict (elevator_id, contract_id, planned_date) where type = 'maintenance' and deleted_at is null do nothing;
      get diagnostics k = row_count;
      n := n + k;
      d := (d + make_interval(months => c.maintenance_interval_months))::date;
    end loop;
  end loop;
  perform set_config('app.system', '', true);
  return n;
end $$;

-- =====================================================================
-- SINH KHOẢN PHẢI THU TỪ ĐỢT THANH TOÁN HỢP ĐỒNG
-- Đợt có hạn: tạo khi còn <= receivable_lead_days ngày. Đợt chưa có hạn
-- (theo mốc nghiệm thu…): tạo ngay khi hợp đồng hiệu lực, kế toán cập nhật hạn.
-- =====================================================================
create or replace function public.generate_receivables(p_contract uuid default null, p_term uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.receivables (source, customer_id, contract_id, payment_term_id, description, amount, due_date, collector_id, created_by)
  select case c.contract_type when 'installation' then 'installation_term'::public.receivable_source
                              when 'maintenance'  then 'maintenance_term'
                              when 'parts'        then 'parts_order'
                              else 'other' end,
         c.customer_id, c.id, t.id, c.code || ' · ' || t.name, t.amount, t.due_date, c.owner_id, c.owner_id
    from public.contract_payment_terms t
    join public.contracts c on c.id = t.contract_id
   where c.status = 'active' and c.deleted_at is null
     and (p_contract is null or c.id = p_contract)
     and (p_term is null or t.id = p_term)
     and (p_term is not null or t.due_date is null
          or t.due_date <= public.vn_today() + public.setting_int('receivable_lead_days', 7))
  on conflict (payment_term_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Kế toán tạo trước khoản phải thu cho một đợt chưa đến kỳ
create or replace function public.create_receivable_from_term(p_term uuid)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('finance', 'CREATE') then
    raise exception 'Bạn không có quyền tạo khoản phải thu' using errcode = '42501';
  end if;
  return public.generate_receivables(null, p_term);
end $$;

-- Hợp đồng chuyển sang hiệu lực → sinh lịch bảo trì + khoản phải thu
create or replace function public.contracts_after_activate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    perform public.generate_maintenance_orders(new.id);
    perform public.generate_receivables(new.id);
  end if;
  return null;
end $$;
create trigger contracts_activate_automation after update of status on public.contracts
  for each row execute function public.contracts_after_activate();

-- Gắn thang vào hợp đồng bảo trì đang hiệu lực → sinh lịch cho thang đó
create or replace function public.elevators_after_contract()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.maintenance_contract_id is not null
     and (tg_op = 'INSERT' or new.maintenance_contract_id is distinct from old.maintenance_contract_id) then
    perform public.generate_maintenance_orders(new.maintenance_contract_id, new.id);
  end if;
  return null;
end $$;
create trigger elevators_contract_automation after insert or update of maintenance_contract_id on public.elevators
  for each row execute function public.elevators_after_contract();

-- =====================================================================
-- TRIGGER PHIẾU CÔNG VIỆC
-- =====================================================================
create or replace function public.work_orders_guard()
returns trigger language plpgsql as $$
declare
  sys boolean := public.is_system_context();
begin
  if tg_op = 'INSERT' then
    new.customer_id := (select customer_id from public.elevators where id = new.elevator_id);
    if new.technician_id is not null then
      if not sys and not public.can_assign_work() and new.technician_id is distinct from auth.uid() then
        raise exception 'Bạn không có quyền phân công kỹ thuật viên' using errcode = '42501';
      end if;
      if new.status = 'new' then new.status := 'assigned'; end if;
      new.assigned_at := now();
      new.assigned_by := coalesce(auth.uid(), new.created_by);
    end if;
    if new.status not in ('new', 'assigned') then
      raise exception 'Phiếu mới phải ở trạng thái Mới hoặc Đã giao';
    end if;
    return new;
  end if;

  if old.status in ('approved', 'cancelled') and new.deleted_at is not distinct from old.deleted_at then
    raise exception 'Phiếu đã nghiệm thu hoặc đã hủy, không được sửa' using errcode = '42501';
  end if;
  if new.elevator_id <> old.elevator_id then raise exception 'Không được đổi thang máy của phiếu'; end if;
  new.customer_id := old.customer_id;
  if (new.planned_date, new.type, new.contract_id, new.quotation_id) is distinct from (old.planned_date, old.type, old.contract_id, old.quotation_id)
     and not sys and not public.can_assign_work() then
    raise exception 'Chỉ người điều phối được đổi ngày, loại phiếu, hợp đồng, báo giá' using errcode = '42501';
  end if;

  -- Phân công / đổi kỹ thuật viên
  if new.technician_id is distinct from old.technician_id then
    if not sys and not public.can_assign_work() then
      raise exception 'Bạn không có quyền phân công kỹ thuật viên' using errcode = '42501';
    end if;
    if old.status not in ('new', 'assigned') then
      raise exception 'Chỉ đổi kỹ thuật viên khi phiếu chưa bắt đầu';
    end if;
    new.assigned_at := now();
    new.assigned_by := auth.uid();
    new.status := case when new.technician_id is null then 'new'::public.work_order_status else 'assigned' end;
  end if;

  if new.status <> old.status and new.technician_id is not distinct from old.technician_id then
    if new.status = 'approved' then
      if old.status <> 'completed' then raise exception 'Chỉ nghiệm thu phiếu đã hoàn thành'; end if;
      if not public.has_permission('maintenance', 'APPROVE') then
        raise exception 'Bạn không có quyền duyệt biên bản hoàn thành' using errcode = '42501';
      end if;
      new.approved_by := auth.uid();
      new.approved_at := now();
    elsif new.status = 'cancelled' then
      if not public.can_assign_work() then
        raise exception 'Bạn không có quyền hủy phiếu công việc' using errcode = '42501';
      end if;
    elsif new.status = 'in_progress' then
      if old.status = 'completed' then
        -- Trả lại để làm tiếp
        if not public.has_permission('maintenance', 'APPROVE') then
          raise exception 'Bạn không có quyền trả lại biên bản' using errcode = '42501';
        end if;
        if coalesce(trim(new.approval_note), '') = '' then raise exception 'Cần ghi lý do trả lại'; end if;
      elsif old.status <> 'assigned' then
        raise exception 'Phiếu cần được giao kỹ thuật viên trước khi bắt đầu';
      end if;
      new.started_at := coalesce(old.started_at, now());
    elsif new.status = 'completed' then
      if old.status <> 'in_progress' then raise exception 'Phiếu phải đang thực hiện mới hoàn thành được'; end if;
      if coalesce(trim(new.result_note), '') = '' then raise exception 'Cần nhập biên bản / kết quả thực hiện'; end if;
      if new.elevator_condition is null then raise exception 'Cần ghi tình trạng thang sau khi xử lý'; end if;
      new.completed_at := now();
    else
      raise exception 'Chuyển trạng thái phiếu không hợp lệ';
    end if;
  end if;

  -- Biên bản đã nộp: chờ duyệt, không sửa
  if old.status = 'completed' and new.status = 'completed'
     and (new.result_note, new.elevator_condition, new.customer_signoff)
         is distinct from (old.result_note, old.elevator_condition, old.customer_signoff) then
    raise exception 'Biên bản đã nộp, đang chờ duyệt' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger work_orders_guard before insert or update on public.work_orders
  for each row execute function public.work_orders_guard();
create trigger work_orders_updated_at before update on public.work_orders for each row execute function public.set_updated_at();
create trigger work_orders_soft_delete before update of deleted_at on public.work_orders for each row execute function public.guard_soft_delete('maintenance');

create or replace function public.work_orders_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  q public.quotations;
  link text := '/bao-tri/' || new.id;
begin
  if tg_op = 'INSERT' and new.incident_id is not null then
    update public.incidents set work_order_id = new.id where id = new.incident_id and work_order_id is null;
  end if;
  -- Giao việc → báo kỹ thuật viên (lịch sinh tự động thì nhắc theo ngày, không báo từng phiếu)
  if new.technician_id is not null and (tg_op = 'INSERT' or new.technician_id is distinct from old.technician_id)
     and new.technician_id is distinct from auth.uid() and not public.is_system_context() then
    perform public.notify(new.technician_id, 'work_assigned', 'Bạn được giao ' || new.code,
      new.title || ' · ngày ' || to_char(new.planned_date, 'DD/MM/YYYY'), link, 'assigned-' || new.id || '-' || new.technician_id);
  end if;
  if tg_op = 'INSERT' then return null; end if;

  if new.status = 'completed' and old.status <> 'completed' then
    if new.elevator_condition is not null then
      update public.elevators set status = new.elevator_condition where id = new.elevator_id;
    end if;
    perform public.notify_role('TECHNICAL_MANAGER', 'work_completed', new.code || ' chờ duyệt biên bản',
      new.title, link, 'completed-' || new.id || '-' || extract(epoch from now())::bigint);
  end if;

  if new.status = 'in_progress' and old.status = 'completed' then
    perform public.notify(new.technician_id, 'work_returned', new.code || ' bị trả lại', new.approval_note, link);
  end if;

  if new.status = 'approved' and old.status <> 'approved' then
    perform public.notify(new.technician_id, 'work_approved', new.code || ' đã được nghiệm thu', null, link);
    if new.incident_id is not null then
      update public.incidents set status = 'resolved', resolved_at = now() where id = new.incident_id and status <> 'resolved';
    end if;
    -- Khoản thu sửa chữa: chỉ khi có báo giá được duyệt + đã nghiệm thu
    if new.type not in ('maintenance', 'repair_in_contract') and new.quotation_id is not null then
      select * into q from public.quotations where id = new.quotation_id;
      if q.status in ('approved', 'sent', 'accepted') then
        insert into public.receivables (source, customer_id, quotation_id, work_order_id, description, amount, due_date, collector_id, created_by)
        values ('repair_quotation', new.customer_id, q.id, new.id, new.code || ' · ' || new.title, q.total,
                public.vn_today() + public.setting_int('repair_receivable_due_days', 7), q.owner_id, auth.uid())
        on conflict (work_order_id) do nothing;
      end if;
    end if;
  end if;

  if new.status = 'in_progress' and old.status = 'assigned' and new.incident_id is not null then
    update public.incidents set status = 'in_progress' where id = new.incident_id and status = 'open';
  end if;
  return null;
end $$;
create trigger work_orders_after after insert or update on public.work_orders
  for each row execute function public.work_orders_after();

-- Ảnh / vật tư chỉ thêm khi phiếu còn mở
create or replace function public.work_order_children_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare st public.work_order_status;
begin
  select status into st from public.work_orders where id = coalesce(new.work_order_id, old.work_order_id);
  if st in ('approved', 'cancelled') then
    raise exception 'Phiếu đã nghiệm thu hoặc đã hủy, không được thay đổi' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger work_order_photos_guard before insert or update or delete on public.work_order_photos
  for each row execute function public.work_order_children_guard();
create trigger work_order_materials_guard before insert or update or delete on public.work_order_materials
  for each row execute function public.work_order_children_guard();

-- Sự cố
create or replace function public.incidents_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.customer_id := (select customer_id from public.elevators where id = new.elevator_id);
  else
    new.customer_id := old.customer_id;
    if new.status = 'resolved' and old.status <> 'resolved' then new.resolved_at := coalesce(new.resolved_at, now()); end if;
  end if;
  return new;
end $$;
create trigger incidents_guard before insert or update on public.incidents for each row execute function public.incidents_guard();
create trigger incidents_updated_at before update on public.incidents for each row execute function public.set_updated_at();
create trigger incidents_soft_delete before update of deleted_at on public.incidents for each row execute function public.guard_soft_delete('maintenance');

create or replace function public.incidents_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare e_code text;
begin
  select code into e_code from public.elevators where id = new.elevator_id;
  if new.severity in ('urgent', 'trapped') then
    update public.elevators set status = 'faulty' where id = new.elevator_id and status = 'operating';
  end if;
  perform public.notify_role('TECHNICAL_MANAGER', 'incident',
    case new.severity when 'trapped' then '🚨 KẸT NGƯỜI · ' when 'urgent' then 'Sự cố khẩn · ' else 'Sự cố mới · ' end || e_code,
    new.description, '/bao-tri/su-co/' || new.id, 'incident-' || new.id);
  return null;
end $$;
create trigger incidents_notify after insert on public.incidents for each row execute function public.incidents_after_insert();

-- =====================================================================
-- TRIGGER CÔNG NỢ / THU CHI
-- =====================================================================
-- Khoản nợ: trạng thái tự tính; chỉ được hủy khi chưa thu/trả
create or replace function public.debts_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status and new.status = 'cancelled' and old.paid_amount > 0 then
      raise exception 'Khoản đã có thanh toán, không hủy được';
    end if;
    if new.amount < old.paid_amount then
      raise exception 'Số tiền không được nhỏ hơn số đã thanh toán';
    end if;
    if new.status is distinct from old.status and new.status <> 'cancelled' and old.status <> 'cancelled'
       and current_setting('app.recalc', true) is distinct from 'on' then
      -- trạng thái do hệ thống tính, không sửa tay
      new.status := old.status;
    end if;
  end if;
  return new;
end $$;
create trigger receivables_guard before update on public.receivables for each row execute function public.debts_guard();
create trigger payables_guard    before update on public.payables    for each row execute function public.debts_guard();

create or replace function public.recalc_receivable(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.recalc', 'on', true);
  update public.receivables r
     set paid_amount = s.paid,
         status = case when r.status = 'cancelled' then 'cancelled'::public.debt_status
                       when s.paid <= 0 then 'unpaid'
                       when s.paid < r.amount then 'partial'
                       else 'paid' end
    from (select coalesce(sum(amount), 0) as paid from public.receipts where receivable_id = p_id and status = 'confirmed') s
   where r.id = p_id;
  perform set_config('app.recalc', '', true);
end $$;

create or replace function public.recalc_payable(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.recalc', 'on', true);
  update public.payables r
     set paid_amount = s.paid,
         status = case when r.status = 'cancelled' then 'cancelled'::public.debt_status
                       when s.paid <= 0 then 'unpaid'
                       when s.paid < r.amount then 'partial'
                       else 'paid' end
    from (select coalesce(sum(amount), 0) as paid from public.payments where payable_id = p_id and status = 'confirmed') s
   where r.id = p_id;
  perform set_config('app.recalc', '', true);
end $$;

-- Phiếu thu / phiếu chi: chỉ người có CONFIRM_PAYMENT xác nhận hoặc hủy phiếu đã xác nhận
create or replace function public.vouchers_guard()
returns trigger language plpgsql as $$
declare
  is_receipt boolean := tg_table_name = 'receipts';
  debt_id uuid;
  debt_amount numeric;
  paid numeric;
begin
  if tg_op = 'INSERT' then
    if new.status = 'cancelled' then raise exception 'Phiếu mới không thể ở trạng thái hủy'; end if;
  end if;

  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status <> 'confirmed') then
    if not public.has_permission('finance', 'CONFIRM_PAYMENT') then
      raise exception 'Chỉ Kế toán được xác nhận tiền thực thu / thực chi' using errcode = '42501';
    end if;
    new.confirmed_by := auth.uid();
    new.confirmed_at := now();
    -- Chống thu / chi vượt số nợ
    if is_receipt then
      debt_id := (to_jsonb(new) ->> 'receivable_id')::uuid;
      if debt_id is not null then
        select amount into debt_amount from public.receivables where id = debt_id;
        select coalesce(sum(amount), 0) into paid from public.receipts
         where receivable_id = debt_id and status = 'confirmed' and id <> new.id;
      end if;
    else
      debt_id := (to_jsonb(new) ->> 'payable_id')::uuid;
      if debt_id is not null then
        select amount into debt_amount from public.payables where id = debt_id;
        select coalesce(sum(amount), 0) into paid from public.payments
         where payable_id = debt_id and status = 'confirmed' and id <> new.id;
      end if;
    end if;
    if debt_id is not null and paid + new.amount > debt_amount then
      raise exception 'Số tiền vượt quá số còn nợ (còn % đ)', to_char(debt_amount - paid, 'FM999G999G999G999');
    end if;
  end if;

  if tg_op = 'UPDATE' then
    if old.status = 'cancelled' then raise exception 'Phiếu đã hủy, không được sửa' using errcode = '42501'; end if;
    if old.status = 'confirmed' then
      if new.status = 'draft' then raise exception 'Phiếu đã xác nhận không quay về nháp được'; end if;
      if new.status = 'cancelled' then
        if not public.has_permission('finance', 'CONFIRM_PAYMENT') then
          raise exception 'Chỉ Kế toán được hủy phiếu đã xác nhận' using errcode = '42501';
        end if;
        if coalesce(trim(new.cancel_reason), '') = '' then raise exception 'Cần ghi lý do hủy phiếu'; end if;
      end if;
      -- Phiếu đã xác nhận: khóa số tiền, ngày, khoản nợ
      if (to_jsonb(new) - '{status,cancel_reason,reconciled_at,reconciled_by,updated_at,note}'::text[])
         is distinct from (to_jsonb(old) - '{status,cancel_reason,reconciled_at,reconciled_by,updated_at,note}'::text[]) then
        raise exception 'Phiếu đã xác nhận, không được sửa nội dung' using errcode = '42501';
      end if;
    end if;
    if new.reconciled_at is distinct from old.reconciled_at then
      if new.status <> 'confirmed' and new.reconciled_at is not null then raise exception 'Chỉ đối soát phiếu đã xác nhận'; end if;
      new.reconciled_by := case when new.reconciled_at is null then null else auth.uid() end;
    end if;
  end if;
  return new;
end $$;
create trigger receipts_guard before insert or update on public.receipts for each row execute function public.vouchers_guard();
create trigger payments_guard before insert or update on public.payments for each row execute function public.vouchers_guard();

create or replace function public.receipts_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.receivable_id is not null then perform public.recalc_receivable(new.receivable_id); end if;
  if tg_op = 'UPDATE' and old.receivable_id is distinct from new.receivable_id and old.receivable_id is not null then
    perform public.recalc_receivable(old.receivable_id);
  end if;
  return null;
end $$;
create trigger receipts_after after insert or update on public.receipts for each row execute function public.receipts_after();

create or replace function public.payments_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.payable_id is not null then perform public.recalc_payable(new.payable_id); end if;
  if tg_op = 'UPDATE' and old.payable_id is distinct from new.payable_id and old.payable_id is not null then
    perform public.recalc_payable(old.payable_id);
  end if;
  return null;
end $$;
create trigger payments_after after insert or update on public.payments for each row execute function public.payments_after();

-- Phiếu thu lấy khách hàng từ khoản phải thu; phiếu chi lấy NCC từ khoản phải trả
create or replace function public.receipts_fill()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.receivable_id is not null then
    new.customer_id := (select customer_id from public.receivables where id = new.receivable_id);
  end if;
  return new;
end $$;
create trigger receipts_fill before insert or update of receivable_id on public.receipts for each row execute function public.receipts_fill();

create or replace function public.payments_fill()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.payable_id is not null then
    new.supplier_id := (select supplier_id from public.payables where id = new.payable_id);
  end if;
  return new;
end $$;
create trigger payments_fill before insert or update of payable_id on public.payments for each row execute function public.payments_fill();

create trigger receivables_updated_at before update on public.receivables for each row execute function public.set_updated_at();
create trigger payables_updated_at    before update on public.payables    for each row execute function public.set_updated_at();
create trigger receipts_updated_at    before update on public.receipts    for each row execute function public.set_updated_at();
create trigger payments_updated_at    before update on public.payments    for each row execute function public.set_updated_at();
create trigger suppliers_updated_at   before update on public.suppliers   for each row execute function public.set_updated_at();

-- =====================================================================
-- RPC: đọc thông báo · xóa mềm (mở rộng) · việc chạy hằng ngày
-- =====================================================================
create or replace function public.mark_notifications_read(p_id bigint default null)
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id)
$$;

create or replace function public.soft_delete(p_table text, p_id uuid, p_restore boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare m public.app_module;
begin
  m := case p_table
    when 'customers' then 'customers' when 'opportunities' then 'sales'
    when 'quotations' then 'sales'    when 'contracts' then 'sales'
    when 'projects' then 'projects'   when 'elevators' then 'elevators'
    when 'work_orders' then 'maintenance' when 'incidents' then 'maintenance'
    when 'receivables' then 'finance' when 'payables' then 'finance' when 'suppliers' then 'finance'
  end;
  if m is null then raise exception 'Bảng không hỗ trợ xóa mềm'; end if;
  if not public.has_permission(m, 'DELETE') then
    raise exception 'Bạn không có quyền xóa hoặc khôi phục dữ liệu' using errcode = '42501';
  end if;
  execute format('update public.%I set deleted_at = %s where id = $1', p_table,
                 case when p_restore then 'null' else 'now()' end) using p_id;
end $$;

create or replace function public.run_daily_jobs()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  today date := public.vn_today();
  n_recv int;
  r record;
begin
  -- 1. Đến kỳ thanh toán → tạo khoản phải thu
  n_recv := public.generate_receivables();

  -- 2. Nhắc lịch bảo trì trước ngày thực hiện
  for r in select w.id, w.code, w.title, w.planned_date, w.technician_id, e.code as e_code
             from public.work_orders w join public.elevators e on e.id = w.elevator_id
            where w.deleted_at is null and w.status = 'assigned'
              and w.planned_date between today and today + public.setting_int('maintenance_remind_days', 1)
  loop
    perform public.notify(r.technician_id, 'work_reminder', 'Nhắc lịch: ' || r.code || ' · ' || r.e_code,
      r.title || ' · ngày ' || to_char(r.planned_date, 'DD/MM/YYYY'), '/bao-tri/' || r.id, 'remind-' || r.id);
  end loop;

  -- 3. Cảnh báo phiếu quá hạn
  for r in select w.id, w.code, w.title, w.planned_date, w.technician_id
             from public.work_orders w
            where w.deleted_at is null and w.status in ('new', 'assigned', 'in_progress') and w.planned_date < today
  loop
    perform public.notify_role('TECHNICAL_MANAGER', 'work_overdue', 'Quá hạn: ' || r.code,
      r.title || ' · hạn ' || to_char(r.planned_date, 'DD/MM/YYYY'), '/bao-tri/' || r.id, 'overdue-' || r.id);
    perform public.notify(r.technician_id, 'work_overdue', 'Quá hạn: ' || r.code, r.title, '/bao-tri/' || r.id, 'overdue-' || r.id);
  end loop;

  -- 4. Công nợ sắp đến hạn / quá hạn
  for r in select x.id, x.code, x.description, x.due_date, x.amount - x.paid_amount as remain, x.collector_id
             from public.receivables x
            where x.deleted_at is null and x.status in ('unpaid', 'partial') and x.due_date is not null
              and x.due_date <= today + public.setting_int('receivable_remind_days', 3)
  loop
    if r.due_date < today then
      perform public.notify(r.collector_id, 'debt_overdue', 'Nợ quá hạn: ' || r.code, r.description, '/cong-no/phai-thu/' || r.id, 'debt-overdue-' || r.id);
      perform public.notify_role('ACCOUNTANT', 'debt_overdue', 'Nợ quá hạn: ' || r.code, r.description, '/cong-no/phai-thu/' || r.id, 'debt-overdue-' || r.id);
    else
      perform public.notify(r.collector_id, 'debt_due', 'Sắp đến hạn thu: ' || r.code,
        r.description || ' · hạn ' || to_char(r.due_date, 'DD/MM/YYYY'), '/cong-no/phai-thu/' || r.id, 'debt-due-' || r.id);
    end if;
  end loop;

  -- 5. Khách chưa được liên hệ / cần gọi lại hôm nay
  for r in select c.id, c.name, c.owner_id from public.customers c
            where c.deleted_at is null and c.last_activity_at is null
              and c.assigned_at < now() - make_interval(hours => public.setting_int('lead_uncontacted_hours', 24))
  loop
    perform public.notify(r.owner_id, 'lead_uncontacted', 'Khách chưa được liên hệ', r.name, '/khach-hang/' || r.id, 'uncontacted-' || r.id);
  end loop;
  for r in select c.id, c.name, c.owner_id, c.next_follow_up_at from public.customers c
            where c.deleted_at is null and (c.next_follow_up_at at time zone 'Asia/Ho_Chi_Minh')::date = today
  loop
    perform public.notify(r.owner_id, 'callback', 'Hẹn gọi lại hôm nay', r.name || ' · ' || to_char(r.next_follow_up_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'),
      '/khach-hang/' || r.id, 'callback-' || r.id || '-' || today);
  end loop;

  -- 6. Hợp đồng sắp hết hạn
  for r in select c.id, c.code, c.title, c.end_date, c.owner_id from public.contracts c
            where c.deleted_at is null and c.status = 'active'
              and c.end_date between today and today + public.setting_int('contract_expiring_days', 30)
  loop
    perform public.notify(r.owner_id, 'contract_expiring', 'Hợp đồng sắp hết hạn: ' || r.code,
      r.title || ' · ' || to_char(r.end_date, 'DD/MM/YYYY'), '/kinh-doanh/hop-dong/' || r.id, 'expiring-' || r.id);
  end loop;

  return jsonb_build_object('receivables_created', n_recv, 'ran_at', now());
end $$;

-- Thông báo duyệt báo giá / hợp đồng
create or replace function public.sales_docs_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  kind text := case tg_table_name when 'quotations' then 'báo giá' else 'hợp đồng' end;
  link text := case tg_table_name when 'quotations' then '/kinh-doanh/bao-gia/' else '/kinh-doanh/hop-dong/' end || new.id;
begin
  if new.status::text = 'pending_approval' and old.status::text <> 'pending_approval' then
    perform public.notify_role('DIRECTOR', 'approval_request', 'Chờ duyệt ' || kind || ' ' || new.code, new.title, link,
      'approval-' || new.id || '-' || extract(epoch from now())::bigint);
  elsif new.status::text in ('approved', 'rejected') and old.status::text = 'pending_approval' then
    perform public.notify(new.owner_id, 'approval_result',
      upper(left(kind, 1)) || substr(kind, 2) || ' ' || new.code || case when new.status::text = 'approved' then ' đã được duyệt' else ' bị từ chối' end,
      new.approval_note, link);
  end if;
  return null;
end $$;
create trigger quotations_notify after update of status on public.quotations for each row execute function public.sales_docs_notify();
create trigger contracts_notify  after update of status on public.contracts  for each row execute function public.sales_docs_notify();

-- Lịch chạy hằng ngày 07:00 giờ Việt Nam (00:00 UTC), nếu pg_cron khả dụng
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('duc-quang-daily-jobs', '0 0 * * *', 'select public.run_daily_jobs()');
exception when others then
  raise notice 'pg_cron chưa khả dụng: %. Bật pg_cron trong Supabase rồi chạy lại cron.schedule.', sqlerrm;
end $$;

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.notifications        enable row level security;
alter table public.incidents            enable row level security;
alter table public.work_orders          enable row level security;
alter table public.work_order_photos    enable row level security;
alter table public.work_order_materials enable row level security;
alter table public.receivables          enable row level security;
alter table public.receipts             enable row level security;
alter table public.suppliers            enable row level security;
alter table public.payables             enable row level security;
alter table public.payments             enable row level security;

create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());

-- Phiếu công việc: kỹ thuật viên chỉ thấy / sửa phiếu được giao
create policy work_orders_select on public.work_orders for select to authenticated
  using ((deleted_at is null or public.has_permission('maintenance', 'DELETE'))
         and public.can_access('maintenance', 'VIEW', created_by, technician_id, null));
create policy work_orders_insert on public.work_orders for insert to authenticated
  with check (public.has_permission('maintenance', 'CREATE')
              and public.can_access('maintenance', 'CREATE', auth.uid(), technician_id, null)
              and exists (select 1 from public.elevators e where e.id = elevator_id));
create policy work_orders_update on public.work_orders for update to authenticated
  using (deleted_at is null and (public.can_access('maintenance', 'UPDATE', created_by, technician_id, null)
         or public.has_permission('maintenance', 'APPROVE') or public.can_assign_work()))
  with check (public.can_access('maintenance', 'UPDATE', created_by, technician_id, null)
              or public.has_permission('maintenance', 'APPROVE') or public.can_assign_work());

create policy wo_photos_select on public.work_order_photos for select to authenticated using (public.can_see_work_order(work_order_id));
create policy wo_photos_insert on public.work_order_photos for insert to authenticated
  with check (uploaded_by = auth.uid() and public.can_edit_work_order(work_order_id));
create policy wo_photos_delete on public.work_order_photos for delete to authenticated
  using (uploaded_by = auth.uid() and public.can_edit_work_order(work_order_id));

create policy wo_materials_select on public.work_order_materials for select to authenticated using (public.can_see_work_order(work_order_id));
create policy wo_materials_insert on public.work_order_materials for insert to authenticated
  with check (created_by = auth.uid() and public.can_edit_work_order(work_order_id));
create policy wo_materials_delete on public.work_order_materials for delete to authenticated
  using (created_by = auth.uid() and public.can_edit_work_order(work_order_id));

-- Sự cố: ai có quyền tạo phiếu bảo trì đều báo được sự cố trên thang mình thấy
create policy incidents_select on public.incidents for select to authenticated
  using ((deleted_at is null or public.has_permission('maintenance', 'DELETE'))
         and (created_by = auth.uid()
              or public.can_access('maintenance', 'VIEW', created_by,
                   (select technician_id from public.work_orders w where w.id = work_order_id), null)));
create policy incidents_insert on public.incidents for insert to authenticated
  with check (public.has_permission('maintenance', 'CREATE') and exists (select 1 from public.elevators e where e.id = elevator_id));
create policy incidents_update on public.incidents for update to authenticated
  using (deleted_at is null and (public.can_assign_work() or created_by = auth.uid()))
  with check (public.can_assign_work() or created_by = auth.uid());

-- Công nợ phải thu: Sale xem khoản của khách mình / mình phụ trách thu (chỉ xem)
create policy receivables_select on public.receivables for select to authenticated
  using ((deleted_at is null or public.has_permission('finance', 'DELETE'))
         and public.can_access('finance', 'VIEW', public.customer_owner(customer_id), collector_id, public.customer_department(customer_id)));
create policy receivables_insert on public.receivables for insert to authenticated
  with check (public.has_permission('finance', 'CREATE'));
create policy receivables_update on public.receivables for update to authenticated
  using (deleted_at is null and public.has_permission('finance', 'UPDATE'))
  with check (public.has_permission('finance', 'UPDATE'));

create policy receipts_select on public.receipts for select to authenticated
  using (public.permission_scope('finance', 'VIEW') = 'ALL'
         or exists (select 1 from public.receivables r where r.id = receivable_id));
create policy receipts_insert on public.receipts for insert to authenticated
  with check (public.has_permission('finance', 'CREATE'));
create policy receipts_update on public.receipts for update to authenticated
  using (public.has_permission('finance', 'UPDATE')) with check (public.has_permission('finance', 'UPDATE'));

-- Nhà cung cấp, phải trả, phiếu chi: chỉ người xem tài chính toàn công ty
create policy suppliers_select on public.suppliers for select to authenticated
  using (public.permission_scope('finance', 'VIEW') = 'ALL' or public.has_permission('warehouse', 'VIEW'));
create policy suppliers_write on public.suppliers for insert to authenticated with check (public.has_permission('finance', 'CREATE'));
create policy suppliers_update on public.suppliers for update to authenticated
  using (deleted_at is null and public.has_permission('finance', 'UPDATE')) with check (public.has_permission('finance', 'UPDATE'));

create policy payables_select on public.payables for select to authenticated
  using ((deleted_at is null or public.has_permission('finance', 'DELETE')) and public.permission_scope('finance', 'VIEW') = 'ALL');
create policy payables_insert on public.payables for insert to authenticated with check (public.has_permission('finance', 'CREATE'));
create policy payables_update on public.payables for update to authenticated
  using (deleted_at is null and public.has_permission('finance', 'UPDATE')) with check (public.has_permission('finance', 'UPDATE'));

create policy payments_select on public.payments for select to authenticated using (public.permission_scope('finance', 'VIEW') = 'ALL');
create policy payments_insert on public.payments for insert to authenticated with check (public.has_permission('finance', 'CREATE'));
create policy payments_update on public.payments for update to authenticated
  using (public.has_permission('finance', 'UPDATE')) with check (public.has_permission('finance', 'UPDATE'));

-- =====================================================================
-- LƯU TRỮ ẢNH HIỆN TRƯỜNG (đường dẫn: <work_order_id>/<tên file>)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('work-order-photos', 'work-order-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "wo photos read" on storage.objects for select to authenticated
  using (bucket_id = 'work-order-photos' and public.can_see_work_order(((storage.foldername(name))[1])::uuid));
create policy "wo photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'work-order-photos' and public.can_edit_work_order(((storage.foldername(name))[1])::uuid));
create policy "wo photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'work-order-photos' and owner = auth.uid() and public.can_edit_work_order(((storage.foldername(name))[1])::uuid));

-- Nhật ký thao tác
select public.enable_audit('public.work_orders');
select public.enable_audit('public.work_order_materials');
select public.enable_audit('public.incidents');
select public.enable_audit('public.receivables');
select public.enable_audit('public.receipts');
select public.enable_audit('public.suppliers');
select public.enable_audit('public.payables');
select public.enable_audit('public.payments');
