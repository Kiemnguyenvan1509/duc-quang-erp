// Kiểm thử Đợt 4 qua API thật: tem QR thang + báo sự cố công khai, cấu hình VietQR, trang KTV, PWA.
// Chạy: node --env-file=.env.local scripts/smoke-qr-vietqr.mjs   (phần HTTP cần `npm run dev`)
// Dữ liệu tạo ra có tiền tố [TEST] và được xóa mềm cuối bài. Cấu hình ngân hàng được trả lại giá trị cũ.
import { anonClient, APP, as, check, finish, must, page, vnDate } from "./lib.mjs";

const anon = anonClient();
const [gd, sale, tpkt, kt, ketoan, admin] = await Promise.all(["giamdoc", "sale1", "tpkt", "kythuat1", "ketoan", "admin"].map(as));
const created = { customers: [], elevators: [], incidents: [], work_orders: [] };

const cus = must(await sale.from("customers").insert({ name: `[TEST] Tòa QR ${Date.now() % 1e6}`, phone: "07" + String(Date.now()).slice(-8), address: "1 Lê Duẩn, Hà Nội" }).select("id, name").single(), "khách");
created.customers.push(cus.id);
const el = must(await tpkt.from("elevators").insert({ customer_id: cus.id, origin: "takeover", location: "Sảnh A", brand: "Mitsubishi", technician_id: kt.uid }).select("id, code, public_token").single(), "thang");
created.elevators.push(el.id);

console.log("\nTEM QR THANG MÁY");
check(typeof el.public_token === "string" && el.public_token.length >= 16, "Thang mới tự có mã QR riêng, khó đoán", el.public_token);
const { data: none } = await anon.rpc("public_elevator_info", { p_token: "khong-ton-tai-123" });
check(none === null, "Mã QR sai → không trả thông tin");
const info = must(await anon.rpc("public_elevator_info", { p_token: el.public_token }), "info");
check(info?.code === el.code && info.building === cus.name && info.location === "Sảnh A", "Chưa đăng nhập: quét QR thấy mã thang, tòa nhà, vị trí", JSON.stringify(info));
check(!("id" in info) && !("phone" in info) && !JSON.stringify(info).includes(cus.id), "Không lộ id, số điện thoại khách, dữ liệu nội bộ");
const { data: anonEls } = await anon.from("elevators").select("id").limit(1);
check(!anonEls?.length, "Chưa đăng nhập không đọc được bảng thang máy");

console.log("\nBÁO SỰ CỐ CÔNG KHAI QUA QR");
const { error: eShort } = await anon.rpc("public_report_incident", { p_token: el.public_token, p_severity: "urgent", p_description: "hư" });
check(!!eShort, "Mô tả quá ngắn bị từ chối");
const { error: ePhone } = await anon.rpc("public_report_incident", { p_token: el.public_token, p_severity: "urgent", p_description: "Thang kêu to", p_reporter_phone: "abc12" });
check(!!ePhone, "Số điện thoại sai bị từ chối");
const { error: eBad } = await anon.rpc("public_report_incident", { p_token: "sai-ma-qr-0000", p_severity: "urgent", p_description: "Thang dừng giữa tầng" });
check(!!eBad, "Mã QR sai không báo được sự cố");
const code = must(await anon.rpc("public_report_incident", {
  p_token: el.public_token, p_severity: "urgent", p_description: "[TEST] Thang dừng giữa tầng 3 và 4, cửa không mở",
  p_reporter_name: "Bảo vệ tòa A", p_reporter_phone: "0912 345 678",
}), "báo sự cố");
check(/^SC\d{2}-\d{4}$/.test(code), "Khách báo sự cố qua QR không cần đăng nhập → nhận mã sự cố", code);
const { data: inc } = await tpkt.from("incidents").select("id, source, severity, created_by, reporter_phone").eq("code", code).single();
created.incidents.push(inc.id);
check(inc.source === "qr" && inc.created_by === null && inc.reporter_phone === "0912345678", "Sự cố ghi nguồn QR, chuẩn hóa số điện thoại", JSON.stringify(inc));
const { data: elNow } = await tpkt.from("elevators").select("status").eq("id", el.id).single();
check(elNow.status === "faulty", "Sự cố khẩn qua QR → thang chuyển Đang lỗi");
const { data: nTpkt } = await tpkt.from("notifications").select("id").eq("kind", "incident").like("link", `%${inc.id}`);
check(nTpkt?.length === 1, "Trưởng kỹ thuật nhận thông báo ngay");
const { data: nKt } = await kt.from("notifications").select("id").eq("dedupe_key", `qr-incident-${code}`);
check(nKt?.length === 1, "Kỹ thuật viên phụ trách thang nhận thông báo");
const info2 = must(await anon.rpc("public_elevator_info", { p_token: el.public_token }), "info 2");
check(info2.open_incident === true, "Trang QR hiện 'đang có sự cố được xử lý'");
for (let i = 0; i < 2; i++) {
  const c2 = must(await anon.rpc("public_report_incident", { p_token: el.public_token, p_severity: "normal", p_description: `[TEST] Báo thêm lần ${i + 2}` }), "báo thêm");
  const { data } = await tpkt.from("incidents").select("id").eq("code", c2).single();
  created.incidents.push(data.id);
}
const { error: eSpam } = await anon.rpc("public_report_incident", { p_token: el.public_token, p_severity: "normal", p_description: "[TEST] Spam lần 4" });
check(!!eSpam && /vừa được báo/.test(eSpam.message), "Chống spam: quá 3 lần/giờ cho một thang bị chặn", eSpam?.message);

console.log("\nĐỔI MÃ QR");
const { error: eSaleRegen } = await sale.rpc("regenerate_elevator_qr", { p_id: el.id });
check(!!eSaleRegen, "Sale không đổi được mã QR");
const newToken = must(await tpkt.rpc("regenerate_elevator_qr", { p_id: el.id }), "đổi mã");
check(newToken && newToken !== el.public_token, "Trưởng kỹ thuật đổi mã QR (tem bị mất/hỏng)");
const { data: oldInfo } = await anon.rpc("public_elevator_info", { p_token: el.public_token });
check(oldInfo === null, "Tem cũ hết hiệu lực sau khi đổi mã");

console.log("\nCẤU HÌNH VIETQR");
const { data: before } = await admin.from("app_settings").select("key, value").in("key", ["bank_bin", "bank_account_no", "company_hotline"]);
const old = Object.fromEntries((before ?? []).map((r) => [r.key, r.value]));
const { data: u1, error: eG } = await gd.from("app_settings").update({ value: "970436" }).eq("key", "bank_bin").select("key");
check(!eG && u1?.length === 1, "Giám đốc cập nhật được tài khoản nhận tiền", eG?.message);
const { data: uK } = await ketoan.from("app_settings").update({ value: "970436" }).eq("key", "bank_bin").select("key");
check(!uK?.length, "Kế toán không sửa được tài khoản nhận tiền");
const { data: u2 } = await ketoan.from("app_settings").update({ value: "0900" }).eq("key", "company_hotline").select("key");
check(!u2?.length, "Kế toán không sửa được thông số khác (hotline)");
const { data: u3 } = await sale.from("app_settings").update({ value: "970418" }).eq("key", "bank_bin").select("key");
check(!u3?.length, "Sale không sửa được tài khoản nhận tiền");
must(await gd.from("app_settings").update({ value: "0123456789" }).eq("key", "bank_account_no"), "số TK thử");

// ================= HTTP =================
console.log("\nTRANG WEB");
const get = page;
const p1 = await get(`/qr/${newToken}`);
if (!p1) console.log("  (bỏ qua: dev server chưa chạy ở " + APP + ")");
else {
  check(p1.status === 200 && p1.text.includes(el.code) && p1.text.includes("Gửi báo sự cố"), "Trang QR mở được khi chưa đăng nhập", `${p1.status}`);
  check(!p1.text.includes("Mở hồ sơ thang"), "Người ngoài không thấy nút mở hồ sơ nội bộ");
  const p2 = await get(`/qr/${newToken}`, tpkt);
  check(p2.status === 200 && p2.text.includes(`/thang-may/${el.id}`), "Nhân viên đã đăng nhập quét QR → có nút mở hồ sơ thang");
  const p3 = await get("/qr/ma-khong-ton-tai-1");
  check(p3.status === 200 && p3.text.includes("không còn hiệu lực"), "Tem cũ / mã sai → báo không còn hiệu lực");
  const p4 = await get("/tong-quan");
  check(p4.status === 307, "Trang nội bộ vẫn yêu cầu đăng nhập");
  const m = await get("/manifest.webmanifest");
  check(m.status === 200 && JSON.parse(m.text).start_url === "/tong-quan", "Manifest PWA công khai (thêm ra màn hình chính)");
  const lbl = await get(`/in/qr?ids=${el.id}`, tpkt);
  check(lbl.status === 200 && lbl.text.includes("<svg") && lbl.text.includes(el.code), "In tem QR (mã SVG sắc nét)");
  const { data: recv } = await ketoan.from("receivables").select("id, code").in("status", ["unpaid", "partial"]).is("deleted_at", null).limit(1);
  if (recv?.[0]) {
    const tt = await get(`/in/thanh-toan/${recv[0].id}`, ketoan);
    check(tt.status === 200 && tt.text.includes("<svg") && tt.text.includes(recv[0].code.replace(/-/g, "")), "Giấy báo thanh toán có mã VietQR + nội dung theo mã khoản thu");
    const det = await get(`/cong-no/phai-thu/${recv[0].id}`, ketoan);
    check(det.status === 200 && det.text.includes("Mã QR chuyển khoản"), "Khoản phải thu hiển thị mã QR chuyển khoản");
  }
  check((await get("/he-thong/cau-hinh", gd)).status === 200, "Giám đốc mở được trang Cấu hình");
  check((await get("/he-thong/cau-hinh", ketoan)).status === 404, "Kế toán không mở được trang Cấu hình");
  check((await get("/he-thong/cau-hinh", sale)).status === 404, "Sale không mở được trang Cấu hình");
  const wo = must(await tpkt.from("work_orders").insert({ type: "repair_in_contract", elevator_id: el.id, title: "[TEST] Kiểm tra cửa", planned_date: vnDate(0), technician_id: kt.uid }).select("id").single(), "phiếu KTV");
  created.work_orders.push(wo.id);
  const home = await get("/tong-quan", kt);
  check(home.status === 200 && home.text.includes("Việc của tôi") && home.text.includes("[TEST] Kiểm tra cửa"), "KTV mở Tổng quan → thấy 'Việc của tôi' hôm nay");
  const homeGd = await get("/tong-quan", gd);
  check(homeGd.status === 200 && !homeGd.text.includes("Việc của tôi"), "Giám đốc không bị hiện khối việc KTV");
}

// ================= DỌN DỮ LIỆU =================
for (const [k, v] of Object.entries(old)) await admin.from("app_settings").update({ value: v }).eq("key", k);
const { data: restored } = await admin.from("app_settings").select("key, value").in("key", Object.keys(old));
check((restored ?? []).every((r) => JSON.stringify(r.value) === JSON.stringify(old[r.key])), "Trả lại cấu hình ngân hàng như cũ");
for (const id of created.work_orders) await tpkt.from("work_orders").update({ status: "cancelled" }).eq("id", id);
for (const [table, ids] of [["work_orders", created.work_orders], ["incidents", created.incidents], ["elevators", created.elevators], ["customers", created.customers]]) {
  for (const id of ids) {
    const { error } = await gd.rpc("soft_delete", { p_table: table, p_id: id });
    if (error) console.log(`  (dọn ${table}: ${error.message})`);
  }
}

finish();
