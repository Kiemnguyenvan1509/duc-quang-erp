// Dữ liệu mẫu Đợt 3 (chạy sau demo-data-2.mjs): danh mục vật tư + tồn đầu kỳ, một phiếu nhập,
// một đề nghị xuất từ phiếu việc đang chờ Giám đốc duyệt, một vật tư dưới định mức.
// Chạy: node --env-file=.env.local scripts/demo-data-3.mjs
import { as, must } from "./lib.mjs";

const [kho, kt] = await Promise.all(["kho", "kythuat1"].map(as));
const { count } = await kho.from("items").select("id", { count: "exact", head: true }).eq("note", "Dữ liệu mẫu").is("deleted_at", null);
if (count) {
  console.log("Dữ liệu mẫu Đợt 3 đã có, bỏ qua.");
  process.exit(0);
}

const CATALOG = [
  ["Cáp tải thép 8mm", "Cáp, dây", "8x19S+FC", "m", 50, 85000, 120, "A1"],
  ["Dầu bôi trơn ray dẫn hướng", "Dầu, mỡ", "ISO VG68", "lít", 10, 95000, 24, "B2"],
  ["Con lăn cửa tầng", "Cửa tầng", "Ø62mm", "cái", 8, 180000, 6, "C1"],
  ["Bo mạch điều khiển cửa", "Điện, bo mạch", "VVVF door board", "bộ", 2, 4500000, 3, "D1"],
  ["Nút gọi tầng có đèn", "Điện, bo mạch", "24VDC", "cái", 10, 120000, 35, "D2"],
  ["Má phanh máy kéo", "Máy kéo", "Gearless 1000kg", "bộ", 2, 2200000, 2, "E1"],
  ["Guốc dẫn hướng cabin", "Cabin", "Nhựa PU", "cái", 8, 150000, 16, "C2"],
  ["Công tắc hành trình", "An toàn", "Limit switch", "cái", 5, 260000, 9, "D3"],
];

const v = must(await kho.from("stock_vouchers").insert({ kind: "receipt", reason: "Tồn đầu kỳ", note: "Dữ liệu mẫu" }).select("id").single(), "phiếu tồn đầu");
const ids = {};
for (const [name, category, spec, unit, min_stock, unit_cost, qty, location] of CATALOG) {
  const it = must(await kho.from("items").insert({ name, category, spec, unit, min_stock, unit_cost, location, note: "Dữ liệu mẫu" }).select("id").single(), name);
  ids[name] = it.id;
  must(await kho.from("stock_voucher_lines").insert({ voucher_id: v.id, item_id: it.id, quantity: qty, unit_cost }), `tồn ${name}`);
}
must(await kho.rpc("stock_voucher_action", { p_id: v.id, p_action: "post" }), "ghi sổ tồn đầu");

// Nhập bổ sung từ nhà cung cấp mẫu
const sup = (await kho.from("suppliers").select("id").eq("note", "Dữ liệu mẫu").limit(1)).data?.[0];
const pn = must(await kho.from("stock_vouchers").insert({ kind: "receipt", supplier_id: sup?.id ?? null, reason: "Nhập theo hóa đơn 0001234", note: "Dữ liệu mẫu" }).select("id").single(), "phiếu nhập");
must(await kho.from("stock_voucher_lines").insert([
  { voucher_id: pn.id, item_id: ids["Bo mạch điều khiển cửa"], quantity: 2, unit_cost: 4400000 },
  { voucher_id: pn.id, item_id: ids["Cáp tải thép 8mm"], quantity: 60, unit_cost: 83000 },
]), "dòng nhập");
must(await kho.rpc("stock_voucher_action", { p_id: pn.id, p_action: "post" }), "ghi sổ nhập");

// Kỹ thuật viên ghi vật tư trên phiếu đang làm và đề nghị xuất kho
const wo = (await kt.from("work_orders").select("id, status").in("status", ["assigned", "in_progress"]).order("planned_date").limit(1)).data?.[0];
if (wo) {
  if (wo.status === "assigned") must(await kt.from("work_orders").update({ status: "in_progress" }).eq("id", wo.id), "bắt đầu phiếu");
  must(await kt.from("work_order_materials").insert({ work_order_id: wo.id, item_id: ids["Con lăn cửa tầng"], material_name: "", quantity: 4 }), "vật tư phiếu");
  must(await kt.rpc("request_issue_from_work_order", { p_wo: wo.id }), "đề nghị xuất");
}
console.log(`Đã nạp ${CATALOG.length} vật tư, 2 phiếu nhập${wo ? ", 1 đề nghị xuất chờ duyệt" : ""}. "Con lăn cửa tầng" dưới định mức để thấy cảnh báo.`);
