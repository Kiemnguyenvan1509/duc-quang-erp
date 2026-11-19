-- =====================================================================
-- ĐỢT 3 · Kho vật tư · Dashboard · Quản trị tài khoản & phân quyền
-- Quyết định #6: Quản lý kho lập phiếu; chỉ Giám đốc (warehouse APPROVE)
-- duyệt phiếu XUẤT và phiếu KIỂM KÊ / điều chỉnh mới làm thay đổi tồn.
-- Phiếu NHẬP do Quản lý kho ghi sổ trực tiếp.
-- Tồn kho (items.on_hand) chỉ thay đổi qua ghi sổ phiếu, có thẻ kho đầy đủ.
-- =====================================================================

create type public.stock_voucher_kind   as enum ('receipt', 'issue', 'adjustment');
create type public.stock_voucher_status as enum ('draft', 'pending_approval', 'approved', 'rejected', 'cancelled');

create sequence public.item_code_seq;
create sequence public.stock_voucher_code_seq;

create or replace function public.is_stock_context()
returns boolean language sql stable as $$ select coalesce(current_setting('app.stock', true), '') = 'on' $$;

-- =====================================================================
-- BẢNG
-- =====================================================================
create table public.items (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique default 'VT' || lpad(nextval('public.item_code_seq')::text, 5, '0'),
  name       text not null check (length(trim(name)) > 0),
  category   text,
  spec       text,                                  -- quy cách, mã hãng
  unit       text not null default 'cái',
  min_stock  numeric(12, 2) not null default 0 check (min_stock >= 0),  -- định mức tối thiểu
  on_hand    numeric(12, 2) not null default 0,     -- tồn hiện tại (hệ thống tính)
  unit_cost  numeric(15, 0) not null default 0 check (unit_cost >= 0),  -- đơn giá nhập gần nhất
  location   text,                                  -- vị trí kệ
  note       text,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.items (name);

create table public.stock_vouchers (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  kind          public.stock_voucher_kind not null,
  status        public.stock_voucher_status not null default 'draft',
  voucher_date  date not null default public.vn_today(),
  supplier_id   uuid references public.suppliers (id),
  work_order_id uuid references public.work_orders (id),
  requested_by  uuid references public.profiles (id) default auth.uid(),  -- người đề nghị / nhận vật tư
  reason        text,
  note          text,
  submitted_at  timestamptz,
  approved_by   uuid references public.profiles (id),
  approved_at   timestamptz,
  approval_note text,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index on public.stock_vouchers (kind, status);
create index on public.stock_vouchers (work_order_id);
create index on public.stock_vouchers (voucher_date desc);

create table public.stock_voucher_lines (
  id             uuid primary key default gen_random_uuid(),
  voucher_id     uuid not null references public.stock_vouchers (id) on delete cascade,
  item_id        uuid not null references public.items (id),
  quantity       numeric(12, 2) not null check (quantity >= 0),  -- kiểm kê: số đếm thực tế
  unit_cost      numeric(15, 0) check (unit_cost >= 0),
  system_qty     numeric(12, 2),                                 -- tồn sổ sách lúc ghi sổ
  wo_material_id uuid references public.work_order_materials (id) on delete set null,
  note           text,
  created_at     timestamptz not null default now()
);
create index on public.stock_voucher_lines (voucher_id);
create index on public.stock_voucher_lines (item_id);
create index on public.stock_voucher_lines (wo_material_id);

-- Thẻ kho
create table public.stock_movements (
  id            bigint generated always as identity primary key,
  item_id       uuid not null references public.items (id),
  voucher_id    uuid not null references public.stock_vouchers (id),
  line_id       uuid references public.stock_voucher_lines (id) on delete set null,
  delta         numeric(12, 2) not null,
  balance_after numeric(12, 2) not null,
  moved_at      timestamptz not null default now(),
  created_by    uuid references public.profiles (id) default auth.uid()
);
create index on public.stock_movements (item_id, moved_at desc);
create index on public.stock_movements (moved_at desc);

-- Vật tư trên phiếu việc có thể chọn từ danh mục kho
alter table public.work_order_materials add column item_id uuid references public.items (id);
create index on public.work_order_materials (item_id);

-- =====================================================================
-- TRIGGER
-- =====================================================================
create or replace function public.items_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_stock_context() then new.on_hand := 0; end if;
  elsif new.on_hand is distinct from old.on_hand and not public.is_stock_context() then
    raise exception 'Tồn kho chỉ thay đổi qua phiếu nhập / xuất / kiểm kê' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger items_guard before insert or update on public.items for each row execute function public.items_guard();
create trigger items_updated_at before update on public.items for each row execute function public.set_updated_at();
create trigger items_soft_delete before update of deleted_at on public.items for each row execute function public.guard_soft_delete('warehouse');

create or replace function public.stock_vouchers_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.code := case new.kind when 'receipt' then 'PN' when 'issue' then 'PX' else 'PK' end
                || to_char(now(), 'YY') || '-' || lpad(nextval('public.stock_voucher_code_seq')::text, 5, '0');
    if new.status <> 'draft' and not public.is_stock_context() then
      raise exception 'Phiếu kho mới phải ở trạng thái nháp';
    end if;
    -- Kỹ thuật viên chỉ lập đề nghị xuất; nhập kho và kiểm kê do Quản lý kho
    if new.kind <> 'issue' and not public.has_permission('warehouse', 'UPDATE') then
      raise exception 'Chỉ Quản lý kho được lập phiếu nhập hoặc kiểm kê' using errcode = '42501';
    end if;
    if new.kind <> 'receipt' then new.supplier_id := null; end if;
    return new;
  end if;

  if new.deleted_at is distinct from old.deleted_at then
    if new.deleted_at is not null and old.status = 'approved' then
      raise exception 'Phiếu đã ghi sổ, không xóa được. Lập phiếu điều chỉnh nếu cần.';
    end if;
    return new;
  end if;
  if new.kind <> old.kind or new.code <> old.code then raise exception 'Không được đổi loại hoặc số phiếu'; end if;
  if new.status is distinct from old.status and not public.is_stock_context() then
    raise exception 'Dùng chức năng gửi duyệt / duyệt / ghi sổ để đổi trạng thái phiếu' using errcode = '42501';
  end if;
  if old.status not in ('draft', 'rejected') and not public.is_stock_context() then
    raise exception 'Phiếu đã gửi duyệt hoặc đã ghi sổ, không được sửa' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger stock_vouchers_guard before insert or update on public.stock_vouchers for each row execute function public.stock_vouchers_guard();
create trigger stock_vouchers_updated_at before update on public.stock_vouchers for each row execute function public.set_updated_at();
create trigger stock_vouchers_soft_delete before update of deleted_at on public.stock_vouchers for each row execute function public.guard_soft_delete('warehouse');

create or replace function public.stock_lines_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v public.stock_vouchers;
begin
  select * into v from public.stock_vouchers where id = coalesce(new.voucher_id, old.voucher_id);
  if not public.is_stock_context() and v.status not in ('draft', 'rejected') then
    raise exception 'Phiếu đã gửi duyệt hoặc đã ghi sổ, không sửa dòng vật tư được' using errcode = '42501';
  end if;
  if tg_op <> 'DELETE' then
    if v.kind <> 'adjustment' and new.quantity <= 0 then raise exception 'Số lượng phải lớn hơn 0'; end if;
    if v.kind <> 'receipt' then new.unit_cost := null; end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger stock_lines_guard before insert or update or delete on public.stock_voucher_lines
  for each row execute function public.stock_lines_guard();

-- Vật tư phiếu việc chọn từ danh mục: lấy tên, đơn vị theo danh mục
create or replace function public.wo_materials_fill()
returns trigger language plpgsql security definer set search_path = public as $$
declare i public.items;
begin
  if new.item_id is not null then
    select * into i from public.items where id = new.item_id and deleted_at is null;
    if not found then raise exception 'Vật tư không có trong danh mục kho'; end if;
    new.material_name := i.name;
    new.unit := i.unit;
  end if;
  return new;
end $$;
create trigger wo_materials_fill before insert or update of item_id on public.work_order_materials
  for each row execute function public.wo_materials_fill();

-- =====================================================================
-- GHI SỔ / DUYỆT PHIẾU KHO
-- =====================================================================
create or replace function public.apply_stock_voucher(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.stock_vouchers;
  l record;
  cur numeric;
  minq numeric;
  d numeric;
  n int := 0;
begin
  select * into v from public.stock_vouchers where id = p_id;
  perform set_config('app.stock', 'on', true);
  for l in select x.*, i.name as item_name, i.unit as item_unit from public.stock_voucher_lines x
             join public.items i on i.id = x.item_id
            where x.voucher_id = p_id order by x.item_id, x.created_at
  loop
    select on_hand, min_stock into cur, minq from public.items where id = l.item_id for update;
    d := case v.kind when 'receipt' then l.quantity when 'issue' then -l.quantity else l.quantity - cur end;
    if cur + d < 0 then
      raise exception 'Không đủ tồn kho: % (còn % %, cần %)', l.item_name,
        to_char(cur, 'FM999G999G990D##'), l.item_unit, to_char(l.quantity, 'FM999G999G990D##');
    end if;
    update public.items
       set on_hand = cur + d,
           unit_cost = case when v.kind = 'receipt' and coalesce(l.unit_cost, 0) > 0 then l.unit_cost else unit_cost end
     where id = l.item_id;
    update public.stock_voucher_lines set system_qty = cur where id = l.id;
    if d <> 0 then
      insert into public.stock_movements (item_id, voucher_id, line_id, delta, balance_after)
      values (l.item_id, p_id, l.id, d, cur + d);
    end if;
    if minq > 0 and cur + d < minq then
      perform public.notify_role('WAREHOUSE_MANAGER', 'low_stock', 'Dưới định mức: ' || l.item_name,
        'Còn ' || to_char(cur + d, 'FM999G999G990D##') || ' ' || l.item_unit || ' · định mức ' || to_char(minq, 'FM999G999G990D##'),
        '/kho/vat-tu/' || l.item_id, 'lowstock-' || l.item_id || '-' || public.vn_today());
    end if;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Phiếu chưa có dòng vật tư'; end if;
end $$;

create or replace function public.stock_voucher_action(p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.stock_vouchers;
  me uuid := auth.uid();
  label text;
  link text := '/kho/phieu/' || p_id;
begin
  select * into v from public.stock_vouchers where id = p_id and deleted_at is null for update;
  if not found or not public.can_access('warehouse', 'VIEW', v.created_by, v.requested_by, null) then
    raise exception 'Không tìm thấy phiếu kho';
  end if;
  label := case v.kind when 'receipt' then 'phiếu nhập' when 'issue' then 'phiếu xuất' else 'phiếu kiểm kê' end;
  perform set_config('app.stock', 'on', true);

  if p_action = 'submit' then
    if v.kind = 'receipt' then raise exception 'Phiếu nhập không cần duyệt, dùng Ghi sổ'; end if;
    if v.status not in ('draft', 'rejected') then raise exception 'Phiếu không ở trạng thái nháp'; end if;
    if v.created_by is distinct from me and not public.has_permission('warehouse', 'UPDATE') then
      raise exception 'Bạn không có quyền gửi duyệt phiếu này' using errcode = '42501';
    end if;
    if not exists (select 1 from public.stock_voucher_lines where voucher_id = p_id) then
      raise exception 'Phiếu chưa có dòng vật tư';
    end if;
    update public.stock_vouchers set status = 'pending_approval', submitted_at = now(), approval_note = null where id = p_id;
    perform public.notify_role('DIRECTOR', 'approval_request', 'Chờ duyệt ' || label || ' ' || v.code,
      coalesce(v.reason, ''), link, 'stock-approval-' || p_id || '-' || extract(epoch from now())::bigint);

  elsif p_action = 'post' then
    if v.kind <> 'receipt' then raise exception 'Phiếu xuất / kiểm kê cần Giám đốc duyệt'; end if;
    if v.status not in ('draft', 'rejected') then raise exception 'Phiếu không ở trạng thái nháp'; end if;
    if not public.has_permission('warehouse', 'UPDATE') then
      raise exception 'Chỉ Quản lý kho được ghi sổ phiếu nhập' using errcode = '42501';
    end if;
    perform public.apply_stock_voucher(p_id);
    update public.stock_vouchers set status = 'approved', approved_by = me, approved_at = now() where id = p_id;

  elsif p_action in ('approve', 'reject') then
    if v.status <> 'pending_approval' then raise exception 'Phiếu không ở trạng thái chờ duyệt'; end if;
    if not public.has_permission('warehouse', 'APPROVE') then
      raise exception 'Chỉ Giám đốc được duyệt xuất kho và điều chỉnh tồn' using errcode = '42501';
    end if;
    if p_action = 'approve' then
      perform public.apply_stock_voucher(p_id);
      update public.stock_vouchers set status = 'approved', approved_by = me, approved_at = now(), approval_note = p_note where id = p_id;
    else
      if coalesce(trim(p_note), '') = '' then raise exception 'Cần ghi lý do từ chối'; end if;
      update public.stock_vouchers set status = 'rejected', approved_by = me, approved_at = now(), approval_note = p_note where id = p_id;
    end if;
    perform public.notify(u, 'approval_result',
      upper(left(label, 1)) || substr(label, 2) || ' ' || v.code || case when p_action = 'approve' then ' đã được duyệt' else ' bị từ chối' end,
      p_note, link)
      from (select distinct x from unnest(array[v.created_by, v.requested_by]) x where x is not null and x <> me) s(u);

  elsif p_action = 'cancel' then
    if v.status not in ('draft', 'rejected', 'pending_approval') then raise exception 'Phiếu đã ghi sổ hoặc đã hủy'; end if;
    if v.created_by is distinct from me and not public.has_permission('warehouse', 'UPDATE') and not public.has_permission('warehouse', 'APPROVE') then
      raise exception 'Bạn không có quyền hủy phiếu này' using errcode = '42501';
    end if;
    update public.stock_vouchers set status = 'cancelled', approval_note = coalesce(p_note, approval_note) where id = p_id;
  else
    raise exception 'Thao tác không hợp lệ';
  end if;
  perform set_config('app.stock', '', true);
end $$;

-- Kỹ thuật viên đề nghị xuất kho cho vật tư đã ghi trên phiếu việc (chọn từ danh mục, chưa đề nghị)
create or replace function public.request_issue_from_work_order(p_wo uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  w public.work_orders;
  vid uuid;
  n int;
begin
  if not public.has_permission('warehouse', 'CREATE') then
    raise exception 'Bạn không có quyền lập đề nghị xuất kho' using errcode = '42501';
  end if;
  if not public.can_see_work_order(p_wo) then raise exception 'Không tìm thấy phiếu công việc'; end if;
  select * into w from public.work_orders where id = p_wo;
  if w.status = 'cancelled' or w.deleted_at is not null then raise exception 'Phiếu công việc đã hủy'; end if;

  insert into public.stock_vouchers (kind, work_order_id, requested_by, reason)
  values ('issue', p_wo, coalesce(w.technician_id, auth.uid()), 'Xuất vật tư cho ' || w.code || ' · ' || w.title)
  returning id into vid;

  insert into public.stock_voucher_lines (voucher_id, item_id, quantity, wo_material_id)
  select vid, m.item_id, m.quantity, m.id from public.work_order_materials m
   where m.work_order_id = p_wo and m.item_id is not null
     and not exists (select 1 from public.stock_voucher_lines l join public.stock_vouchers sv on sv.id = l.voucher_id
                      where l.wo_material_id = m.id and sv.status not in ('cancelled', 'rejected') and sv.deleted_at is null);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Không có vật tư kho nào cần đề nghị xuất (chọn vật tư từ danh mục kho trước)'; end if;

  perform public.stock_voucher_action(vid, 'submit');
  return vid;
end $$;

-- =====================================================================
-- RLS KHO
-- =====================================================================
alter table public.items               enable row level security;
alter table public.stock_vouchers      enable row level security;
alter table public.stock_voucher_lines enable row level security;
alter table public.stock_movements     enable row level security;

create policy items_select on public.items for select to authenticated
  using ((deleted_at is null or public.has_permission('warehouse', 'DELETE'))
         and (public.has_permission('warehouse', 'VIEW') or public.has_permission('maintenance', 'UPDATE')));
create policy items_insert on public.items for insert to authenticated
  with check (public.permission_scope('warehouse', 'CREATE') = 'ALL');
create policy items_update on public.items for update to authenticated
  using (deleted_at is null and public.has_permission('warehouse', 'UPDATE'))
  with check (public.has_permission('warehouse', 'UPDATE'));

create policy stock_vouchers_select on public.stock_vouchers for select to authenticated
  using ((deleted_at is null or public.has_permission('warehouse', 'DELETE'))
         and public.can_access('warehouse', 'VIEW', created_by, requested_by, null));
create policy stock_vouchers_insert on public.stock_vouchers for insert to authenticated
  with check (public.has_permission('warehouse', 'CREATE') and created_by = auth.uid());
create policy stock_vouchers_update on public.stock_vouchers for update to authenticated
  using (deleted_at is null and (public.has_permission('warehouse', 'UPDATE') or created_by = auth.uid()))
  with check (public.has_permission('warehouse', 'UPDATE') or created_by = auth.uid());

create policy stock_lines_select on public.stock_voucher_lines for select to authenticated
  using (exists (select 1 from public.stock_vouchers v where v.id = voucher_id));
create policy stock_lines_write on public.stock_voucher_lines for all to authenticated
  using (exists (select 1 from public.stock_vouchers v where v.id = voucher_id and v.status in ('draft', 'rejected')
                 and (public.has_permission('warehouse', 'UPDATE') or v.created_by = auth.uid())))
  with check (exists (select 1 from public.stock_vouchers v where v.id = voucher_id and v.status in ('draft', 'rejected')
                 and (public.has_permission('warehouse', 'UPDATE') or v.created_by = auth.uid())));

create policy stock_movements_select on public.stock_movements for select to authenticated
  using (public.permission_scope('warehouse', 'VIEW') = 'ALL');

select public.enable_audit('public.items');
select public.enable_audit('public.stock_vouchers');
select public.enable_audit('public.stock_voucher_lines');

-- Xóa mềm: thêm bảng kho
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
    when 'items' then 'warehouse'     when 'stock_vouchers' then 'warehouse'
  end;
  if m is null then raise exception 'Bảng không hỗ trợ xóa mềm'; end if;
  if not public.has_permission(m, 'DELETE') then
    raise exception 'Bạn không có quyền xóa hoặc khôi phục dữ liệu' using errcode = '42501';
  end if;
  execute format('update public.%I set deleted_at = %s where id = $1', p_table,
                 case when p_restore then 'null' else 'now()' end) using p_id;
end $$;

-- =====================================================================
-- DASHBOARD: chạy theo quyền người xem (security invoker → RLS tự giới hạn phạm vi)
-- Lọc phòng ban áp dụng cho Kinh doanh, Khách hàng (phòng phụ trách) và Vận hành (phòng của KTV).
-- =====================================================================
create or replace function public.dashboard_stats(p_from date, p_to date, p_department uuid default null)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  today  date := public.vn_today();
  t_from timestamptz := p_from::timestamp at time zone 'Asia/Ho_Chi_Minh';
  t_to   timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  dep    uuid := p_department;
  res    jsonb := jsonb_build_object('from', p_from, 'to', p_to);
begin
  if public.has_permission('sales', 'VIEW') then
    res := res || jsonb_build_object('sales', jsonb_build_object(
      'contracts_count', (select count(*) from public.contracts c where c.deleted_at is null
          and c.status in ('approved', 'active', 'completed') and c.signed_date between p_from and p_to
          and (dep is null or c.department_id = dep)),
      'contracts_value', (select coalesce(sum(c.value), 0) from public.contracts c where c.deleted_at is null
          and c.status in ('approved', 'active', 'completed') and c.signed_date between p_from and p_to
          and (dep is null or c.department_id = dep)),
      'quotations_sent', (select count(*) from public.quotations q where q.deleted_at is null
          and q.sent_at >= t_from and q.sent_at < t_to and (dep is null or q.department_id = dep)),
      'quotations_pending', (select count(*) from public.quotations q where q.deleted_at is null
          and q.status = 'pending_approval' and (dep is null or q.department_id = dep)),
      'opps_won', (select count(*) from public.opportunities o where o.deleted_at is null
          and o.stage in ('won', 'handed_over') and o.closed_at >= t_from and o.closed_at < t_to and (dep is null or o.department_id = dep)),
      'opps_lost', (select count(*) from public.opportunities o where o.deleted_at is null
          and o.stage = 'lost' and o.closed_at >= t_from and o.closed_at < t_to and (dep is null or o.department_id = dep)),
      'pipeline_value', (select coalesce(sum(o.expected_value), 0) from public.opportunities o where o.deleted_at is null
          and o.stage not in ('won', 'handed_over', 'lost') and (dep is null or o.department_id = dep)),
      'pipeline_count', (select count(*) from public.opportunities o where o.deleted_at is null
          and o.stage not in ('won', 'handed_over', 'lost') and (dep is null or o.department_id = dep)),
      'by_type', (select coalesce(jsonb_agg(jsonb_build_object('type', t, 'value', v, 'count', n) order by v desc), '[]')
          from (select c.contract_type t, sum(c.value) v, count(*) n from public.contracts c where c.deleted_at is null
                  and c.status in ('approved', 'active', 'completed') and c.signed_date between p_from and p_to
                  and (dep is null or c.department_id = dep) group by 1) s),
      'by_staff', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'value', s.v, 'count', s.n, 'target', s.target) order by s.v desc), '[]')
          from (select p.full_name name, coalesce(sum(c.value), 0) v, count(c.id) n,
                       (select coalesce(sum(t.target_amount), 0) from public.sales_targets t
                         where t.user_id = p.id and t.month between date_trunc('month', p_from::timestamp)::date and p_to) target
                  from public.contracts c join public.profiles p on p.id = c.owner_id
                 where c.deleted_at is null and c.status in ('approved', 'active', 'completed')
                   and c.signed_date between p_from and p_to and (dep is null or c.department_id = dep)
                 group by p.id, p.full_name order by 2 desc limit 8) s),
      'series', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'),
            'value', (select coalesce(sum(c.value), 0) from public.contracts c where c.deleted_at is null
                and c.status in ('approved', 'active', 'completed') and c.signed_date >= m and c.signed_date < (m + interval '1 month')::date
                and (dep is null or c.department_id = dep))) order by m)
          from (select (date_trunc('month', p_to::timestamp) - make_interval(months => k))::date m from generate_series(0, 5) k) mm)
    ));
  end if;

  if public.has_permission('customers', 'VIEW') then
    res := res || jsonb_build_object('customers', jsonb_build_object(
      'total', (select count(*) from public.customers c where c.deleted_at is null and (dep is null or c.department_id = dep)),
      'new_in_period', (select count(*) from public.customers c where c.deleted_at is null
          and c.created_at >= t_from and c.created_at < t_to and (dep is null or c.department_id = dep)),
      'uncontacted', (select count(*) from public.customers c where c.deleted_at is null and c.last_activity_at is null
          and c.assigned_at < now() - make_interval(hours => public.setting_int('lead_uncontacted_hours', 24))
          and (dep is null or c.department_id = dep)),
      'no_activity', (select count(*) from public.customers c where c.deleted_at is null
          and c.last_activity_at < now() - make_interval(days => public.setting_int('no_activity_days', 14))
          and (dep is null or c.department_id = dep)),
      'follow_up_today', (select count(*) from public.customers c where c.deleted_at is null
          and (c.next_follow_up_at at time zone 'Asia/Ho_Chi_Minh')::date = today and (dep is null or c.department_id = dep)),
      'by_source', (select coalesce(jsonb_object_agg(s, n), '{}') from (select c.source s, count(*) n from public.customers c
          where c.deleted_at is null and c.created_at >= t_from and c.created_at < t_to
            and (dep is null or c.department_id = dep) group by 1) x)
    ));
  end if;

  if public.has_permission('maintenance', 'VIEW') then
    res := res || jsonb_build_object('operations', jsonb_build_object(
      'planned', (select count(*) from public.work_orders w left join public.profiles p on p.id = w.technician_id
          where w.deleted_at is null and w.status <> 'cancelled' and w.planned_date between p_from and p_to
            and (dep is null or p.department_id = dep)),
      'done', (select count(*) from public.work_orders w left join public.profiles p on p.id = w.technician_id
          where w.deleted_at is null and w.status in ('completed', 'approved') and w.planned_date between p_from and p_to
            and (dep is null or p.department_id = dep)),
      'overdue', (select count(*) from public.work_orders w left join public.profiles p on p.id = w.technician_id
          where w.deleted_at is null and w.status in ('new', 'assigned', 'in_progress') and w.planned_date < today
            and (dep is null or p.department_id = dep)),
      'unassigned', (select count(*) from public.work_orders w where w.deleted_at is null and w.status = 'new' and dep is null),
      'pending_approval', (select count(*) from public.work_orders w left join public.profiles p on p.id = w.technician_id
          where w.deleted_at is null and w.status = 'completed' and (dep is null or p.department_id = dep)),
      'incidents', (select count(*) from public.incidents i where i.deleted_at is null and i.reported_at >= t_from and i.reported_at < t_to),
      'incidents_open', (select count(*) from public.incidents i where i.deleted_at is null and i.status in ('open', 'in_progress')),
      'trapped', (select count(*) from public.incidents i where i.deleted_at is null and i.severity = 'trapped'
          and i.reported_at >= t_from and i.reported_at < t_to),
      'elevators', (select coalesce(jsonb_object_agg(s, n), '{}') from (select e.status s, count(*) n from public.elevators e
          where e.deleted_at is null group by 1) x),
      'by_technician', (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'done', s.done, 'open', s.open, 'overdue', s.overdue) order by s.done desc), '[]')
          from (select p.full_name name,
                       count(*) filter (where w.status in ('completed', 'approved')) done,
                       count(*) filter (where w.status in ('assigned', 'in_progress')) open,
                       count(*) filter (where w.status in ('assigned', 'in_progress') and w.planned_date < today) overdue
                  from public.work_orders w join public.profiles p on p.id = w.technician_id
                 where w.deleted_at is null and w.status <> 'cancelled' and w.planned_date between p_from and p_to
                   and (dep is null or p.department_id = dep)
                 group by p.id, p.full_name order by 2 desc limit 10) s)
    ));
  end if;

  if public.has_permission('finance', 'VIEW') then
    res := res || jsonb_build_object('finance', jsonb_build_object(
      'received', (select coalesce(sum(amount), 0) from public.receipts where status = 'confirmed' and received_date between p_from and p_to),
      'paid', (select coalesce(sum(amount), 0) from public.payments where status = 'confirmed' and paid_date between p_from and p_to),
      'receivable_outstanding', (select coalesce(sum(amount - paid_amount), 0) from public.receivables where deleted_at is null and status in ('unpaid', 'partial')),
      'receivable_overdue', (select coalesce(sum(amount - paid_amount), 0) from public.receivables where deleted_at is null and status in ('unpaid', 'partial') and due_date < today),
      'overdue_count', (select count(*) from public.receivables where deleted_at is null and status in ('unpaid', 'partial') and due_date < today),
      'payable_outstanding', (select coalesce(sum(amount - paid_amount), 0) from public.payables where deleted_at is null and status in ('unpaid', 'partial')),
      'drafts', (select (select count(*) from public.receipts where status = 'draft') + (select count(*) from public.payments where status = 'draft')),
      'top_debtors', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'remain', s.remain, 'overdue', s.overdue) order by s.remain desc), '[]')
          from (select c.id, c.name, sum(r.amount - r.paid_amount) remain,
                       sum(r.amount - r.paid_amount) filter (where r.due_date < today) overdue
                  from public.receivables r join public.customers c on c.id = r.customer_id
                 where r.deleted_at is null and r.status in ('unpaid', 'partial')
                 group by c.id, c.name order by 3 desc limit 5) s),
      'series', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'),
            'received', (select coalesce(sum(amount), 0) from public.receipts where status = 'confirmed'
                and received_date >= m and received_date < (m + interval '1 month')::date),
            'paid', (select coalesce(sum(amount), 0) from public.payments where status = 'confirmed'
                and paid_date >= m and paid_date < (m + interval '1 month')::date)) order by m)
          from (select (date_trunc('month', p_to::timestamp) - make_interval(months => k))::date m from generate_series(0, 5) k) mm)
    ));
  end if;

  if public.has_permission('warehouse', 'VIEW') then
    res := res || jsonb_build_object('warehouse', jsonb_build_object(
      'items', (select count(*) from public.items where deleted_at is null),
      'low_stock', (select count(*) from public.items where deleted_at is null and min_stock > 0 and on_hand < min_stock),
      'stock_value', (select coalesce(sum(on_hand * unit_cost), 0) from public.items where deleted_at is null),
      'pending', (select count(*) from public.stock_vouchers where deleted_at is null and status = 'pending_approval')
    ));
  end if;
  return res;
end $$;

-- =====================================================================
-- QUẢN TRỊ TÀI KHOẢN (chỉ system MANAGE)
-- =====================================================================
create or replace function public.require_manage()
returns void language plpgsql stable as $$
begin
  if not public.has_permission('system', 'MANAGE') then
    raise exception 'Chỉ Quản trị hệ thống được thực hiện' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_create_user(
  p_email text, p_password text, p_full_name text,
  p_department uuid default null, p_position text default null, p_phone text default null,
  p_roles text[] default '{}'
) returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := gen_random_uuid();
  em text := lower(trim(p_email));
begin
  perform public.require_manage();
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email không hợp lệ'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Mật khẩu tối thiểu 8 ký tự'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Nhập họ tên'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'Email đã được sử dụng'; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    em, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', trim(p_full_name), 'username', split_part(em, '@', 1)),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());

  update public.profiles
     set full_name = trim(p_full_name), department_id = p_department, position = p_position, phone = p_phone
   where id = uid;
  insert into public.user_roles (user_id, role_code, granted_by)
  select uid, r, auth.uid() from unnest(p_roles) r where r in (select code from public.roles);
  return uid;
end $$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.require_manage();
  if length(coalesce(p_password, '')) < 8 then raise exception 'Mật khẩu tối thiểu 8 ký tự'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_user;
  if not found then raise exception 'Không tìm thấy tài khoản'; end if;
end $$;

create or replace function public.admin_set_status(p_user uuid, p_status public.user_status)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage();
  if p_user = auth.uid() then raise exception 'Không thể tự khóa tài khoản của mình'; end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then raise exception 'Không tìm thấy tài khoản'; end if;
  -- Khóa: chặn đăng nhập và đăng xuất mọi phiên đang mở
  update auth.users set banned_until = case when p_status = 'locked' then now() + interval '100 years' end where id = p_user;
  if p_status = 'locked' then delete from auth.sessions where user_id = p_user; end if;
end $$;

create or replace function public.admin_set_roles(p_user uuid, p_roles text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_manage();
  if p_user = auth.uid() and not ('SUPER_ADMIN' = any (p_roles)) then
    raise exception 'Không thể tự gỡ vai trò Quản trị hệ thống của mình';
  end if;
  delete from public.user_roles where user_id = p_user and not (role_code = any (p_roles));
  insert into public.user_roles (user_id, role_code, granted_by)
  select p_user, r, auth.uid() from unnest(p_roles) r where r in (select code from public.roles)
  on conflict do nothing;
end $$;

-- Không cho gỡ quyền quản trị của SUPER_ADMIN (tránh khóa chết hệ thống)
create or replace function public.role_permissions_guard()
returns trigger language plpgsql as $$
begin
  if old.role_code = 'SUPER_ADMIN' and old.module = 'system' and old.action = 'MANAGE'
     and (tg_op = 'DELETE' or (new.role_code, new.module, new.action, new.scope) is distinct from (old.role_code, old.module, old.action, old.scope)) then
    raise exception 'Không được gỡ quyền quản trị hệ thống của vai trò SUPER_ADMIN';
  end if;
  return coalesce(new, old);
end $$;
create trigger role_permissions_guard before update or delete on public.role_permissions
  for each row execute function public.role_permissions_guard();

-- Hàm nội bộ: không gọi trực tiếp qua API
revoke execute on function public.apply_stock_voucher(uuid) from public, anon, authenticated;
revoke execute on function public.admin_create_user(text, text, text, uuid, text, text, text[]) from public, anon;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
revoke execute on function public.admin_set_status(uuid, public.user_status) from public, anon;
revoke execute on function public.admin_set_roles(uuid, text[]) from public, anon;
revoke execute on function public.stock_voucher_action(uuid, text, text) from public, anon;
revoke execute on function public.request_issue_from_work_order(uuid) from public, anon;
revoke execute on function public.dashboard_stats(date, date, uuid) from public, anon;
