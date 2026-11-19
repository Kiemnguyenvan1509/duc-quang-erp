// Kiểm thử quy trình Đợt 1 qua API thật, đăng nhập bằng các tài khoản demo.
// Chạy: node --env-file=.env.local scripts/smoke-sales-flow.mjs
// Tạo dữ liệu có tiền tố [TEST] rồi Giám đốc xóa mềm ở cuối.
import { as, check, finish } from "./lib.mjs";

const sale = await as("sale1");
const tpkd = await as("tpkd");
const gd = await as("giamdoc");
const tpkt = await as("tpkt");
const kt = await as("kythuat1");
const ketoan = await as("ketoan");
const kho = await as("kho");

const phone = "09" + String(Date.now()).slice(-8);
const created = { customers: [], opportunities: [], quotations: [], contracts: [], projects: [], elevators: [] };

console.log("\nKHÁCH HÀNG");
const { data: cus, error: cusErr } = await sale.from("customers")
  .insert({ name: "[TEST] Công ty Thử nghiệm", phone, source: "new", address: "1 Lê Lợi, Q1" })
  .select().single();
check(!cusErr && cus?.owner_id === sale.uid, "Sale tạo khách, tự là người phụ trách", cusErr?.message);
created.customers.push(cus.id);

const { error: dupErr } = await sale.from("customers").insert({ name: "[TEST] Trùng", phone: "+84 " + phone.slice(1) });
check(dupErr?.code === "23505", "Chặn trùng số điện thoại (kể cả dạng +84)", dupErr?.message);

const { data: found } = await tpkd.rpc("find_customer_by_phone", { p_phone: phone });
check(found?.[0]?.owner_name === "Lê Thu Hà", "Tra SĐT cho biết ai đang chăm sóc");

const { error: stealErr } = await sale.from("customers").insert({ name: "[TEST] Gán người khác", phone: phone + "1", owner_id: tpkd.uid });
check(!!stealErr, "Sale không tạo khách gán cho người khác");

const { error: actErr } = await sale.from("care_activities").insert({
  customer_id: cus.id, type: "call", content: "Gọi tư vấn lần đầu", next_follow_up_at: new Date().toISOString(),
});
check(!actErr, "Sale ghi nhận lịch sử chăm sóc + lịch gọi lại", actErr?.message);
const { data: cus2 } = await sale.from("customers").select("last_activity_at, next_follow_up_at").eq("id", cus.id).single();
check(!!cus2?.last_activity_at && !!cus2?.next_follow_up_at, "Cập nhật lần chăm sóc gần nhất / lịch gọi lại");

const { data: seenByTpkd } = await tpkd.from("customers").select("id").eq("id", cus.id);
check(seenByTpkd?.length === 1, "TP Kinh doanh thấy khách của Sale (#2)");
const { data: seenByKho } = await kho.from("customers").select("id").eq("id", cus.id);
check(seenByKho?.length === 0, "Quản lý kho không thấy khách hàng");

console.log("\nCƠ HỘI & BÁO GIÁ");
const { data: opp, error: oppErr } = await sale.from("opportunities")
  .insert({ customer_id: cus.id, title: "[TEST] Lắp 2 thang tải khách", expected_value: 1500000000, elevator_count: 2 })
  .select().single();
check(!oppErr, "Sale tạo cơ hội", oppErr?.message);
created.opportunities.push(opp?.id);

const { data: q, error: qErr } = await sale.from("quotations")
  .insert({ customer_id: cus.id, opportunity_id: opp.id, title: "[TEST] Báo giá 2 thang", discount: 0, vat_rate: 8 })
  .select().single();
check(!qErr && q.status === "draft", "Sale tạo báo giá nháp", qErr?.message);
created.quotations.push(q.id);

await sale.from("quotation_items").insert([
  { quotation_id: q.id, description: "Thang máy tải khách 750kg", quantity: 2, unit_price: 650000000 },
  { quotation_id: q.id, description: "Lắp đặt, vận chuyển", quantity: 1, unit_price: 50000000 },
]);
const { data: q2 } = await sale.from("quotations").select("subtotal, total").eq("id", q.id).single();
check(Number(q2.subtotal) === 1350000000 && Number(q2.total) === 1458000000, "Tự tính tổng tiền + VAT 8%", JSON.stringify(q2));

const { data: qOther } = await sale.from("quotations").select("id").neq("owner_id", sale.uid);
check((qOther ?? []).length === 0, "Sale không thấy báo giá người khác (#3)");

await sale.from("quotations").update({ status: "pending_approval" }).eq("id", q.id);
const { error: selfApprove } = await sale.rpc("approve_quotation", { p_id: q.id, p_approve: true });
check(!!selfApprove, "Sale không tự duyệt được báo giá");
const { error: tpkdApprove } = await tpkd.rpc("approve_quotation", { p_id: q.id, p_approve: true });
check(!!tpkdApprove, "TP Kinh doanh không duyệt được báo giá (#4)");
const { error: lockErr } = await sale.from("quotation_items").insert({ quotation_id: q.id, description: "Thêm", unit_price: 1 });
check(!!lockErr, "Khóa sửa báo giá khi đang chờ duyệt");
const { error: gdApprove } = await gd.rpc("approve_quotation", { p_id: q.id, p_approve: true, p_note: "Đồng ý" });
check(!gdApprove, "Giám đốc duyệt báo giá (#4)", gdApprove?.message);
const { error: sendErr } = await sale.from("quotations").update({ status: "sent" }).eq("id", q.id);
check(!sendErr, "Sale gửi báo giá đã duyệt cho khách", sendErr?.message);

console.log("\nHỢP ĐỒNG");
const { data: c, error: cErr } = await sale.from("contracts").insert({
  contract_type: "installation", customer_id: cus.id, quotation_id: q.id, opportunity_id: opp.id,
  title: "[TEST] HĐ lắp đặt 2 thang", value: 1458000000,
}).select().single();
check(!cErr, "Sale tạo hợp đồng nháp", cErr?.message);
created.contracts.push(c.id);
const { error: termErr } = await sale.from("contract_payment_terms").insert([
  { contract_id: c.id, seq: 1, name: "Tạm ứng 30%", percent: 30, amount: 437400000 },
  { contract_id: c.id, seq: 2, name: "Nghiệm thu 70%", percent: 70, amount: 1020600000 },
]);
check(!termErr, "Thêm đợt thanh toán", termErr?.message);
await sale.from("contracts").update({ status: "pending_approval" }).eq("id", c.id);
const { error: earlyActive } = await sale.from("contracts").update({ status: "active", signed_date: "2026-11-17" }).eq("id", c.id);
check(!!earlyActive, "Không kích hoạt hợp đồng khi chưa duyệt");
const { error: cApprove } = await gd.rpc("approve_contract", { p_id: c.id, p_approve: true });
check(!cApprove, "Giám đốc duyệt hợp đồng (#4)", cApprove?.message);
const { error: valErr } = await sale.from("contracts").update({ value: 1 }).eq("id", c.id);
check(!!valErr, "Khóa sửa giá trị hợp đồng sau khi duyệt");
const { error: noDate } = await sale.from("contracts").update({ status: "active" }).eq("id", c.id);
check(!!noDate, "Bắt buộc ngày ký khi kích hoạt");
const { error: actv } = await sale.from("contracts").update({ status: "active", signed_date: "2026-11-17" }).eq("id", c.id);
check(!actv, "Sale kích hoạt hợp đồng đã ký", actv?.message);
const { data: projectId, error: hoErr } = await sale.rpc("handover_contract", { p_id: c.id });
check(!hoErr && !!projectId, "Chuyển triển khai → tự tạo công trình", hoErr?.message);
created.projects.push(projectId);
const { data: opp2 } = await sale.from("opportunities").select("stage").eq("id", opp.id).single();
check(opp2?.stage === "handed_over", "Cơ hội chuyển sang bước 8 (đã chuyển triển khai)");
const { data: cByAcc } = await ketoan.from("contracts").select("id").eq("id", c.id);
check(cByAcc?.length === 1, "Kế toán xem được hợp đồng");

console.log("\nCÔNG TRÌNH & THANG MÁY");
const { error: pAssign } = await tpkt.from("projects").update({ technical_lead_id: kt.uid, status: "installing" }).eq("id", projectId);
check(!pAssign, "TP Kỹ thuật giao công trình cho kỹ thuật viên", pAssign?.message);
const { data: el, error: elErr } = await tpkt.from("elevators").insert({
  customer_id: cus.id, project_id: projectId, origin: "ducquang", brand: "Mitsubishi", model: "NEXIEZ",
  capacity_kg: 750, floors: 10, technician_id: kt.uid,
}).select().single();
check(!elErr, "TP Kỹ thuật tạo hồ sơ thang máy", elErr?.message);
created.elevators.push(el?.id);
const { error: saleEl } = await sale.from("elevators").insert({ customer_id: cus.id });
check(!!saleEl, "Sale không tạo được hồ sơ thang máy");
const { data: elBySale } = await sale.from("elevators").select("id").eq("id", el.id);
check(elBySale?.length === 1, "Sale xem được thang máy của khách mình");
const { data: cusByKt } = await kt.from("customers").select("id").eq("id", cus.id);
check(cusByKt?.length === 1, "Kỹ thuật viên thấy khách có thang được giao");
const { data: elByKt } = await kt.from("elevators").select("id").eq("id", el.id);
check(elByKt?.length === 1, "Kỹ thuật viên thấy thang được giao");
const { error: ktUpd } = await kt.from("elevators").update({ note: "Đã kiểm tra" }).eq("id", el.id);
check(!ktUpd, "Kỹ thuật viên cập nhật thang được giao", ktUpd?.message);

console.log("\nXÓA MỀM");
const { error: saleDel } = await sale.rpc("soft_delete", { p_table: "customers", p_id: cus.id });
check(!!saleDel, "Sale không được xóa (#9)");
const { error: hardDel, count } = await gd.from("customers").delete({ count: "exact" }).eq("id", cus.id);
check(!hardDel && !count, "Không ai xóa cứng được");
// Khoản phải thu tự sinh khi kích hoạt hợp đồng: xóa mềm trước, nếu không sẽ còn treo trong công nợ
const { data: recs } = await ketoan.from("receivables").select("id").eq("customer_id", cus.id).is("deleted_at", null);
created.receivables = (recs ?? []).map((r) => r.id);
for (const [table, ids] of Object.entries(created)) {
  for (const id of ids.filter(Boolean)) {
    const { error } = await gd.rpc("soft_delete", { p_table: table, p_id: id });
    if (error) check(false, `Giám đốc xóa mềm ${table}`, error.message);
  }
}
const { data: afterDel } = await sale.from("customers").select("id").eq("id", cus.id);
check(afterDel?.length === 0, "Giám đốc xóa mềm (#9): Sale không còn thấy dữ liệu");

finish();
