-- Tổng quan: công nợ phải thu (tổng, quá hạn, top khách nợ) bỏ qua khách hàng đã xóa mềm.
-- (Chép nguyên dashboard_stats từ migration 000006, chỉ thêm điều kiện lọc khách đã xóa ở mục finance.)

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
      'receivable_outstanding', (select coalesce(sum(amount - paid_amount), 0) from public.receivables r where r.deleted_at is null and not exists (select 1 from public.customers c where c.id = r.customer_id and c.deleted_at is not null) and status in ('unpaid', 'partial')),
      'receivable_overdue', (select coalesce(sum(amount - paid_amount), 0) from public.receivables r where r.deleted_at is null and not exists (select 1 from public.customers c where c.id = r.customer_id and c.deleted_at is not null) and status in ('unpaid', 'partial') and due_date < today),
      'overdue_count', (select count(*) from public.receivables r where r.deleted_at is null and not exists (select 1 from public.customers c where c.id = r.customer_id and c.deleted_at is not null) and status in ('unpaid', 'partial') and due_date < today),
      'payable_outstanding', (select coalesce(sum(amount - paid_amount), 0) from public.payables where deleted_at is null and status in ('unpaid', 'partial')),
      'drafts', (select (select count(*) from public.receipts where status = 'draft') + (select count(*) from public.payments where status = 'draft')),
      'top_debtors', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'remain', s.remain, 'overdue', s.overdue) order by s.remain desc), '[]')
          from (select c.id, c.name, sum(r.amount - r.paid_amount) remain,
                       sum(r.amount - r.paid_amount) filter (where r.due_date < today) overdue
                  from public.receivables r join public.customers c on c.id = r.customer_id
                 where r.deleted_at is null and c.deleted_at is null and r.status in ('unpaid', 'partial')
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
