# Đức Quang Elevator ERP

Next.js 15 + TypeScript + Tailwind CSS + Supabase. Kế hoạch: `../KE_HOACH_CODE.md`.

## Chạy local

Yêu cầu: Node.js 22, Docker Desktop đang chạy.

```bash
npm install
npx supabase start            # Postgres, Auth, Storage local (lần đầu tải image khá lâu)
npx supabase status           # lấy API URL và anon key
cp .env.example .env.local    # điền 2 giá trị trên
npm run db:types              # sinh src/types/database.ts từ schema
npm run dev                   # http://localhost:3000
```

Tài khoản demo (chỉ local, mật khẩu `Demo@123456`):

| Email | Vai trò |
|---|---|
| admin@ducquang.local | SUPER_ADMIN |
| giamdoc@ducquang.local | DIRECTOR |
| tpkd@ducquang.local | SALES_MANAGER |
| sale1@ducquang.local | SALES |
| tpkt@ducquang.local | TECHNICAL_MANAGER |
| kythuat1@ducquang.local | TECHNICIAN |
| ketoan@ducquang.local | ACCOUNTANT |
| kho@ducquang.local | WAREHOUSE_MANAGER |

## Lệnh database

```bash
npm run db:reset    # chạy lại toàn bộ migration + seed
npm run db:test     # chạy test phân quyền (pgTAP)
npm run db:types    # sinh lại TypeScript types
```

## Kiểm thử

```bash
npm test             # unit test (đọc form, số tiền, giờ Việt Nam, lỗi DB)
npm run test:flow    # chạy trọn quy trình bán hàng qua API thật bằng 7 role (tự xóa mềm dữ liệu test)
npm run test:service # bảo trì, sửa chữa, sự cố, công nợ, thu chi qua API thật (tự dọn dữ liệu test)
npm run test:stock   # kho, duyệt xuất kho, dashboard, quản trị tài khoản/quyền, xuất Excel (phần xuất cần npm run dev)
npm run test:qr      # tem QR, báo sự cố công khai, cấu hình VietQR, màn hình KTV (phần web cần npm run dev)
npm run test:search  # ô chọn có tìm kiếm, tìm kiếm toàn hệ thống, quên / đặt lại mật khẩu (cần npm run dev)
npm run test:pages   # mở mọi trang bằng từng role, kiểm tra render và chặn quyền (cần npm run dev; ONLY=kho,ketoan để chạy vài role)
npm run test:all     # typecheck + lint + tất cả các bài trên
npm run build:check  # build production vào thư mục riêng, không ảnh hưởng dev server
npm run db:demo      # nạp dữ liệu mẫu để xem giao diện (khách có ghi chú nguồn "Dữ liệu mẫu")
npm run db:demo2     # dữ liệu mẫu Đợt 2: kích hoạt HĐ bảo trì, lịch, sự cố, phiếu thu
npm run db:demo3     # dữ liệu mẫu Đợt 3: danh mục vật tư, tồn đầu kỳ, đề nghị xuất kho chờ duyệt
```

`test:stock` tạo một tài khoản kiểm thử `smoke.taikhoan@ducquang.local` (để ở trạng thái khóa sau khi chạy) và
để lại các phiếu kho `[TEST]` đã ghi sổ — phiếu đã ghi sổ không xóa được theo thiết kế.

## Kho vật tư

- Phiếu **nhập**: Quản lý kho ghi sổ trực tiếp. Phiếu **xuất** và **kiểm kê**: gửi duyệt, chỉ Giám đốc duyệt mới đổi tồn.
- Tồn kho (`items.on_hand`) không sửa tay được; mọi thay đổi đi qua `stock_voucher_action` và ghi thẻ kho `stock_movements`.
- Kỹ thuật viên chọn vật tư từ danh mục trên phiếu việc → nút **Đề nghị xuất kho** tạo phiếu xuất chờ Giám đốc duyệt.
- Không duyệt được phiếu xuất vượt tồn. Tồn dưới định mức → báo Quản lý kho.

## Báo cáo & xuất file

- Trung tâm báo cáo ở **Báo cáo & Hệ thống** (`/he-thong`), nút Excel/PDF có trên các trang danh sách.
- Xuất được khi role có quyền `EXPORT` của phân hệ; dữ liệu đi qua RLS nên đúng phạm vi của người xuất.
- Excel: `/api/xuat/<báo cáo>`; PDF: bản in `/in/bao-cao/<báo cáo>` → "In / Lưu PDF" của trình duyệt.
- Danh mục báo cáo: `src/features/reports/keys.ts` (tên, phân hệ) và `definitions.ts` (cột, truy vấn).

## Tem QR thang máy · VietQR · Kỹ thuật viên trên điện thoại

- Mỗi thang có mã QR riêng (`elevators.public_token`). In tem ở hồ sơ thang → **In tem** (`/in/qr?ids=…` hoặc `?customer=…`).
- Quét tem mở `/qr/<mã>` **không cần đăng nhập**: xem thang, lịch bảo trì, gọi hotline, báo sự cố.
  Chống spam: tối đa `qr_report_limit_per_hour` lần/giờ mỗi thang. Nhân viên đã đăng nhập có nút mở hồ sơ.
  Tem mất/hỏng: **Đổi mã** trên hồ sơ thang, tem cũ hết hiệu lực.
- VietQR: cấu hình tài khoản nhận tiền ở **Báo cáo & Hệ thống → Cấu hình** (Giám đốc, Quản trị hệ thống).
  Khoản phải thu và **Giấy báo thanh toán** (`/in/thanh-toan/<id>`) có mã QR đúng số tiền còn nợ, nội dung `TT <mã khoản thu>`.
  Mã tạo ngay trên server theo chuẩn NAPAS; không tự đối soát — Kế toán vẫn lập / xác nhận phiếu thu.
- Kỹ thuật viên: Tổng quan hiện **Việc của tôi** (quá hạn, hôm nay, 7 ngày tới) với nút Bắt đầu, Gọi khách, Chỉ đường.
  Trên điện thoại chọn "Thêm vào màn hình chính" để dùng như ứng dụng (PWA).
- Khi lên server thật, đặt `NEXT_PUBLIC_APP_URL=https://<tên miền>` để link trong tem QR đúng tên miền.

## Dùng chung

- **Tìm kiếm** (ô trên đầu trang, `/tim-kiem`): khách hàng (tên, số điện thoại, mã), thang (mã, seri, vị trí), hợp đồng, báo giá, phiếu việc, khoản thu, vật tư — đúng phạm vi quyền.
- **Tài khoản của tôi** (bấm tên ở cuối menu, `/tai-khoan`): xem vai trò, tự đổi mật khẩu.
- **Ô chọn có tìm kiếm** (`RemoteSelect`): khách hàng, thang máy, vật tư — gõ để tìm qua `/api/goi-y/<loại>`, không giới hạn 1000 dòng.
- **Quên mật khẩu** (`/quen-mat-khau`): gửi email → liên kết mở `/auth/confirm` → `/dat-lai-mat-khau`. Cần cấu hình trên Supabase:
  1. **Authentication → URL Configuration**: *Site URL* = địa chỉ app; *Redirect URLs* thêm `http://localhost:3000/**` và `https://<tên miền>/**`.
  2. **Project Settings → Authentication → SMTP**: dùng SMTP riêng (Gmail Workspace, Zoho, SendGrid…). Mail mặc định của Supabase chỉ gửi cho thành viên project và vài thư/giờ.
  3. (Khuyên dùng) **Authentication → Email Templates → Reset Password**: thay liên kết bằng
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/dat-lai-mat-khau`
     để mở được trên điện thoại / máy khác với máy đã yêu cầu. Mẫu mặc định chỉ dùng được trên cùng trình duyệt.
- Script test / dữ liệu mẫu dùng chung `scripts/lib.mjs` (đăng nhập demo, `check`, cookie phiên, mở trang).
- Đọc nhiều hơn 1000 dòng: dùng `fetchAll` (`src/lib/fetch-all.ts`) — Supabase cắt mỗi truy vấn ở 1000 dòng.

## Quản trị

- **Tài khoản** (Giám đốc và Quản trị hệ thống): tạo tài khoản dùng ngay, gán nhiều vai trò, khóa (đăng xuất mọi phiên), đặt lại mật khẩu.
- **Phân quyền**: sửa ma trận Vai trò × Thao tác × Phạm vi ngay trên giao diện; quyền quản trị của `SUPER_ADMIN` và `DIRECTOR` bị khóa để tránh tự khóa hệ thống.
- **Nhật ký thao tác**: lọc theo kỳ, dữ liệu, người thực hiện; hiển thị trường thay đổi cũ → mới.

## Tự động hóa (chạy trong database)

| Khi nào | Hệ thống làm gì |
|---|---|
| Hợp đồng bảo trì chuyển "Đang hiệu lực" / gắn thang vào HĐ | Sinh lịch bảo trì theo chu kỳ, giao cho KTV phụ trách thang |
| Hợp đồng hiệu lực + hằng ngày 07:00 | Tạo khoản phải thu cho đợt thanh toán còn ≤ 7 ngày đến hạn |
| Phiếu sửa chữa có báo giá đã duyệt **và** được nghiệm thu | Tạo khoản phải thu theo báo giá (không tự tạo chỉ vì có phiếu) |
| Phiếu thu/chi được Kế toán xác nhận hoặc hủy | Tính lại số đã thu/trả và trạng thái công nợ |
| Sự cố khẩn / kẹt người | Thang chuyển "Đang lỗi", báo ngay Trưởng bộ phận kỹ thuật |
| Phiếu xuất / kiểm kê gửi duyệt | Báo Giám đốc; duyệt / từ chối báo lại người lập và người nhận |
| Ghi sổ làm tồn dưới định mức | Báo Quản lý kho (mỗi vật tư tối đa 1 lần/ngày) |
| Hằng ngày 07:00 (pg_cron) | Nhắc lịch bảo trì, cảnh báo phiếu quá hạn, nợ sắp/quá hạn, khách chưa liên hệ, hẹn gọi lại, HĐ sắp hết hạn |

Các mốc thời gian chỉnh trong bảng `app_settings`.

## Dùng Supabase cloud

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push          # đẩy migration (KHÔNG chạy seed.sql lên production)
```
Sau đó đổi `.env.local` sang URL và anon key của project cloud.

Tạo admin đầu tiên trên cloud: vào **Authentication → Users → Add user** (tick *Auto confirm*), rồi chạy trong **SQL Editor**:

```sql
insert into public.user_roles (user_id, role_code)
select id, 'SUPER_ADMIN' from auth.users where email = 'email-admin@congty.vn';
```

Project cloud dùng để thử nghiệm (không phải production) có thể dán `supabase/seed.sql` vào SQL Editor để có 8 tài khoản demo.

## Phân quyền

- Role → Permission → Data Scope, cấu hình trong bảng `role_permissions`.
- RLS trong database là lớp bảo vệ chính; giao diện chỉ ẩn/hiện menu và nút.
- Hàm SQL: `has_permission(module, action)`, `permission_scope(...)`, `can_access(module, action, owner, assignee, department)`.
- Bảng nghiệp vụ mới: bật RLS, dùng `can_access` trong policy, gọi `select public.enable_audit('public.<bảng>')`.

## Triển khai trên VPS

- Web: `https://qlda.thangmayducquangvt.com` (PM2 `ducquang-erp`, cổng 3200 nội bộ, thư mục `/www/wwwroot/ducquang-erp`).
- Supabase tự cài trên VPS, API công khai: `https://api.thangmayducquangvt.com` (chỉ mở `/auth|rest|storage|realtime|graphql/v1`).
- Push lên nhánh `main` → aaPanel WebHook chạy `/www/wwwroot/ducquang-erp-deploy.sh`: kéo code, cài thư viện khi
  `package-lock.json` đổi, **chạy migration mới** trong `supabase/migrations`, build, `pm2 reload`.
  Lỗi ở bước nào thì web vẫn chạy bản cũ. Nhật ký: `/www/wwwroot/ducquang-erp-deploy.log`.
- Đổi `.env` trên VPS (biến `NEXT_PUBLIC_*`) thì phải build lại mới có hiệu lực.
