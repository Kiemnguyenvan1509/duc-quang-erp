-- Số phiếu kho do trigger stock_vouchers_guard đặt theo loại phiếu (PN/PX/PK).
alter table public.stock_vouchers alter column code set default '';
