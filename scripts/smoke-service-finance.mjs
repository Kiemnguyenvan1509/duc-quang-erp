// Kiểm thử Đợt 2 qua API thật: bảo trì, sửa chữa, sự cố, công nợ, thu chi.
// Chạy: node --env-file=.env.local scripts/smoke-service-finance.mjs
// Dữ liệu tạo ra có tiền tố [TEST]; cuối bài phiếu thu/chi bị hủy và các bản ghi được xóa mềm.
import { as, check, finish, must, vnDate } from "./lib.mjs";

const [sale, tpkd, gd, tpkt, kt, ketoan] = await Promise.all(["sale1", "tpkd", "giamdoc", "tpkt", "kythuat1", "ketoan"].map(as));
const created = { customers: [], contracts: [], quotations: [], elevators: [], work_orders: [], incidents: [], receivables: [], suppliers: [], payables: [] };
const receiptsToCancel = [], paymentsToCancel = [];

// ---------- Chuẩn bị: khách + thang ----------
const cus = must(await sale.from("customers").insert({ name: "[TEST] Tòa nhà Bảo trì", phone: "08" + String(Date.now()).slice(-8) }).select("id").single(), "khách");
created.customers.push(cus.id);
const el = must(await tpkt.from("elevators").insert({ customer_id: cus.id, origin: "takeover", original_installer: "Hãng X", brand: "Fuji", technician_id: kt.uid }).select("id, code").single(), "thang");
created.elevators.push(el.id);

console.log("\nLỊCH BẢO TRÌ TỰ SINH TỪ HỢP ĐỒNG");
const c = must(await sale.from("contracts").insert({
  contract_type: "maintenance", customer_id: cus.id, title: "[TEST] HĐ bảo trì 12 tháng", value: 48000000,
  maintenance_interval_months: 3, start_date: vnDate(0), end_date: vnDate(364),
}).select("id").single(), "HĐ");
created.contracts.push(c.id);
must(await sale.from("contract_payment_terms").insert([
  { contract_id: c.id, seq: 1, name: "Kỳ 1", amount: 24000000, due_date: vnDate(0) },
  { contract_id: c.id, seq: 2, name: "Kỳ 2", amount: 24000000, due_date: vnDate(180) },
]), "đợt TT");
must(await sale.from("contracts").update({ status: "pending_approval" }).eq("id", c.id), "gửi duyệt");
must(await gd.rpc("approve_contract", { p_id: c.id, p_approve: true }), "duyệt");
const { data: notiGd } = await gd.from("notifications").select("kind").eq("kind", "approval_request").limit(1);
check(notiGd?.length === 1, "Giám đốc nhận thông báo chờ duyệt");
const { data: notiSale } = await sale.from("notifications").select("title").eq("kind", "approval_result").limit(1);
check(notiSale?.length === 1, "Sale nhận thông báo kết quả duyệt");

must(await tpkt.from("elevators").update({ maintenance_contract_id: c.id }).eq("id", el.id), "gắn HĐ");
must(await sale.from("contracts").update({ status: "active", signed_date: vnDate(0) }).eq("id", c.id), "kích hoạt");
const { data: wos } = await tpkt.from("work_orders").select("id, planned_date, status, technician_id").eq("contract_id", c.id).order("planned_date");
check(wos?.length === 4, "Kích hoạt HĐ → sinh 4 lịch bảo trì (3 tháng/lần trong 12 tháng)", `${wos?.length} phiếu`);
check(wos?.every((w) => w.status === "assigned" && w.technician_id === kt.uid), "Lịch tự giao cho kỹ thuật viên phụ trách thang");
created.work_orders.push(...(wos ?? []).map((w) => w.id));
const { data: recv1 } = await ketoan.from("receivables").select("id, amount, due_date").eq("contract_id", c.id);
check(recv1?.length === 1 && Number(recv1[0].amount) === 24000000, "Đến kỳ thanh toán → tạo khoản phải thu (chỉ kỳ 1, kỳ 2 chưa đến)", JSON.stringify(recv1));
created.receivables.push(...(recv1 ?? []).map((r) => r.id));
must(await tpkt.from("elevators").update({ maintenance_contract_id: c.id, note: "x" }).eq("id", el.id), "cập nhật lại");
const { count: wosAgain } = await tpkt.from("work_orders").select("id", { count: "exact", head: true }).eq("contract_id", c.id);
check(wosAgain === 4, "Không sinh trùng lịch");

console.log("\nPHIẾU BẢO TRÌ");
const wo = wos[0];
const { data: saleWo } = await sale.from("work_orders").select("id").eq("id", wo.id);
check(saleWo?.length === 0, "Sale không xem được phiếu bảo trì");
const { data: ktWo } = await kt.from("work_orders").select("id").eq("id", wo.id);
check(ktWo?.length === 1, "Kỹ thuật viên thấy phiếu được giao");
const { error: moveDate } = await kt.from("work_orders").update({ planned_date: vnDate(10) }).eq("id", wo.id);
check(!!moveDate, "Kỹ thuật viên không tự đổi ngày");
check(!(await kt.from("work_orders").update({ status: "in_progress" }).eq("id", wo.id)).error, "Kỹ thuật viên bắt đầu thực hiện");
check(!(await kt.from("work_order_materials").insert({ work_order_id: wo.id, material_name: "Dầu bôi trơn", unit: "lít", quantity: 2 })).error, "Ghi nhận vật tư sử dụng");
const { error: noResult } = await kt.from("work_orders").update({ status: "completed" }).eq("id", wo.id);
check(!!noResult, "Không hoàn thành khi chưa có biên bản");
check(!(await kt.from("work_orders").update({ status: "completed", result_note: "Đã vệ sinh, tra dầu, kiểm tra phanh", elevator_condition: "operating", customer_signoff: "Anh Bình" }).eq("id", wo.id)).error, "Nộp biên bản hoàn thành");
const { data: notiTpkt } = await tpkt.from("notifications").select("id").eq("kind", "work_completed").like("title", "%chờ duyệt%").limit(1);
check(notiTpkt?.length === 1, "TP Kỹ thuật nhận thông báo chờ duyệt biên bản");
const { error: selfApprove } = await kt.from("work_orders").update({ status: "approved" }).eq("id", wo.id);
check(!!selfApprove, "Kỹ thuật viên không tự duyệt biên bản");
check(!(await tpkt.from("work_orders").update({ status: "approved", approval_note: "Đạt" }).eq("id", wo.id)).error, "TP Kỹ thuật duyệt biên bản (#5)");
const { error: lockMat } = await kt.from("work_order_materials").insert({ work_order_id: wo.id, material_name: "Thêm", quantity: 1 });
check(!!lockMat, "Phiếu đã nghiệm thu bị khóa");
const { count: recvMaint } = await ketoan.from("receivables").select("id", { count: "exact", head: true }).eq("work_order_id", wo.id);
check(recvMaint === 0, "Phiếu bảo trì không tự tạo khoản thu");

console.log("\nSỰ CỐ & SỬA CHỮA KHẨN CẤP");
const inc = must(await kt.from("incidents").insert({ elevator_id: el.id, severity: "trapped", description: "[TEST] Kẹt người tầng 5", reporter_name: "Bảo vệ" }).select("id").single(), "sự cố");
created.incidents.push(inc.id);
const { data: elAfter } = await tpkt.from("elevators").select("status").eq("id", el.id).single();
check(elAfter?.status === "faulty", "Sự cố kẹt người → thang chuyển trạng thái Đang lỗi");
const { data: notiInc } = await tpkt.from("notifications").select("title").eq("kind", "incident").like("title", "%KẸT NGƯỜI%").limit(1);
check(notiInc?.length === 1, "TP Kỹ thuật nhận cảnh báo kẹt người ngay");
const em = must(await tpkt.from("work_orders").insert({ type: "emergency", priority: "urgent", elevator_id: el.id, incident_id: inc.id, title: "[TEST] Cứu hộ kẹt người", planned_date: vnDate(0), technician_id: kt.uid }).select("id, status").single(), "phiếu khẩn");
created.work_orders.push(em.id);
check(em.status === "assigned", "Điều phối phiếu khẩn cấp cho kỹ thuật viên");
const { data: notiKt } = await kt.from("notifications").select("id").eq("kind", "work_assigned").like("link", `%${em.id}`);
check(notiKt?.length === 1, "Kỹ thuật viên nhận thông báo được giao việc");
const { data: incLinked } = await tpkt.from("incidents").select("work_order_id").eq("id", inc.id).single();
check(incLinked?.work_order_id === em.id, "Sự cố gắn với phiếu xử lý");
await kt.from("work_orders").update({ status: "in_progress" }).eq("id", em.id);
await kt.from("work_orders").update({ status: "completed", result_note: "Đã cứu hộ, thay công tắc cửa", elevator_condition: "operating" }).eq("id", em.id);
const { error: retNoNote } = await tpkt.from("work_orders").update({ status: "in_progress" }).eq("id", em.id);
check(!!retNoNote, "Trả lại biên bản bắt buộc ghi lý do");
check(!(await tpkt.from("work_orders").update({ status: "approved" }).eq("id", em.id)).error, "Duyệt phiếu khẩn cấp");
const { data: incDone } = await tpkt.from("incidents").select("status").eq("id", inc.id).single();
check(incDone?.status === "resolved", "Nghiệm thu phiếu → sự cố tự đóng");
const { data: elOk } = await tpkt.from("elevators").select("status").eq("id", el.id).single();
check(elOk?.status === "operating", "Thang cập nhật lại trạng thái theo biên bản");

console.log("\nSỬA CHỮA TÍNH PHÍ → KHOẢN THU");
const q = must(await sale.from("quotations").insert({ customer_id: cus.id, title: "[TEST] Báo giá thay cáp tải" }).select("id").single(), "báo giá");
created.quotations.push(q.id);
must(await sale.from("quotation_items").insert({ quotation_id: q.id, description: "Cáp tải 10mm", quantity: 4, unit_price: 2500000 }), "hạng mục");
const paid = must(await tpkt.from("work_orders").insert({ type: "repair_paid", elevator_id: el.id, quotation_id: q.id, title: "[TEST] Thay cáp tải", planned_date: vnDate(1), technician_id: kt.uid }).select("id").single(), "phiếu sửa");
created.work_orders.push(paid.id);
await kt.from("work_orders").update({ status: "in_progress" }).eq("id", paid.id);
await kt.from("work_orders").update({ status: "completed", result_note: "Đã thay 4 sợi cáp", elevator_condition: "operating" }).eq("id", paid.id);
await tpkt.from("work_orders").update({ status: "approved" }).eq("id", paid.id);
const { count: noQuoteRecv } = await ketoan.from("receivables").select("id", { count: "exact", head: true }).eq("work_order_id", paid.id);
check(noQuoteRecv === 0, "Báo giá chưa duyệt → nghiệm thu cũng KHÔNG tạo khoản thu");

const q2 = must(await sale.from("quotations").insert({ customer_id: cus.id, title: "[TEST] Báo giá thay bo mạch" }).select("id").single(), "báo giá 2");
created.quotations.push(q2.id);
must(await sale.from("quotation_items").insert({ quotation_id: q2.id, description: "Bo mạch điều khiển", quantity: 1, unit_price: 15000000 }), "hạng mục 2");
must(await sale.from("quotations").update({ status: "pending_approval" }).eq("id", q2.id), "gửi duyệt BG");
must(await gd.rpc("approve_quotation", { p_id: q2.id, p_approve: true }), "duyệt BG");
const paid2 = must(await tpkt.from("work_orders").insert({ type: "part_replacement", elevator_id: el.id, quotation_id: q2.id, title: "[TEST] Thay bo mạch", planned_date: vnDate(1), technician_id: kt.uid }).select("id").single(), "phiếu thay LK");
created.work_orders.push(paid2.id);
await kt.from("work_orders").update({ status: "in_progress" }).eq("id", paid2.id);
await kt.from("work_orders").update({ status: "completed", result_note: "Đã thay bo mạch", elevator_condition: "operating" }).eq("id", paid2.id);
const { count: beforeApprove } = await ketoan.from("receivables").select("id", { count: "exact", head: true }).eq("work_order_id", paid2.id);
check(beforeApprove === 0, "Chưa nghiệm thu → chưa có khoản thu");
await tpkt.from("work_orders").update({ status: "approved" }).eq("id", paid2.id);
const { data: recvRepair } = await ketoan.from("receivables").select("id, amount, source").eq("work_order_id", paid2.id);
check(recvRepair?.length === 1 && Number(recvRepair[0].amount) === 16200000 && recvRepair[0].source === "repair_quotation",
  "Báo giá được duyệt + nghiệm thu → tạo khoản thu theo báo giá (gồm VAT)", JSON.stringify(recvRepair));
created.receivables.push(...(recvRepair ?? []).map((r) => r.id));

console.log("\nCÔNG NỢ & PHIẾU THU");
const recvId = recv1[0].id;
const { data: saleRecv } = await sale.from("receivables").select("id").eq("id", recvId);
check(saleRecv?.length === 1, "Sale xem được công nợ khách mình");
const { error: saleReceipt } = await sale.from("receipts").insert({ receivable_id: recvId, amount: 1000, status: "confirmed" });
check(!!saleReceipt, "Sale không được lập / xác nhận phiếu thu");
const { error: saleEditDebt } = await sale.from("receivables").update({ amount: 1 }).eq("id", recvId).select();
const { data: debtAfter } = await ketoan.from("receivables").select("amount").eq("id", recvId).single();
check(Number(debtAfter.amount) === 24000000, "Sale không sửa được số công nợ", saleEditDebt?.message);
const { error: tpkdReceipt } = await tpkd.from("receipts").insert({ receivable_id: recvId, amount: 1000 });
check(!!tpkdReceipt, "TP Kinh doanh không lập được phiếu thu");

const r1 = must(await ketoan.from("receipts").insert({ receivable_id: recvId, amount: 10000000, reference: "UNC001" }).select("id, customer_id").single(), "phiếu thu");
receiptsToCancel.push(r1.id);
check(r1.customer_id === cus.id, "Phiếu thu tự lấy khách hàng từ khoản nợ");
const { data: draftNoEffect } = await ketoan.from("receivables").select("paid_amount").eq("id", recvId).single();
check(Number(draftNoEffect.paid_amount) === 0, "Phiếu thu nháp chưa trừ công nợ");
check(!(await ketoan.from("receipts").update({ status: "confirmed" }).eq("id", r1.id)).error, "Kế toán xác nhận tiền đã thu");
const { data: partial } = await ketoan.from("receivables").select("paid_amount, status").eq("id", recvId).single();
check(partial.status === "partial" && Number(partial.paid_amount) === 10000000, "Công nợ chuyển Thu một phần", JSON.stringify(partial));
const { error: overPay } = await ketoan.from("receipts").insert({ receivable_id: recvId, amount: 20000000, status: "confirmed" });
check(!!overPay, "Chặn thu vượt số còn nợ");
const r2 = must(await ketoan.from("receipts").insert({ receivable_id: recvId, amount: 14000000, status: "confirmed", method: "cash" }).select("id").single(), "phiếu thu 2");
receiptsToCancel.push(r2.id);
const { data: full } = await ketoan.from("receivables").select("status").eq("id", recvId).single();
check(full.status === "paid", "Thu đủ → Đã thanh toán");
const { error: editConfirmed } = await ketoan.from("receipts").update({ amount: 1 }).eq("id", r2.id);
check(!!editConfirmed, "Phiếu đã xác nhận không sửa được số tiền");
const { error: cancelNoReason } = await ketoan.from("receipts").update({ status: "cancelled" }).eq("id", r2.id);
check(!!cancelNoReason, "Hủy phiếu đã xác nhận bắt buộc ghi lý do");
check(!(await ketoan.from("receipts").update({ reconciled_at: new Date().toISOString() }).eq("id", r1.id)).error, "Đối soát phiếu thu");
check(!(await ketoan.from("receipts").update({ status: "cancelled", cancel_reason: "[TEST] Nhập trùng" }).eq("id", r2.id)).error, "Kế toán hủy phiếu có lý do");
const { data: back } = await ketoan.from("receivables").select("status").eq("id", recvId).single();
check(back.status === "partial", "Hủy phiếu → công nợ tính lại");
const { error: manualStatus } = await ketoan.from("receivables").update({ status: "paid" }).eq("id", recvId);
const { data: still } = await ketoan.from("receivables").select("status").eq("id", recvId).single();
check(!manualStatus && still.status === "partial", "Trạng thái công nợ không sửa tay được");

console.log("\nNHÀ CUNG CẤP & PHIẾU CHI");
const sup = must(await ketoan.from("suppliers").insert({ name: "[TEST] Cty Linh kiện ABC" }).select("id").single(), "NCC");
created.suppliers.push(sup.id);
const pay = must(await ketoan.from("payables").insert({ supplier_id: sup.id, description: "[TEST] Mua cáp tải", amount: 8000000, due_date: vnDate(15) }).select("id").single(), "phải trả");
created.payables.push(pay.id);
const pm = must(await ketoan.from("payments").insert({ payable_id: pay.id, amount: 8000000, status: "confirmed" }).select("id, supplier_id").single(), "phiếu chi");
paymentsToCancel.push(pm.id);
check(pm.supplier_id === sup.id, "Phiếu chi tự lấy nhà cung cấp");
const { data: payDone } = await ketoan.from("payables").select("status").eq("id", pay.id).single();
check(payDone.status === "paid", "Chi đủ → khoản phải trả Đã thanh toán");
const { data: salePay } = await sale.from("payables").select("id").eq("id", pay.id);
check(salePay?.length === 0, "Sale không xem được công nợ nhà cung cấp");
const { error: ktNotify } = await kt.rpc("notify", { p_user: gd.uid, p_kind: "x", p_title: "giả mạo", p_body: null, p_link: null });
check(!!ktNotify, "Không gọi được hàm nội bộ gửi thông báo qua API");
const { error: dailyErr } = await sale.rpc("run_daily_jobs");
check(!!dailyErr, "Không gọi được việc chạy hằng ngày qua API");

// ---------- Dọn dẹp ----------
for (const id of receiptsToCancel) await ketoan.from("receipts").update({ status: "cancelled", cancel_reason: "[TEST] dọn dữ liệu" }).eq("id", id).eq("status", "confirmed");
for (const id of receiptsToCancel) await ketoan.from("receipts").update({ status: "cancelled" }).eq("id", id).eq("status", "draft");
for (const id of paymentsToCancel) await ketoan.from("payments").update({ status: "cancelled", cancel_reason: "[TEST] dọn dữ liệu" }).eq("id", id);
for (const [table, ids] of Object.entries(created)) {
  for (const id of ids) {
    const { error } = await gd.rpc("soft_delete", { p_table: table, p_id: id });
    if (error) console.log(`  (dọn ${table}: ${error.message})`);
  }
}
await cleanupLeftovers();

/** Dọn dữ liệu [TEST] còn sót từ các lần chạy bị ngắt giữa chừng. */
async function cleanupLeftovers() {
  const { data: oldCus } = await gd.from("customers").select("id").like("name", "[TEST]%").is("deleted_at", null);
  const cusIds = (oldCus ?? []).map((x) => x.id);
  if (!cusIds.length) return;
  const { data: recs } = await ketoan.from("receivables").select("id").in("customer_id", cusIds);
  const recIds = (recs ?? []).map((x) => x.id);
  if (recIds.length) {
    const { data: rcp } = await ketoan.from("receipts").select("id, status").in("receivable_id", recIds).neq("status", "cancelled");
    for (const r of rcp ?? []) await ketoan.from("receipts").update({ status: "cancelled", cancel_reason: "[TEST] dọn dữ liệu" }).eq("id", r.id);
  }
  const groups = {
    work_orders: (await gd.from("work_orders").select("id").in("customer_id", cusIds).is("deleted_at", null)).data,
    incidents: (await gd.from("incidents").select("id").in("customer_id", cusIds).is("deleted_at", null)).data,
    receivables: recs,
    elevators: (await gd.from("elevators").select("id").in("customer_id", cusIds).is("deleted_at", null)).data,
    contracts: (await gd.from("contracts").select("id").in("customer_id", cusIds).is("deleted_at", null)).data,
    quotations: (await gd.from("quotations").select("id").in("customer_id", cusIds).is("deleted_at", null)).data,
    customers: oldCus,
  };
  for (const [table, rows] of Object.entries(groups)) {
    for (const r of rows ?? []) await gd.rpc("soft_delete", { p_table: table, p_id: r.id });
  }
  const { data: sups } = await ketoan.from("suppliers").select("id").like("name", "[TEST]%").is("deleted_at", null);
  for (const s of sups ?? []) {
    const { data: pays } = await ketoan.from("payables").select("id").eq("supplier_id", s.id);
    for (const p of pays ?? []) {
      await ketoan.from("payments").update({ status: "cancelled", cancel_reason: "[TEST] dọn dữ liệu" }).eq("payable_id", p.id).neq("status", "cancelled");
      await gd.rpc("soft_delete", { p_table: "payables", p_id: p.id });
    }
    await gd.rpc("soft_delete", { p_table: "suppliers", p_id: s.id });
  }
}

finish();
