// Mở các trang bằng phiên đăng nhập của từng role, kiểm tra trang render không lỗi
// và trang bị chặn đúng theo quyền. Cần `npm run dev` đang chạy.
// Chạy: node --env-file=.env.local scripts/render-check.mjs
import { anonClient, APP, cookieOf, PASSWORD } from "./lib.mjs";

let fail = 0;
async function visit(cookie, path, expect) {
  // Thử lại tối đa 3 lần khi mạng chập chờn (ECONNRESET), không tính là lỗi trang
  let res;
  for (let i = 0; ; i++) {
    try { res = await fetch(APP + path, { headers: { cookie }, redirect: "manual" }); break; }
    catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  const html = res.status === 200 ? await res.text() : "";
  const crashed = /Application error|Unhandled Runtime Error|__next_error__/.test(html);
  let ok;
  if (expect === "ok") ok = res.status === 200 && !crashed;
  else ok = res.status === 404; // trang không có quyền → 404
  if (!ok) fail++;
  console.log(`  ${ok ? "✔" : "✘"} ${String(res.status).padEnd(3)} ${path}${ok ? "" : `  (mong đợi ${expect === "ok" ? "200" : "404"}${crashed ? ", trang báo lỗi" : ""})`}`);
}

const ROLES = {
  admin: { deny: [] },
  giamdoc: { deny: [] },
  tpkd: { deny: ["/bao-tri", "/kho", "/dieu-phoi", "/cong-no/thu-chi", "/cong-no/nha-cung-cap", "/he-thong", "/he-thong/tai-khoan", "/he-thong/nhat-ky", "/in/bao-cao/stock"] },
  sale1: { deny: ["/bao-tri", "/he-thong", "/he-thong/phan-quyen", "/he-thong/cau-hinh", "/he-thong/tai-khoan", "/thang-may/moi", "/dieu-phoi", "/cong-no/thu-chi", "/cong-no/phai-thu/moi", "/kho", "/in/bao-cao/cashbook", "/api/xuat/stock"] },
  tpkt: { deny: ["/kinh-doanh", "/kho/phieu/moi?kind=issue", "/he-thong", "/he-thong/tai-khoan"] },
  kythuat1: { deny: ["/kinh-doanh", "/cong-no", "/he-thong", "/he-thong/phan-quyen", "/he-thong/tai-khoan", "/cong-no/phai-thu", "/kho/the-kho", "/kho/phieu/moi?kind=receipt", "/in/bao-cao/stock_movements"] },
  ketoan: { deny: ["/dieu-phoi", "/khach-hang/moi", "/kinh-doanh/bao-gia/moi", "/bao-tri/moi", "/kho/phieu/moi?kind=issue", "/he-thong", "/he-thong/cau-hinh", "/he-thong/tai-khoan"] },
  kho: { deny: ["/he-thong", "/he-thong/cau-hinh", "/in/qr", "/khach-hang", "/kinh-doanh", "/thang-may", "/bao-tri", "/cong-no", "/he-thong/tai-khoan", "/in/bao-cao/customers"] },
};

// ONLY=kho,ketoan để chạy lại một vài role
const only = process.env.ONLY?.split(",");
for (const [user, cfg] of Object.entries(ROLES).filter(([u]) => !only || only.includes(u))) {
  const sb = anonClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: `${user}@ducquang.local`, password: PASSWORD });
  if (error) throw error;
  const cookie = cookieOf(data.session);
  const { data: perms } = await sb.rpc("my_permissions");
  const canView = (m) => perms.some((p) => p.module === m && p.action === "VIEW");
  const first = async (table) => (await sb.from(table).select("id").is("deleted_at", null).limit(1)).data?.[0]?.id;

  console.log(`\n${user}`);
  const has = (m, a, scope) => perms.some((p) => p.module === m && p.action === a && (!scope || p.scope === scope));
  const pages = ["/tong-quan", "/tong-quan?period=year", "/tai-khoan", "/tim-kiem", "/tim-kiem?q=TM", "/tim-kiem?q=0912"];
  if (canView("system") || has("system", "MANAGE")) pages.push("/he-thong?period=quarter", "/he-thong/phan-quyen");
  if (has("system", "MANAGE")) {
    pages.push("/he-thong/tai-khoan", "/he-thong/phan-quyen?role=SALES", "/he-thong/cau-hinh");
    const u = (await sb.from("profiles").select("id").limit(1)).data?.[0]?.id;
    if (u) pages.push(`/he-thong/tai-khoan/${u}`);
  }
  // Form tạo mới (có ô chọn tìm kiếm khách hàng / thang máy)
  if (has("sales", "CREATE")) pages.push("/kinh-doanh/co-hoi/moi", "/kinh-doanh/bao-gia/moi", "/kinh-doanh/hop-dong/moi");
  if (has("projects", "CREATE")) pages.push("/cong-trinh/moi");
  if (has("elevators", "CREATE")) pages.push("/thang-may/moi");
  if (has("finance", "CREATE")) pages.push("/cong-no/phai-thu/moi");
  if (has("system", "VIEW", "ALL") || has("system", "MANAGE")) pages.push("/he-thong/nhat-ky", "/he-thong/nhat-ky?period=month&op=UPDATE");
  // Báo cáo in / xuất Excel theo quyền EXPORT
  const REPORT_MODULE = { customers: "customers", contracts: "sales", sales_by_staff: "sales", work_orders: "maintenance", technician_performance: "maintenance", receivables: "finance", stock: "warehouse" };
  for (const [k, m] of Object.entries(REPORT_MODULE)) if (has(m, "EXPORT")) pages.push(`/in/bao-cao/${k}?period=year`, `/api/xuat/${k}?period=year`);
  if (has("warehouse", "VIEW")) {
    pages.push("/kho", "/kho?view=low", "/kho/phieu", "/kho/phieu?view=all");
    const it = await first("items");
    if (it) pages.push(`/kho/vat-tu/${it}`);
    const v = await first("stock_vouchers");
    if (v) pages.push(`/kho/phieu/${v}`, `/in/phieu-kho/${v}`);
    if (has("warehouse", "VIEW", "ALL")) pages.push("/kho/the-kho", "/in/bao-cao/stock_movements?period=month");
    if (has("warehouse", "CREATE")) pages.push("/kho/phieu/moi?kind=issue");
    if (has("warehouse", "UPDATE")) pages.push("/kho/phieu/moi?kind=receipt", "/kho/phieu/moi?kind=adjustment");
  }
  if (canView("customers")) {
    pages.push("/khach-hang", "/khach-hang?view=followup");
    const id = await first("customers");
    if (id) pages.push(`/khach-hang/${id}`);
  }
  if (canView("sales")) {
    pages.push("/kinh-doanh", "/kinh-doanh/pipeline", "/kinh-doanh/bao-gia", "/kinh-doanh/hop-dong");
    for (const [t, base] of [["opportunities", "/kinh-doanh/co-hoi"], ["quotations", "/kinh-doanh/bao-gia"], ["contracts", "/kinh-doanh/hop-dong"]]) {
      const id = await first(t);
      if (id) pages.push(`${base}/${id}`);
    }
    const q = await first("quotations");
    if (q) pages.push(`/in/bao-gia/${q}`);
  }
  if (canView("projects")) {
    pages.push("/cong-trinh");
    const id = await first("projects");
    if (id) pages.push(`/cong-trinh/${id}`);
  }
  if (canView("elevators")) {
    pages.push("/thang-may");
    const id = await first("elevators");
    if (id) pages.push(`/thang-may/${id}`, `/in/qr?ids=${id}`);
  }
  if (canView("maintenance")) {
    pages.push("/bao-tri", "/bao-tri?view=overdue", "/bao-tri/lich", "/bao-tri/su-co", "/bao-tri/su-co?all=1");
    const wo = await first("work_orders");
    if (wo) pages.push(`/bao-tri/${wo}`, `/in/phieu/${wo}`);
    const inc = await first("incidents");
    if (inc) pages.push(`/bao-tri/su-co/${inc}`);
    if (perms.some((p) => p.module === "maintenance" && p.action === "CREATE")) pages.push("/bao-tri/moi", "/bao-tri/su-co/moi");
  }
  if (canView("dispatch")) pages.push("/dieu-phoi");
  if (canView("finance")) {
    pages.push("/cong-no", "/cong-no/phai-thu", "/cong-no/phai-thu?view=overdue", "/cong-no/khach-hang");
    const r = await first("receivables");
    if (r) pages.push(`/cong-no/phai-thu/${r}`, `/in/thanh-toan/${r}`);
    if (perms.some((p) => p.module === "finance" && p.action === "VIEW" && p.scope === "ALL")) {
      pages.push("/cong-no/nha-cung-cap", "/cong-no/thu-chi");
      const pay = await first("payables");
      if (pay) pages.push(`/cong-no/phai-tra/${pay}`);
    }
  }
  for (const p of [...new Set(pages)]) await visit(cookie, p, "ok");
  for (const p of cfg.deny) await visit(cookie, p, "deny");
}

console.log(fail ? `\n${fail} lỗi\n` : "\nTất cả trang đều đạt\n");
process.exit(fail ? 1 : 0);
