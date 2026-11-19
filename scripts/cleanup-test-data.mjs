// Dọn khoản phải thu còn treo của khách [TEST] (kể cả khách đã xóa mềm) do các lần chạy smoke test trước.
// Chỉ xóa mềm (có thể khôi phục), không xóa cứng. Thêm --dry để chỉ liệt kê, không thay đổi gì.
// Chạy: node --env-file=.env.local scripts/cleanup-test-data.mjs [--dry]
import { as } from "./lib.mjs";

const dry = process.argv.includes("--dry");
const gd = await as("giamdoc");
const ketoan = await as("ketoan");

const { data: cus, error } = await gd.from("customers").select("id, name").like("name", "[TEST]%");
if (error) throw error;
const cusIds = (cus ?? []).map((c) => c.id);
console.log(`Khách [TEST] (kể cả đã xóa): ${cusIds.length}`);

let recs = [];
for (let i = 0; i < cusIds.length; i += 100) {
  const { data, error: e } = await gd.from("receivables").select("id, code, amount, paid_amount")
    .in("customer_id", cusIds.slice(i, i + 100)).is("deleted_at", null);
  if (e) throw e;
  recs = recs.concat(data ?? []);
}
console.log(`Khoản phải thu [TEST] còn hiệu lực: ${recs.length}`);
for (const r of recs) console.log(`  ${r.code}  ${Number(r.amount).toLocaleString("vi-VN")}đ`);
if (dry || !recs.length) process.exit(0);

let ok = 0;
for (const r of recs) {
  await ketoan.from("receipts").update({ status: "cancelled", cancel_reason: "[TEST] dọn dữ liệu" })
    .eq("receivable_id", r.id).neq("status", "cancelled");
  const { error: e } = await gd.rpc("soft_delete", { p_table: "receivables", p_id: r.id });
  if (e) console.log(`  ✘ ${r.code}: ${e.message}`);
  else ok++;
}
console.log(`\nĐã xóa mềm ${ok}/${recs.length} khoản phải thu.`);
