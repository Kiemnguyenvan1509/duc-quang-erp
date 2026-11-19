// Kiểm thử Đợt 3 qua API thật: kho (nhập / xuất / kiểm kê, duyệt của Giám đốc, liên kết phiếu việc),
// dashboard theo quyền, quản trị tài khoản & phân quyền, xuất Excel theo quyền.
// Chạy: node --env-file=.env.local scripts/smoke-warehouse-admin.mjs   (phần xuất file cần `npm run dev`)
// Dữ liệu tạo ra có tiền tố [TEST] và được xóa mềm cuối bài. Phiếu kho đã ghi sổ không xóa được
// (đúng thiết kế) nên còn lại trong sổ, gắn với vật tư [TEST] đã xóa mềm.
import { anonClient, APP, as, check, finish, must, page, signIn, vnDate } from "./lib.mjs";


const onHand = async (sb, id) => Number((await sb.from("items").select("on_hand").eq("id", id).single()).data?.on_hand);

const [admin, gd, sale, tpkt, kt, kho] = await Promise.all(["admin", "giamdoc", "sale1", "tpkt", "kythuat1", "kho"].map(as));
const created = { items: [], stock_vouchers: [], customers: [], elevators: [], work_orders: [] };
const stamp = Date.now().toString().slice(-6);

// ================= KHO =================
console.log("\nDANH MỤC & NHẬP KHO");
const item = must(await kho.from("items").insert({ name: `[TEST] Cáp tải 8mm ${stamp}`, unit: "m", min_stock: 5, unit_cost: 120000, on_hand: 999 }).select("id, on_hand").single(), "vật tư");
created.items.push(item.id);
check(Number(item.on_hand) === 0, "Tạo vật tư: tồn khởi tạo luôn = 0 (không nhập tay được)");
const { error: eTechItem } = await kt.from("items").insert({ name: "[TEST] KTV tạo", unit: "cái" });
check(!!eTechItem, "Kỹ thuật viên không thêm được danh mục vật tư");
const { error: eHand } = await kho.from("items").update({ on_hand: 50 }).eq("id", item.id);
check(!!eHand && /Tồn kho chỉ thay đổi/.test(eHand.message), "Không sửa tay được số tồn", eHand?.message);

const pn = must(await kho.from("stock_vouchers").insert({ kind: "receipt", reason: "[TEST] Nhập theo HĐ 001" }).select("id, code").single(), "phiếu nhập");
created.stock_vouchers.push(pn.id);
check(/^PN\d{2}-\d{5}$/.test(pn.code), "Số phiếu nhập tự đặt dạng PNyy-xxxxx", pn.code);
must(await kho.from("stock_voucher_lines").insert({ voucher_id: pn.id, item_id: item.id, quantity: 10, unit_cost: 125000 }), "dòng nhập");
const { error: eKtReceipt } = await kt.from("stock_vouchers").insert({ kind: "receipt", reason: "[TEST] KTV nhập" });
check(!!eKtReceipt, "Kỹ thuật viên không lập được phiếu nhập");
const { error: eSubmitReceipt } = await kho.rpc("stock_voucher_action", { p_id: pn.id, p_action: "submit" });
check(!!eSubmitReceipt, "Phiếu nhập không cần gửi duyệt (dùng Ghi sổ)");
must(await kho.rpc("stock_voucher_action", { p_id: pn.id, p_action: "post" }), "ghi sổ nhập");
check(await onHand(kho, item.id) === 10, "Ghi sổ phiếu nhập → tồn tăng 10");
const { data: it1 } = await kho.from("items").select("unit_cost").eq("id", item.id).single();
check(Number(it1.unit_cost) === 125000, "Đơn giá vật tư cập nhật theo giá nhập gần nhất");
const { error: eEditPosted } = await kho.from("stock_voucher_lines").insert({ voucher_id: pn.id, item_id: item.id, quantity: 1 });
check(!!eEditPosted, "Phiếu đã ghi sổ không thêm dòng được");
const { error: eDelPosted } = await gd.rpc("soft_delete", { p_table: "stock_vouchers", p_id: pn.id });
check(!!eDelPosted, "Phiếu đã ghi sổ không xóa được");
const { data: mv } = await kho.from("stock_movements").select("delta, balance_after").eq("voucher_id", pn.id);
check(mv?.length === 1 && Number(mv[0].delta) === 10 && Number(mv[0].balance_after) === 10, "Thẻ kho ghi phát sinh +10, tồn sau 10");

console.log("\nXUẤT KHO (Giám đốc duyệt)");
const px = must(await kho.from("stock_vouchers").insert({ kind: "issue", reason: "[TEST] Xuất thay cáp", requested_by: kt.uid }).select("id").single(), "phiếu xuất");
created.stock_vouchers.push(px.id);
must(await kho.from("stock_voucher_lines").insert({ voucher_id: px.id, item_id: item.id, quantity: 3 }), "dòng xuất");
const { error: eDirect } = await kho.from("stock_vouchers").update({ status: "approved" }).eq("id", px.id);
check(!!eDirect, "Không tự đổi trạng thái phiếu bằng cập nhật trực tiếp");
must(await kho.rpc("stock_voucher_action", { p_id: px.id, p_action: "submit" }), "gửi duyệt");
const { error: eKhoApprove } = await kho.rpc("stock_voucher_action", { p_id: px.id, p_action: "approve" });
check(!!eKhoApprove, "Quản lý kho không tự duyệt xuất kho được");
const { error: eTpktApprove } = await tpkt.rpc("stock_voucher_action", { p_id: px.id, p_action: "approve" });
check(!!eTpktApprove, "Trưởng kỹ thuật không duyệt xuất kho được");
const { error: eLinePending } = await kho.from("stock_voucher_lines").update({ quantity: 1 }).eq("voucher_id", px.id);
check(!!eLinePending || (await kho.from("stock_voucher_lines").select("quantity").eq("voucher_id", px.id).single()).data.quantity == 3, "Phiếu đang chờ duyệt không sửa số lượng được");
check(await onHand(kho, item.id) === 10, "Chưa duyệt → tồn chưa đổi");
const { data: notiGd } = await gd.from("notifications").select("id").eq("kind", "approval_request").like("link", `%${px.id}`);
check(notiGd?.length === 1, "Giám đốc nhận thông báo chờ duyệt phiếu xuất");
must(await gd.rpc("stock_voucher_action", { p_id: px.id, p_action: "approve", p_note: "Đồng ý" }), "GĐ duyệt");
check(await onHand(kho, item.id) === 7, "Giám đốc duyệt → tồn giảm còn 7");
const { data: notiKt } = await kt.from("notifications").select("id").eq("kind", "approval_result").like("link", `%${px.id}`);
check(notiKt?.length === 1, "Người nhận vật tư được báo kết quả duyệt");
const { data: ktSees } = await kt.from("stock_vouchers").select("id").eq("id", px.id);
check(ktSees?.length === 1, "Kỹ thuật viên thấy phiếu xuất mình nhận");
const { data: ktSeesPn } = await kt.from("stock_vouchers").select("id").eq("id", pn.id);
check(ktSeesPn?.length === 0, "Kỹ thuật viên không thấy phiếu nhập của kho");

const px2 = must(await kho.from("stock_vouchers").insert({ kind: "issue", reason: "[TEST] Xuất quá tồn" }).select("id").single(), "phiếu xuất 2");
created.stock_vouchers.push(px2.id);
must(await kho.from("stock_voucher_lines").insert({ voucher_id: px2.id, item_id: item.id, quantity: 100 }), "dòng xuất 2");
must(await kho.rpc("stock_voucher_action", { p_id: px2.id, p_action: "submit" }), "gửi duyệt 2");
const { error: eShort } = await gd.rpc("stock_voucher_action", { p_id: px2.id, p_action: "approve" });
check(!!eShort && /Không đủ tồn kho/.test(eShort.message), "Không duyệt được phiếu xuất vượt tồn", eShort?.message);
check(await onHand(kho, item.id) === 7, "Tồn giữ nguyên khi duyệt thất bại");
const { error: eRejectNoNote } = await gd.rpc("stock_voucher_action", { p_id: px2.id, p_action: "reject" });
check(!!eRejectNoNote, "Từ chối phải ghi lý do");
must(await gd.rpc("stock_voucher_action", { p_id: px2.id, p_action: "reject", p_note: "Vượt tồn" }), "từ chối");
must(await kho.from("stock_voucher_lines").update({ quantity: 2 }).eq("voucher_id", px2.id), "sửa sau từ chối");
must(await kho.rpc("stock_voucher_action", { p_id: px2.id, p_action: "cancel" }), "hủy");
const { data: px2s } = await kho.from("stock_vouchers").select("status").eq("id", px2.id).single();
check(px2s.status === "cancelled", "Phiếu bị từ chối sửa được rồi hủy");

console.log("\nKIỂM KÊ");
const pk = must(await kho.from("stock_vouchers").insert({ kind: "adjustment", reason: "[TEST] Kiểm kê" }).select("id").single(), "kiểm kê");
created.stock_vouchers.push(pk.id);
must(await kho.from("stock_voucher_lines").insert({ voucher_id: pk.id, item_id: item.id, quantity: 4 }), "số đếm");
must(await kho.rpc("stock_voucher_action", { p_id: pk.id, p_action: "submit" }), "gửi duyệt KK");
must(await gd.rpc("stock_voucher_action", { p_id: pk.id, p_action: "approve" }), "duyệt KK");
check(await onHand(kho, item.id) === 4, "Duyệt kiểm kê → tồn = số đếm thực tế (4)");
const { data: pkLine } = await kho.from("stock_voucher_lines").select("system_qty").eq("voucher_id", pk.id).single();
check(Number(pkLine.system_qty) === 7, "Lưu tồn sổ sách lúc kiểm kê (7) để đối chiếu chênh lệch -3");
const { data: low } = await kho.from("notifications").select("id").eq("kind", "low_stock").like("link", `%${item.id}`);
check(low?.length === 1, "Tồn dưới định mức → báo Quản lý kho");

console.log("\nVẬT TƯ PHIẾU VIỆC → ĐỀ NGHỊ XUẤT KHO");
const cus = must(await sale.from("customers").insert({ name: `[TEST] Kho ${stamp}`, phone: "09" + String(Date.now()).slice(-8) }).select("id").single(), "khách");
created.customers.push(cus.id);
const el = must(await tpkt.from("elevators").insert({ customer_id: cus.id, origin: "repair_only", technician_id: kt.uid }).select("id").single(), "thang");
created.elevators.push(el.id);
const wo = must(await tpkt.from("work_orders").insert({ type: "part_replacement", elevator_id: el.id, title: "[TEST] Thay cáp", planned_date: vnDate(0), technician_id: kt.uid }).select("id").single(), "phiếu việc");
created.work_orders.push(wo.id);
must(await kt.from("work_orders").update({ status: "in_progress" }).eq("id", wo.id), "bắt đầu");
const mat = must(await kt.from("work_order_materials").insert({ work_order_id: wo.id, item_id: item.id, material_name: "", quantity: 2 }).select("material_name, unit").single(), "vật tư từ kho");
check(mat.material_name.startsWith("[TEST] Cáp tải") && mat.unit === "m", "Chọn từ kho → tên, đơn vị lấy theo danh mục");
must(await kt.from("work_order_materials").insert({ work_order_id: wo.id, material_name: "Băng keo điện", quantity: 1 }), "vật tư ngoài");
const vid = must(await kt.rpc("request_issue_from_work_order", { p_wo: wo.id }), "đề nghị xuất");
const { data: req } = await kt.from("stock_vouchers").select("kind, status, work_order_id, requested_by, lines:stock_voucher_lines(quantity, wo_material_id)").eq("id", vid).single();
created.stock_vouchers.push(vid);
check(req?.kind === "issue" && req.status === "pending_approval" && req.work_order_id === wo.id && req.requested_by === kt.uid,
  "KTV đề nghị xuất → phiếu xuất chờ Giám đốc duyệt, gắn phiếu việc", JSON.stringify(req));
check(req?.lines?.length === 1 && Number(req.lines[0].quantity) === 2, "Chỉ vật tư chọn từ kho vào phiếu xuất (bỏ vật tư ngoài danh mục)");
const { error: eAgain } = await kt.rpc("request_issue_from_work_order", { p_wo: wo.id });
check(!!eAgain, "Không đề nghị trùng vật tư đã đề nghị");
const { error: eSaleReq } = await sale.rpc("request_issue_from_work_order", { p_wo: wo.id });
check(!!eSaleReq, "Sale không đề nghị xuất kho được");
must(await gd.rpc("stock_voucher_action", { p_id: vid, p_action: "approve" }), "duyệt đề nghị");
check(await onHand(kho, item.id) === 2, "Duyệt đề nghị từ phiếu việc → tồn giảm 2");

// ================= DASHBOARD =================
console.log("\nDASHBOARD THEO QUYỀN");
const range = { p_from: vnDate(-30), p_to: vnDate(0) };
const dGd = must(await gd.rpc("dashboard_stats", range), "dash GĐ");
check(["sales", "customers", "operations", "finance", "warehouse"].every((k) => k in dGd), "Giám đốc thấy đủ 5 nhóm", Object.keys(dGd).join(","));
const dSale = must(await sale.rpc("dashboard_stats", range), "dash sale");
check("sales" in dSale && !("operations" in dSale) && !("warehouse" in dSale), "Sale chỉ thấy nhóm kinh doanh/khách/công nợ của mình", Object.keys(dSale).join(","));
check(dSale.sales.contracts_value <= dGd.sales.contracts_value, "Số liệu Sale ≤ toàn công ty (RLS giới hạn phạm vi)");
const dKho = must(await kho.rpc("dashboard_stats", range), "dash kho");
check("warehouse" in dKho && !("sales" in dKho) && !("finance" in dKho), "Quản lý kho chỉ thấy nhóm kho", Object.keys(dKho).join(","));
const { error: eAnon } = await anonClient().rpc("dashboard_stats", range);
check(!!eAnon, "Chưa đăng nhập không gọi được dashboard");

// ================= QUẢN TRỊ =================
console.log("\nQUẢN TRỊ TÀI KHOẢN & PHÂN QUYỀN");
const email = "smoke.taikhoan@ducquang.local";
const pw1 = `Tk@${stamp}aa`;
const { error: eNotAdmin } = await sale.rpc("admin_create_user", { p_email: "x@ducquang.local", p_password: "12345678", p_full_name: "X" });
check(!!eNotAdmin, "Sale (không phải Giám đốc / Quản trị) không tạo được tài khoản");
const { error: eGdPerm } = await gd.rpc("admin_create_user", { p_email: "x@ducquang.local", p_password: "123", p_full_name: "X" });
check(!!eGdPerm && /8 ký tự/.test(eGdPerm.message), "Giám đốc có quyền quản trị tài khoản (từ chối khi mật khẩu < 8 ký tự)");
let { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
let uid = existing?.id;
if (!uid) {
  uid = must(await admin.rpc("admin_create_user", { p_email: email, p_password: pw1, p_full_name: "[TEST] Tài khoản kiểm thử", p_roles: ["SALES"] }), "tạo user");
  check(!!uid, "Quản trị tạo được tài khoản mới");
  const { error: eDup } = await admin.rpc("admin_create_user", { p_email: email, p_password: pw1, p_full_name: "Trùng" });
  check(!!eDup && /đã được sử dụng/.test(eDup.message), "Không tạo trùng email");
} else {
  must(await admin.rpc("admin_set_status", { p_user: uid, p_status: "active" }), "mở khóa user cũ");
  must(await admin.rpc("admin_set_password", { p_user: uid, p_password: pw1 }), "đặt lại mật khẩu");
  must(await admin.rpc("admin_set_roles", { p_user: uid, p_roles: ["SALES"] }), "đặt vai trò");
}
let r = await signIn(email, pw1);
check(!r.error, "Tài khoản mới đăng nhập được ngay", r.error?.message);
const perms1 = must(await r.sb.rpc("my_permissions"), "quyền 1");
check(perms1.some((p) => p.module === "customers") && !perms1.some((p) => p.module === "warehouse"), "Quyền đúng theo vai trò SALES");
must(await admin.rpc("admin_set_roles", { p_user: uid, p_roles: ["WAREHOUSE_MANAGER"] }), "đổi vai trò");
const perms2 = must(await r.sb.rpc("my_permissions"), "quyền 2");
check(perms2.some((p) => p.module === "warehouse") && !perms2.some((p) => p.module === "customers"), "Đổi vai trò → quyền đổi ngay");
const { error: eSelf } = await admin.rpc("admin_set_roles", { p_user: admin.uid, p_roles: ["SALES"] });
check(!!eSelf, "Quản trị không tự gỡ vai trò quản trị của mình");
const { error: eSelfLock } = await admin.rpc("admin_set_status", { p_user: admin.uid, p_status: "locked" });
check(!!eSelfLock, "Quản trị không tự khóa mình");
must(await admin.rpc("admin_set_status", { p_user: uid, p_status: "locked" }), "khóa");
const perms3 = (await r.sb.rpc("my_permissions")).data ?? [];
check(perms3.length === 0, "Khóa tài khoản → phiên đang mở mất hết quyền");
r = await signIn(email, pw1);
check(!!r.error, "Khóa tài khoản → không đăng nhập được");
must(await admin.rpc("admin_set_status", { p_user: uid, p_status: "active" }), "mở khóa");
const pw2 = `Moi@${stamp}bb`;
must(await admin.rpc("admin_set_password", { p_user: uid, p_password: pw2 }), "đổi mật khẩu");
check(!!(await signIn(email, pw1)).error && !(await signIn(email, pw2)).error, "Đặt lại mật khẩu: mật khẩu cũ hết hiệu lực, mật khẩu mới dùng được");
const { error: eShortPw } = await admin.rpc("admin_set_password", { p_user: uid, p_password: "123" });
check(!!eShortPw, "Mật khẩu dưới 8 ký tự bị từ chối");
// Người dùng tự đổi mật khẩu (trang Tài khoản của tôi dùng auth.updateUser)
const self = (await signIn(email, pw2)).sb;
const pw3 = `Tu@${stamp}cc`;
const { error: eSelfPw } = await self.auth.updateUser({ password: pw3 });
check(!eSelfPw && !(await signIn(email, pw3)).error, "Người dùng tự đổi được mật khẩu của mình", eSelfPw?.message);
must(await admin.rpc("admin_set_status", { p_user: uid, p_status: "locked" }), "khóa lại");

const { error: eLockout } = await admin.from("role_permissions").delete().eq("role_code", "SUPER_ADMIN").eq("module", "system").eq("action", "MANAGE");
check(!!eLockout, "Không gỡ được quyền quản trị của SUPER_ADMIN");
const { error: eLockoutDir } = await gd.from("role_permissions").delete().eq("role_code", "DIRECTOR").eq("module", "system").eq("action", "MANAGE");
check(!!eLockoutDir, "Không gỡ được quyền quản trị của DIRECTOR");
const { error: ePermNonAdmin } = await tpkt.from("role_permissions").insert({ role_code: "SALES", module: "warehouse", action: "VIEW", scope: "ALL" });
check(!!ePermNonAdmin, "Trưởng kỹ thuật không sửa được ma trận quyền");
must(await admin.from("role_permissions").insert({ role_code: "SALES", module: "warehouse", action: "VIEW", scope: "OWN" }), "cấp thử");
const perms4 = must(await sale.rpc("my_permissions"), "quyền sale");
check(perms4.some((p) => p.module === "warehouse"), "Cấp quyền cho vai trò → người dùng có quyền ngay");
must(await admin.from("role_permissions").delete().eq("role_code", "SALES").eq("module", "warehouse").eq("action", "VIEW"), "gỡ thử");
const { data: audit } = await admin.from("audit_logs").select("id").eq("table_name", "role_permissions").gte("created_at", new Date(Date.now() - 600000).toISOString());
check((audit?.length ?? 0) >= 2, "Thay đổi phân quyền được ghi nhật ký");

// ================= XUẤT FILE =================
console.log("\nXUẤT EXCEL / PDF THEO QUYỀN");
const ketoan = await as("ketoan");
const x1 = await page("/api/xuat/stock", kho);
if (!x1) console.log("  (bỏ qua: dev server chưa chạy ở " + APP + ")");
else {
  check(x1.status === 200 && x1.buf?.subarray(0, 2).toString() === "PK", "Quản lý kho xuất Excel tồn kho (file .xlsx hợp lệ)", `${x1.status}`);
  check((await page("/api/xuat/stock", sale)).status === 404, "Sale không xuất được báo cáo kho");
  check((await page("/api/xuat/customers", sale)).status === 200, "Sale xuất được danh sách khách của mình");
  check((await page("/api/xuat/cashbook", sale)).status === 404, "Sale không xuất được sổ thu chi");
  check((await page(`/api/xuat/cashbook?from=${vnDate(-30)}&to=${vnDate(0)}`, ketoan)).status === 200, "Kế toán xuất được sổ thu chi");
  const pdf = await page("/in/bao-cao/stock", kho);
  check(pdf?.status === 200 && pdf.text.includes("[TEST] Cáp tải"), "Bản in PDF tồn kho hiển thị dữ liệu");
}

// ================= DỌN DỮ LIỆU =================
for (const id of created.work_orders) await tpkt.from("work_orders").update({ status: "cancelled" }).eq("id", id);
for (const [table, ids] of [["work_orders", created.work_orders], ["elevators", created.elevators], ["customers", created.customers], ["items", created.items]]) {
  for (const id of ids) {
    const { error } = await gd.rpc("soft_delete", { p_table: table, p_id: id });
    if (error) console.log(`  (dọn ${table}: ${error.message})`);
  }
}

finish();
