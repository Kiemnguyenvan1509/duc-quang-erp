// Dữ liệu mẫu Đợt 2 (chạy sau demo-data.mjs): kích hoạt HĐ bảo trì bệnh viện →
// sinh lịch bảo trì + khoản phải thu; một phiếu đã nghiệm thu; một sự cố đang mở; phiếu thu.
// Chạy: node --env-file=.env.local scripts/demo-data-2.mjs
import { as, must, vnDate } from "./lib.mjs";

const [sale, gd, tpkt, kt, ketoan] = await Promise.all(["sale1", "giamdoc", "tpkt", "kythuat1", "ketoan"].map(as));

const { data: contract } = await sale.from("contracts").select("id, status, customer_id").eq("title", "HĐ bảo trì 3 thang Fuji 12 tháng").maybeSingle();
if (!contract) throw new Error("Chưa có dữ liệu mẫu Đợt 1, chạy npm run db:demo trước");
if (contract.status === "active") {
  console.log("Dữ liệu mẫu Đợt 2 đã có, bỏ qua.");
  process.exit(0);
}

// Duyệt + gắn thang + ký → hệ thống tự sinh lịch và khoản phải thu
if (contract.status === "pending_approval") must(await gd.rpc("approve_contract", { p_id: contract.id, p_approve: true, p_note: "Đồng ý" }), "duyệt HĐ");
const { data: els } = await tpkt.from("elevators").select("id").eq("customer_id", contract.customer_id);
for (const e of els ?? []) must(await tpkt.from("elevators").update({ maintenance_contract_id: contract.id, technician_id: kt.uid }).eq("id", e.id), "gắn thang");
// Lùi ngày bắt đầu 1 tháng để có lịch hôm nay / quá hạn
must(await sale.from("contracts").update({ start_date: vnDate(-31) }).eq("id", contract.id), "ngày bắt đầu");
must(await sale.from("contracts").update({ status: "active", signed_date: vnDate(-35) }).eq("id", contract.id), "kích hoạt");

const { data: orders } = await tpkt.from("work_orders").select("id, planned_date, elevator_id").eq("contract_id", contract.id).order("planned_date");
console.log(`Đã sinh ${orders?.length ?? 0} lịch bảo trì.`);

// Lần bảo trì đầu: kỹ thuật viên làm xong, trưởng phòng nghiệm thu
const first = orders?.[0];
if (first) {
  must(await kt.from("work_orders").update({ status: "in_progress" }).eq("id", first.id), "bắt đầu");
  must(await kt.from("work_order_materials").insert({ work_order_id: first.id, material_name: "Dầu bôi trơn ray", unit: "lít", quantity: 1.5 }), "vật tư");
  must(await kt.from("work_orders").update({ status: "completed", result_note: "Vệ sinh hố thang, tra dầu ray, kiểm tra phanh và bộ khống chế vượt tốc. Hoạt động bình thường.", elevator_condition: "operating", customer_signoff: "Phòng HCQT" }).eq("id", first.id), "hoàn thành");
  must(await tpkt.from("work_orders").update({ status: "approved", approval_note: "Đạt" }).eq("id", first.id), "nghiệm thu");
}

// Sự cố đang mở trên thang bị lỗi
const faulty = (await tpkt.from("elevators").select("id").eq("customer_id", contract.customer_id).eq("status", "faulty").limit(1)).data?.[0];
if (faulty) {
  must(await kt.from("incidents").insert({ elevator_id: faulty.id, severity: "urgent", description: "Cửa tầng 3 đóng mở giật, có tiếng kêu", reporter_name: "Bảo vệ khu A", proposal: "Kiểm tra con lăn cửa tầng, có thể phải thay" }), "sự cố");
}

// Phiếu sửa chữa chưa phân công
const anyEl = els?.[0];
if (anyEl) must(await tpkt.from("work_orders").insert({ type: "repair_in_contract", elevator_id: anyEl.id, contract_id: contract.id, title: "Kiểm tra đèn cabin nhấp nháy", planned_date: vnDate(1), priority: "high" }), "phiếu sửa");

// Khoản thu lắp đặt: khách đã tạm ứng 40%
const { data: recv } = await ketoan.from("receivables").select("id, amount, description").eq("source", "installation_term").limit(1);
if (recv?.[0]) must(await ketoan.from("receipts").insert({ receivable_id: recv[0].id, amount: Number(recv[0].amount), method: "bank_transfer", received_date: vnDate(-14), reference: "UNC 0815", status: "confirmed" }), "phiếu thu");

// Nhà cung cấp + khoản phải trả
const sup = must(await ketoan.from("suppliers").insert({ name: "Công ty TNHH Linh kiện Thang máy Việt", phone: "02438000999", tax_code: "0101234567", note: "Dữ liệu mẫu" }).select("id").single(), "NCC");
must(await ketoan.from("payables").insert({ supplier_id: sup.id, description: "Mua bo mạch điều khiển, cáp tải", invoice_no: "0001234", amount: 38500000, due_date: vnDate(10) }), "phải trả");

console.log("Đã nạp dữ liệu mẫu Đợt 2.");
