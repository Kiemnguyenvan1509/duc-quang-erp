-- =====================================================================
-- ĐỢT 4 · Mã QR thang máy + trang báo sự cố công khai · VietQR thanh toán
-- (Quyết định 17/11/2026: chỉ VietQR, không tự đối soát ngân hàng;
--  quét QR thang mở trang báo sự cố công khai.)
-- =====================================================================

insert into public.app_settings (key, value, note) values
  ('company_hotline',   '""', 'Hotline kỹ thuật hiển thị trên tem QR và trang báo sự cố'),
  ('bank_bin',          '""', 'Mã BIN ngân hàng nhận tiền theo NAPAS (vd 970436 Vietcombank, 970418 BIDV, 970415 VietinBank)'),
  ('bank_name',         '""', 'Tên ngân hàng hiển thị'),
  ('bank_account_no',   '""', 'Số tài khoản nhận tiền'),
  ('bank_account_name', '""', 'Tên chủ tài khoản (in hoa, không dấu)'),
  ('qr_report_limit_per_hour', '3', 'Số lần báo sự cố qua QR tối đa cho mỗi thang trong 1 giờ')
on conflict (key) do nothing;

-- Kế toán (CONFIRM_PAYMENT) tự cập nhật thông tin tài khoản nhận tiền
create policy app_settings_bank on public.app_settings for update to authenticated
  using (key like 'bank\_%' and public.has_permission('finance', 'CONFIRM_PAYMENT'))
  with check (key like 'bank\_%' and public.has_permission('finance', 'CONFIRM_PAYMENT'));

-- ---------- Mã QR riêng cho từng thang (khó đoán, đổi được khi tem bị lộ / hỏng) ----------
create or replace function public.new_public_token()
returns text language sql volatile as $$
  select translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/=', '-_')
$$;

alter table public.elevators add column public_token text default public.new_public_token();
update public.elevators set public_token = public.new_public_token() where public_token is null;
alter table public.elevators alter column public_token set not null;
create unique index elevators_public_token on public.elevators (public_token);

create or replace function public.regenerate_elevator_qr(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare t text := public.new_public_token();
begin
  if not public.has_permission('elevators', 'UPDATE') then
    raise exception 'Bạn không có quyền đổi mã QR' using errcode = '42501';
  end if;
  if not exists (select 1 from public.elevators e where e.id = p_id and e.deleted_at is null
                 and public.can_access('elevators', 'UPDATE', public.customer_owner(e.customer_id), e.technician_id, null)) then
    raise exception 'Không tìm thấy thang máy';
  end if;
  update public.elevators set public_token = t where id = p_id;
  return t;
end $$;

-- Sự cố: ghi nguồn báo (nhân viên / khách quét QR)
alter table public.incidents add column source text not null default 'staff' check (source in ('staff', 'qr'));

-- ---------- RPC công khai (gọi được khi chưa đăng nhập) ----------
-- Chỉ trả thông tin tối thiểu để người ở tòa nhà nhận ra đúng thang.
create or replace function public.public_elevator_info(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', e.code,
    'label', nullif(concat_ws(' ', e.brand, e.model), ''),
    'location', e.location,
    'building', c.name,
    'status', e.status,
    'last_maintenance', (select max(w.completed_at) from public.work_orders w
                          where w.elevator_id = e.id and w.type = 'maintenance' and w.status in ('completed', 'approved') and w.deleted_at is null),
    'next_maintenance', (select min(w.planned_date) from public.work_orders w
                          where w.elevator_id = e.id and w.type = 'maintenance' and w.status in ('new', 'assigned', 'in_progress')
                            and w.planned_date >= public.vn_today() and w.deleted_at is null),
    'open_incident', exists (select 1 from public.incidents i where i.elevator_id = e.id and i.status in ('open', 'in_progress') and i.deleted_at is null),
    'under_contract', e.maintenance_contract_id is not null,
    'hotline', nullif((select value #>> '{}' from public.app_settings where key = 'company_hotline'), '')
  )
  from public.elevators e join public.customers c on c.id = e.customer_id
  where e.public_token = p_token and e.deleted_at is null and e.status <> 'decommissioned'
$$;

create or replace function public.public_report_incident(
  p_token text, p_severity public.incident_severity, p_description text,
  p_reporter_name text default null, p_reporter_phone text default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  e public.elevators;
  phone text := nullif(regexp_replace(coalesce(p_reporter_phone, ''), '[^0-9+]', '', 'g'), '');
  code text;
begin
  select * into e from public.elevators where public_token = p_token and deleted_at is null and status <> 'decommissioned';
  if not found then raise exception 'Mã QR không hợp lệ hoặc thang đã ngừng sử dụng'; end if;
  if length(trim(coalesce(p_description, ''))) < 5 then raise exception 'Vui lòng mô tả sự cố (ít nhất 5 ký tự)'; end if;
  if length(p_description) > 1000 then raise exception 'Mô tả quá dài (tối đa 1000 ký tự)'; end if;
  if phone is not null and phone !~ '^\+?[0-9]{9,12}$' then raise exception 'Số điện thoại không hợp lệ'; end if;
  if (select count(*) from public.incidents where elevator_id = e.id and source = 'qr' and reported_at > now() - interval '1 hour')
     >= public.setting_int('qr_report_limit_per_hour', 3) then
    raise exception 'Thang này vừa được báo sự cố. Kỹ thuật đã nhận thông tin; nếu khẩn cấp vui lòng gọi hotline.';
  end if;

  insert into public.incidents (elevator_id, severity, description, reporter_name, reporter_phone, source, created_by)
  values (e.id, p_severity, left(trim(p_description), 1000), left(nullif(trim(p_reporter_name), ''), 100), phone, 'qr', null)
  returning incidents.code into code;
  -- Báo thêm kỹ thuật viên phụ trách thang
  perform public.notify(e.technician_id, 'incident', 'Khách báo sự cố qua QR · ' || e.code, left(trim(p_description), 200),
    '/thang-may/' || e.id, 'qr-incident-' || code);
  return code;
end $$;

grant execute on function public.public_elevator_info(text) to anon, authenticated;
grant execute on function public.public_report_incident(text, public.incident_severity, text, text, text) to anon, authenticated;
