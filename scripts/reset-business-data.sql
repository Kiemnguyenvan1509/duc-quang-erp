-- =====================================================================
-- XÓA TOÀN BỘ DỮ LIỆU NGHIỆP VỤ (dữ liệu mẫu + dữ liệu kiểm thử) — KHÔNG HOÀN TÁC ĐƯỢC
-- Chạy trong Supabase Dashboard → SQL Editor (quyền postgres).
--
-- GIỮ LẠI: phòng ban, vai trò, ma trận quyền, cấu hình (app_settings), 8 tài khoản demo.
-- XÓA:     khách hàng, cơ hội, báo giá, hợp đồng, công trình, thang máy, bảo trì, sự cố,
--          công nợ, phiếu thu/chi, nhà cung cấp, kho, thông báo, chỉ tiêu, nhật ký thao tác,
--          tài khoản kiểm thử smoke.taikhoan@ducquang.local.
-- Mã chứng từ (KH, HĐ, CN, PN…) đánh số lại từ 00001.
-- =====================================================================
begin;

truncate table
  public.stock_movements, public.stock_voucher_lines, public.stock_vouchers, public.items,
  public.payments, public.payables, public.suppliers,
  public.receipts, public.receivables,
  public.work_order_materials, public.work_order_photos, public.work_orders, public.incidents,
  public.elevators, public.projects,
  public.contract_payment_terms, public.contracts,
  public.quotation_items, public.quotations, public.opportunities,
  public.care_activities, public.customer_assignments, public.customers,
  public.sales_targets, public.notifications, public.audit_logs
  restart identity;

-- Đánh số chứng từ lại từ đầu
alter sequence public.customer_code_seq      restart with 1;
alter sequence public.opportunity_code_seq   restart with 1;
alter sequence public.quotation_code_seq     restart with 1;
alter sequence public.contract_code_seq      restart with 1;
alter sequence public.project_code_seq       restart with 1;
alter sequence public.elevator_code_seq      restart with 1;
alter sequence public.work_order_code_seq    restart with 1;
alter sequence public.incident_code_seq      restart with 1;
alter sequence public.receivable_code_seq    restart with 1;
alter sequence public.receipt_code_seq       restart with 1;
alter sequence public.supplier_code_seq      restart with 1;
alter sequence public.payable_code_seq       restart with 1;
alter sequence public.payment_code_seq       restart with 1;
alter sequence public.item_code_seq          restart with 1;
alter sequence public.stock_voucher_code_seq restart with 1;

-- Tài khoản do bài test kho tạo ra (profile, vai trò tự xóa theo)
delete from auth.users where email in ('smoke.taikhoan@ducquang.local', 'x@ducquang.local');

-- Kiểm tra: mọi số đếm phải = 0, tài khoản còn 8
select
  (select count(*) from public.customers)    as customers,
  (select count(*) from public.contracts)    as contracts,
  (select count(*) from public.elevators)    as elevators,
  (select count(*) from public.work_orders)  as work_orders,
  (select count(*) from public.receivables)  as receivables,
  (select count(*) from public.items)        as items,
  (select count(*) from public.profiles)     as accounts;

commit;
