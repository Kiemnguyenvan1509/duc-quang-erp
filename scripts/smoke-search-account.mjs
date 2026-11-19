// Kiểm thử: ô chọn có tìm kiếm (/api/goi-y), tìm kiếm toàn hệ thống, quên / đặt lại mật khẩu.
// Chạy: node --env-file=.env.local scripts/smoke-search-account.mjs   (cần `npm run dev`)
// Không gửi email thật (tránh thư bị trả lại làm Supabase hạn chế gửi mail của project).
import { APP, as, check, finish, page } from "./lib.mjs";

const [sale, tpkd, kt, kho, tpkt] = await Promise.all(["sale1", "tpkd", "kythuat1", "kho", "tpkt"].map(as));
const probe = await page("/login");
if (!probe) {
  console.log(`  (bỏ qua: dev server chưa chạy ở ${APP})`);
  finish();
}
const json = async (path, sb) => {
  const r = await page(path, sb);
  return r?.status === 200 ? JSON.parse(r.text) : { status: r?.status };
};

console.log("\nÔ CHỌN CÓ TÌM KIẾM (gợi ý theo quyền)");
const all = await json("/api/goi-y/customers?q=", tpkd);
const mine = await json("/api/goi-y/customers?q=", sale);
check(Array.isArray(all) && all.length > 0, "TP Kinh doanh: gợi ý khách hàng toàn công ty", JSON.stringify(all).slice(0, 80));
const { data: saleCus } = await sale.from("customers").select("id").is("deleted_at", null);
const allowed = new Set((saleCus ?? []).map((c) => c.id));
check(Array.isArray(mine) && mine.every((o) => allowed.has(o.value)), "Sale chỉ được gợi ý khách hàng của mình");
if (all[0]) {
  const one = await json(`/api/goi-y/customers?id=${all[0].value}`, tpkd);
  check(one.length === 1 && one[0].label === all[0].label, "Lấy đúng nhãn của giá trị đang chọn (?id=)");
  const word = all[0].label.split(" ")[0];
  const found = await json(`/api/goi-y/customers?q=${encodeURIComponent(word)}`, tpkd);
  check(found.some((o) => o.value === all[0].value), `Tìm theo tên "${word}" ra đúng khách`);
}
const els = await json("/api/goi-y/elevators?q=TM", tpkt);
check(Array.isArray(els) && els.length > 0 && els.every((e) => e.label.startsWith("TM")), "Gợi ý thang máy theo mã");
const items = await json("/api/goi-y/items?q=", kho);
check(Array.isArray(items) && items.every((i) => /Tồn /.test(i.sub ?? "")), "Gợi ý vật tư kèm số tồn");
const saleItems = await json("/api/goi-y/items?q=", sale);
check(Array.isArray(saleItems) && saleItems.length === 0, "Sale không thấy danh mục kho");
const ktItems = await json("/api/goi-y/items?q=", kt);
check(Array.isArray(ktItems), "Kỹ thuật viên tìm được vật tư để ghi vào phiếu việc");
check((await page("/api/goi-y/khong-co?q=a", tpkd)).status === 404, "Loại gợi ý không tồn tại → 404");
check([307, 401].includes((await page("/api/goi-y/customers?q=a")).status), "Chưa đăng nhập không lấy được gợi ý");
const inj = await json(`/api/goi-y/customers?q=${encodeURIComponent("a,name.ilike.%")}`, sale);
check(Array.isArray(inj) && inj.every((o) => allowed.has(o.value)), "Ký tự đặc biệt trong từ khóa không phá được bộ lọc");

console.log("\nTÌM KIẾM TOÀN HỆ THỐNG");
const s1 = await page("/tim-kiem?q=TM", tpkt);
check(s1.status === 200 && s1.text.includes("Thang máy ("), "TP Kỹ thuật tìm 'TM' → có nhóm Thang máy");
const s2 = await page("/tim-kiem?q=TM", kho);
check(s2.status === 200 && !s2.text.includes("Thang máy ("), "Quản lý kho không thấy kết quả thang máy");

console.log("\nQUÊN / ĐẶT LẠI MẬT KHẨU");
const f = await page("/quen-mat-khau");
check(f.status === 200 && f.text.includes("Gửi liên kết đặt lại"), "Trang Quên mật khẩu mở được khi chưa đăng nhập");
const l = await page("/login");
check(l.text.includes("/quen-mat-khau"), "Trang đăng nhập có liên kết Quên mật khẩu");
const bad = await page("/auth/confirm?code=khong-hop-le&next=/dat-lai-mat-khau");
check(bad.status === 307 && bad.headers.get("location")?.includes("/login?error=link"), "Liên kết sai / hết hạn → về đăng nhập kèm thông báo", bad.headers.get("location"));
const ext = await page("/auth/confirm?token_hash=x&type=recovery&next=//evil.example.com");
check(!ext.headers.get("location")?.includes("evil.example.com"), "Không chuyển hướng ra trang ngoài (open redirect)");
const noSession = await page("/dat-lai-mat-khau");
check(noSession.status === 307, "Trang đặt mật khẩu mới cần phiên khôi phục");
const msg = await page("/login?error=link");
check(msg.text.includes("không hợp lệ hoặc đã hết hạn"), "Trang đăng nhập hiện thông báo liên kết hết hạn");
const me = await page("/tai-khoan", sale);
check(me.status === 200 && me.text.includes("Đổi mật khẩu"), "Trang Tài khoản của tôi có form đổi mật khẩu");

finish();
