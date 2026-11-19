-- Người chưa đăng nhập (anon) chỉ được gọi 2 hàm của trang quét QR.
-- Các hàm khác vốn tự kiểm tra quyền, đây là lớp chặn thêm (phòng thủ nhiều lớp).
revoke execute on all functions in schema public from anon;
grant execute on function public.public_elevator_info(text) to anon;
grant execute on function public.public_report_incident(text, public.incident_severity, text, text, text) to anon;

-- Hàm tạo mới sau này cũng không tự cấp cho anon
alter default privileges for role postgres in schema public revoke execute on functions from anon;
