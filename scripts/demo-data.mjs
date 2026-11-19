// Nạp dữ liệu mẫu để xem giao diện (chạy 1 lần, bỏ qua nếu đã có).
// Chạy: node --env-file=.env.local scripts/demo-data.mjs
// Mọi khách mẫu có source_note = "Dữ liệu mẫu" để dễ lọc và xóa trước khi dùng thật.
import { as, must } from "./lib.mjs";

const MARK = "Dữ liệu mẫu";


const sale = await as("sale1");
const tpkd = await as("tpkd");
const gd = await as("giamdoc");
const tpkt = await as("tpkt");
const kt = await as("kythuat1");

const { count } = await tpkd.from("customers").select("id", { count: "exact", head: true }).eq("source_note", MARK);
if (count) {
  console.log(`Đã có ${count} khách mẫu, bỏ qua.`);
  process.exit(0);
}

const day = (n) => new Date(Date.now() + n * 86400000).toISOString();
const date = (n) => day(n).slice(0, 10);

// --- Khách hàng của Sale ---
const customers = must(await sale.from("customers").insert([
  { name: "Công ty CP Đầu tư Sông Hồng", phone: "0912000101", source: "new", contact_name: "Anh Tuấn", contact_title: "Trưởng ban QLDA", address: "25 Nguyễn Chí Thanh, Đống Đa, Hà Nội", need_note: "2 thang tải khách 1000kg cho tòa văn phòng 12 tầng", source_note: MARK },
  { name: "Khách sạn Biển Xanh", phone: "0912000102", source: "referral", contact_name: "Chị Lan", address: "08 Trần Phú, Nha Trang", need_note: "Thay thế thang cũ, 1 thang 750kg", source_note: MARK },
  { name: "Gia đình ông Phạm Văn Long", phone: "0912000103", kind: "individual", source: "new", address: "Khu đô thị Ecopark, Hưng Yên", need_note: "Thang gia đình 350kg, 5 tầng", source_note: MARK },
  { name: "Bệnh viện Đa khoa Hòa Bình", phone: "0912000104", source: "external", contact_name: "Phòng HCQT", address: "Hòa Bình", need_note: "Đang dùng thang Fuji, muốn chuyển bảo trì", source_note: MARK },
  { name: "Trường THPT Lê Quý Đôn", phone: "0912000105", source: "returning", address: "Cầu Giấy, Hà Nội", source_note: MARK },
], { defaultToNull: false }).select("id, name"), "khách");
const [songHong, bienXanh, phamLong, benhVien, truong] = customers;

must(await sale.from("care_activities").insert([
  { customer_id: songHong.id, type: "call", content: "Gọi tư vấn, khách hẹn khảo sát mặt bằng tuần sau", next_follow_up_at: day(0) },
  { customer_id: bienXanh.id, type: "meeting", content: "Gặp chị Lan tại khách sạn, đã khảo sát hố thang", next_follow_up_at: day(2) },
  { customer_id: benhVien.id, type: "call", content: "Khách muốn báo giá bảo trì 3 thang Fuji", next_follow_up_at: day(-1) },
], { defaultToNull: false }), "chăm sóc");

// --- Cơ hội ---
const opps = must(await sale.from("opportunities").insert([
  { customer_id: songHong.id, title: "Lắp 2 thang 1000kg tòa văn phòng", expected_value: 2400000000, elevator_count: 2, stage: "survey_scheduled", next_action_at: day(3), next_action_note: "Khảo sát mặt bằng" },
  { customer_id: bienXanh.id, title: "Thay thang 750kg khách sạn", expected_value: 950000000, elevator_count: 1, stage: "negotiating", next_action_at: day(1) },
  { customer_id: phamLong.id, title: "Thang gia đình 350kg", expected_value: 620000000, elevator_count: 1, stage: "consulting" },
  { customer_id: benhVien.id, title: "Bảo trì 3 thang Fuji bệnh viện", expected_value: 180000000, elevator_count: 3, stage: "need_recorded" },
  { customer_id: truong.id, title: "Lắp thang tải khách nhà đa năng", expected_value: 1200000000, elevator_count: 1, stage: "won" },
], { defaultToNull: false }).select("id, title"), "cơ hội");

// --- Báo giá chờ Giám đốc duyệt ---
const q1 = must(await sale.from("quotations").insert({ customer_id: bienXanh.id, opportunity_id: opps[1].id, title: "Báo giá thay thang 750kg", valid_until: date(30), note: "Bảo hành 24 tháng. Thời gian lắp đặt 45 ngày." }).select("id").single(), "báo giá");
must(await sale.from("quotation_items").insert([
  { quotation_id: q1.id, description: "Thang máy tải khách 750kg, 8 điểm dừng, công nghệ Nhật", quantity: 1, unit_price: 820000000 },
  { quotation_id: q1.id, description: "Tháo dỡ thang cũ, vận chuyển", quantity: 1, unit_price: 45000000 },
], { defaultToNull: false }), "hạng mục");
must(await sale.from("quotations").update({ status: "pending_approval" }).eq("id", q1.id), "gửi duyệt");

// --- Hợp đồng lắp đặt đã ký + chuyển triển khai ---
const c1 = must(await sale.from("contracts").insert({ contract_type: "installation", customer_id: truong.id, opportunity_id: opps[4].id, title: "HĐ lắp đặt thang nhà đa năng", value: 1188000000, start_date: date(-20), end_date: date(70) }).select("id").single(), "HĐ");
must(await sale.from("contract_payment_terms").insert([
  { contract_id: c1.id, seq: 1, name: "Tạm ứng 40%", percent: 40, amount: 475200000, due_date: date(-15) },
  { contract_id: c1.id, seq: 2, name: "Nghiệm thu bàn giao 60%", percent: 60, amount: 712800000, due_date: date(75) },
], { defaultToNull: false }), "đợt TT");
must(await sale.from("contracts").update({ status: "pending_approval" }).eq("id", c1.id), "gửi duyệt HĐ");
must(await gd.rpc("approve_contract", { p_id: c1.id, p_approve: true, p_note: "Đồng ý" }), "duyệt HĐ");
must(await sale.from("contracts").update({ status: "active", signed_date: date(-18) }).eq("id", c1.id), "ký HĐ");
const projectId = must(await sale.rpc("handover_contract", { p_id: c1.id }), "chuyển triển khai");
must(await tpkt.from("projects").update({ technical_lead_id: kt.uid, status: "installing", progress: 35, start_date: date(-10), expected_handover: date(50) }).eq("id", projectId), "giao công trình");

// --- Hợp đồng bảo trì cho bệnh viện (đang chờ duyệt) ---
const c2 = must(await sale.from("contracts").insert({ contract_type: "maintenance", customer_id: benhVien.id, opportunity_id: opps[3].id, title: "HĐ bảo trì 3 thang Fuji 12 tháng", value: 172800000, maintenance_interval_months: 1, start_date: date(5), end_date: date(370) }).select("id").single(), "HĐ bảo trì");
must(await sale.from("contract_payment_terms").insert([
  { contract_id: c2.id, seq: 1, name: "Quý 1", amount: 43200000, due_date: date(5) },
  { contract_id: c2.id, seq: 2, name: "Quý 2", amount: 43200000, due_date: date(95) },
  { contract_id: c2.id, seq: 3, name: "Quý 3", amount: 43200000, due_date: date(185) },
  { contract_id: c2.id, seq: 4, name: "Quý 4", amount: 43200000, due_date: date(275) },
], { defaultToNull: false }), "đợt TT bảo trì");
must(await sale.from("contracts").update({ status: "pending_approval" }).eq("id", c2.id), "gửi duyệt HĐ bảo trì");

// --- Thang máy ---
must(await tpkt.from("elevators").insert([
  { customer_id: truong.id, project_id: projectId, origin: "ducquang", brand: "Mitsubishi", model: "NEXIEZ-MRL", elevator_kind: "Tải khách", capacity_kg: 1000, floors: 6, speed_mps: 1, location: "Nhà đa năng", technician_id: kt.uid, status: "operating" },
  { customer_id: benhVien.id, origin: "takeover", original_installer: "Fuji Việt Nam", brand: "Fuji", model: "FJ-B", elevator_kind: "Bệnh viện", capacity_kg: 1600, floors: 7, location: "Khu A - thang 1", handover_date: "2018-06-15", warranty_until: "2020-06-15", status: "operating" },
  { customer_id: benhVien.id, origin: "takeover", original_installer: "Fuji Việt Nam", brand: "Fuji", model: "FJ-B", elevator_kind: "Bệnh viện", capacity_kg: 1600, floors: 7, location: "Khu A - thang 2", handover_date: "2018-06-15", warranty_until: "2020-06-15", status: "faulty", note: "Cửa tầng 3 đóng không êm" },
  { customer_id: bienXanh.id, origin: "repair_only", original_installer: "Không rõ", brand: "Otis", capacity_kg: 750, floors: 8, location: "Sảnh chính", status: "stopped" },
], { defaultToNull: false }), "thang máy");

// --- Chỉ tiêu tháng ---
const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()).slice(0, 7) + "-01";
must(await tpkd.from("sales_targets").upsert([
  { user_id: sale.uid, month, target_amount: 2000000000 },
  { user_id: tpkd.uid, month, target_amount: 1000000000 },
], { defaultToNull: false }), "chỉ tiêu");

console.log("Đã nạp dữ liệu mẫu: 5 khách, 5 cơ hội, 1 báo giá chờ duyệt, 2 hợp đồng, 1 công trình, 4 thang máy.");
