import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CONTRACT_STATUS, CONTRACT_TYPE, CUSTOMER_KIND, CUSTOMER_SOURCE, DEBT_STATUS, ELEVATOR_STATUS, EXPENSE_CATEGORY,
  INCIDENT_SEVERITY, INCIDENT_STATUS, PAYMENT_METHOD, QUOTATION_STATUS, RECEIVABLE_SOURCE, STOCK_VOUCHER_KIND,
  VOUCHER_STATUS, WORK_ORDER_STATUS, WORK_ORDER_TYPE,
} from "@/lib/labels";
import { fetchAll } from "@/lib/fetch-all";
import { vnDayEnd, vnDayStart, vnToday } from "@/lib/utils";
import type { Database } from "@/types/database";
import type { ReportKey } from "./keys";

type DB = SupabaseClient<Database>;
export type ColType = "text" | "money" | "qty" | "int" | "date" | "datetime" | "percent";
export interface Column { key: string; label: string; type?: ColType; width?: number; total?: boolean }
export type Row = Record<string, string | number | null | undefined>;
export interface Range { from: string; to: string }
interface ReportDef { columns: Column[]; fetch: (db: DB, range: Range) => Promise<Row[]> }

const tsFrom = (r: Range) => vnDayStart(r.from).toISOString();
const tsTo = (r: Range) => vnDayEnd(r.to).toISOString();

export const REPORTS: Record<ReportKey, ReportDef> = {
  customers: {
    columns: [
      { key: "code", label: "Mã KH", width: 10 }, { key: "name", label: "Tên khách hàng", width: 32 },
      { key: "kind", label: "Loại", width: 14 }, { key: "phone", label: "Điện thoại", width: 14 },
      { key: "contact", label: "Người liên hệ", width: 20 }, { key: "address", label: "Địa chỉ", width: 36 },
      { key: "source", label: "Nguồn", width: 14 }, { key: "owner", label: "Phụ trách", width: 20 },
      { key: "last_activity", label: "Chăm sóc gần nhất", type: "datetime" }, { key: "created_at", label: "Ngày tạo", type: "date" },
    ],
    fetch: async (db) => (await fetchAll((a, b) => db.from("customers")
      .select("code, name, kind, phone, contact_name, address, source, last_activity_at, created_at, owner:profiles!customers_owner_id_fkey(full_name)")
      .is("deleted_at", null).order("name").range(a, b)))
      .map((c) => ({ code: c.code, name: c.name, kind: CUSTOMER_KIND[c.kind], phone: c.phone, contact: c.contact_name, address: c.address,
        source: CUSTOMER_SOURCE[c.source].label, owner: c.owner?.full_name, last_activity: c.last_activity_at, created_at: c.created_at })),
  },

  quotations: {
    columns: [
      { key: "code", label: "Số báo giá", width: 12 }, { key: "title", label: "Nội dung", width: 36 }, { key: "customer", label: "Khách hàng", width: 28 },
      { key: "owner", label: "Người lập", width: 20 }, { key: "status", label: "Trạng thái", width: 16 },
      { key: "total", label: "Tổng tiền", type: "money", total: true }, { key: "created_at", label: "Ngày lập", type: "date" }, { key: "approved_at", label: "Ngày duyệt", type: "date" },
    ],
    fetch: async (db, r) => (await fetchAll((a, b) => db.from("quotations")
      .select("code, title, status, total, created_at, approved_at, customer:customers(name), owner:profiles!quotations_owner_id_fkey(full_name)")
      .is("deleted_at", null).gte("created_at", tsFrom(r)).lte("created_at", tsTo(r)).order("created_at").range(a, b)))
      .map((q) => ({ code: q.code, title: q.title, customer: q.customer?.name, owner: q.owner?.full_name, status: QUOTATION_STATUS[q.status].label,
        total: Number(q.total), created_at: q.created_at, approved_at: q.approved_at })),
  },

  contracts: {
    columns: [
      { key: "code", label: "Số HĐ", width: 12 }, { key: "title", label: "Tên hợp đồng", width: 36 }, { key: "type", label: "Loại", width: 12 },
      { key: "customer", label: "Khách hàng", width: 28 }, { key: "owner", label: "Phụ trách", width: 20 }, { key: "status", label: "Trạng thái", width: 16 },
      { key: "value", label: "Giá trị", type: "money", total: true }, { key: "signed_date", label: "Ngày ký", type: "date" },
      { key: "start_date", label: "Hiệu lực từ", type: "date" }, { key: "end_date", label: "Đến", type: "date" },
    ],
    fetch: async (db, r) => (await fetchAll((a, b) => db.from("contracts")
      .select("code, title, contract_type, status, value, signed_date, start_date, end_date, customer:customers(name), owner:profiles!contracts_owner_id_fkey(full_name)")
      .is("deleted_at", null).gte("signed_date", r.from).lte("signed_date", r.to).order("signed_date").range(a, b)))
      .map((c) => ({ code: c.code, title: c.title, type: CONTRACT_TYPE[c.contract_type], customer: c.customer?.name, owner: c.owner?.full_name,
        status: CONTRACT_STATUS[c.status].label, value: Number(c.value), signed_date: c.signed_date, start_date: c.start_date, end_date: c.end_date })),
  },

  sales_by_staff: {
    columns: [
      { key: "name", label: "Nhân viên", width: 26 }, { key: "count", label: "Số HĐ", type: "int", total: true },
      { key: "value", label: "Giá trị HĐ ký", type: "money", total: true }, { key: "target", label: "Chỉ tiêu", type: "money", total: true },
      { key: "rate", label: "Đạt (%)", type: "percent" },
    ],
    fetch: async (db, r) => {
      const [contracts, targets] = await Promise.all([
        fetchAll((a, b) => db.from("contracts").select("value, owner_id, owner:profiles!contracts_owner_id_fkey(full_name)")
          .is("deleted_at", null).in("status", ["approved", "active", "completed"]).gte("signed_date", r.from).lte("signed_date", r.to).order("id").range(a, b)),
        fetchAll((a, b) => db.from("sales_targets").select("user_id, target_amount, user:profiles(full_name)")
          .gte("month", `${r.from.slice(0, 7)}-01`).lte("month", r.to).order("id").range(a, b)),
      ]);
      const map = new Map<string, { name: string; count: number; value: number; target: number }>();
      const get = (id: string, name?: string | null) => {
        if (!map.has(id)) map.set(id, { name: name ?? "—", count: 0, value: 0, target: 0 });
        return map.get(id)!;
      };
      for (const c of contracts) if (c.owner_id) { const s = get(c.owner_id, c.owner?.full_name); s.count++; s.value += Number(c.value); }
      for (const t of targets) get(t.user_id, t.user?.full_name).target += Number(t.target_amount);
      return [...map.values()].sort((x, y) => y.value - x.value)
        .map((s) => ({ ...s, rate: s.target > 0 ? s.value / s.target : null }));
    },
  },

  elevators: {
    columns: [
      { key: "code", label: "Mã thang", width: 10 }, { key: "customer", label: "Khách hàng", width: 28 }, { key: "location", label: "Vị trí", width: 20 },
      { key: "brand", label: "Hãng / model", width: 20 }, { key: "spec", label: "Tải / tầng", width: 14 }, { key: "status", label: "Tình trạng", width: 14 },
      { key: "contract", label: "HĐ bảo trì", width: 12 }, { key: "technician", label: "KTV phụ trách", width: 20 },
      { key: "handover", label: "Bàn giao", type: "date" }, { key: "warranty", label: "Bảo hành đến", type: "date" },
    ],
    fetch: async (db) => (await fetchAll((a, b) => db.from("elevators")
      .select("code, location, brand, model, capacity_kg, floors, status, handover_date, warranty_until, customer:customers(name), contract:contracts!elevators_maintenance_contract_id_fkey(code), tech:profiles!elevators_technician_id_fkey(full_name)")
      .is("deleted_at", null).order("code").range(a, b)))
      .map((e) => ({ code: e.code, customer: e.customer?.name, location: e.location, brand: [e.brand, e.model].filter(Boolean).join(" "),
        spec: [e.capacity_kg && `${e.capacity_kg} kg`, e.floors && `${e.floors} tầng`].filter(Boolean).join(" · "),
        status: ELEVATOR_STATUS[e.status].label, contract: e.contract?.code, technician: e.tech?.full_name, handover: e.handover_date, warranty: e.warranty_until })),
  },

  work_orders: {
    columns: [
      { key: "code", label: "Số phiếu", width: 12 }, { key: "type", label: "Loại", width: 16 }, { key: "title", label: "Nội dung", width: 30 },
      { key: "elevator", label: "Thang", width: 10 }, { key: "customer", label: "Khách hàng", width: 26 }, { key: "technician", label: "KTV", width: 20 },
      { key: "status", label: "Trạng thái", width: 16 }, { key: "planned", label: "Ngày KH", type: "date" },
      { key: "completed", label: "Hoàn thành", type: "datetime" }, { key: "approved", label: "Nghiệm thu", type: "datetime" },
    ],
    fetch: async (db, r) => (await fetchAll((a, b) => db.from("work_orders")
      .select("code, type, title, status, planned_date, completed_at, approved_at, elevator:elevators(code), customer:customers(name), tech:profiles!work_orders_technician_id_fkey(full_name)")
      .is("deleted_at", null).gte("planned_date", r.from).lte("planned_date", r.to).order("planned_date").range(a, b)))
      .map((w) => ({ code: w.code, type: WORK_ORDER_TYPE[w.type].label, title: w.title, elevator: w.elevator?.code, customer: w.customer?.name,
        technician: w.tech?.full_name, status: WORK_ORDER_STATUS[w.status].label, planned: w.planned_date, completed: w.completed_at, approved: w.approved_at })),
  },

  technician_performance: {
    columns: [
      { key: "name", label: "Kỹ thuật viên", width: 26 }, { key: "total", label: "Tổng phiếu", type: "int", total: true },
      { key: "done", label: "Đã hoàn thành", type: "int", total: true }, { key: "open", label: "Đang làm / chờ", type: "int", total: true },
      { key: "overdue", label: "Quá hạn", type: "int", total: true }, { key: "rate", label: "Tỷ lệ hoàn thành", type: "percent" },
    ],
    fetch: async (db, r) => {
      const today = vnToday();
      const rows = await fetchAll((a, b) => db.from("work_orders").select("status, planned_date, technician_id, tech:profiles!work_orders_technician_id_fkey(full_name)")
        .is("deleted_at", null).neq("status", "cancelled").gte("planned_date", r.from).lte("planned_date", r.to).order("id").range(a, b));
      const map = new Map<string, { name: string; total: number; done: number; open: number; overdue: number }>();
      for (const w of rows) {
        const id = w.technician_id ?? "none";
        if (!map.has(id)) map.set(id, { name: w.tech?.full_name ?? "(Chưa giao)", total: 0, done: 0, open: 0, overdue: 0 });
        const s = map.get(id)!;
        s.total++;
        if (w.status === "completed" || w.status === "approved") s.done++;
        else { s.open++; if (w.planned_date < today) s.overdue++; }
      }
      return [...map.values()].sort((x, y) => y.done - x.done).map((s) => ({ ...s, rate: s.total ? s.done / s.total : null }));
    },
  },

  incidents: {
    columns: [
      { key: "code", label: "Mã sự cố", width: 12 }, { key: "severity", label: "Mức độ", width: 12 }, { key: "status", label: "Trạng thái", width: 12 },
      { key: "elevator", label: "Thang", width: 10 }, { key: "customer", label: "Khách hàng", width: 26 }, { key: "description", label: "Mô tả", width: 40 },
      { key: "reported", label: "Báo lúc", type: "datetime" }, { key: "resolved", label: "Xử lý xong", type: "datetime" }, { key: "hours", label: "Số giờ xử lý", type: "qty" },
    ],
    fetch: async (db, r) => (await fetchAll((a, b) => db.from("incidents")
      .select("code, severity, status, description, reported_at, resolved_at, elevator:elevators(code), customer:customers(name)")
      .is("deleted_at", null).gte("reported_at", tsFrom(r)).lte("reported_at", tsTo(r)).order("reported_at").range(a, b)))
      .map((i) => ({ code: i.code, severity: INCIDENT_SEVERITY[i.severity].label, status: INCIDENT_STATUS[i.status].label, elevator: i.elevator?.code,
        customer: i.customer?.name, description: i.description, reported: i.reported_at, resolved: i.resolved_at,
        hours: i.resolved_at ? Math.round((new Date(i.resolved_at).getTime() - new Date(i.reported_at).getTime()) / 36e5 * 10) / 10 : null })),
  },

  receivables: {
    columns: [
      { key: "code", label: "Mã", width: 12 }, { key: "customer", label: "Khách hàng", width: 28 }, { key: "description", label: "Nội dung", width: 34 },
      { key: "source", label: "Nguồn", width: 22 }, { key: "amount", label: "Số tiền", type: "money", total: true }, { key: "paid", label: "Đã thu", type: "money", total: true },
      { key: "remain", label: "Còn nợ", type: "money", total: true }, { key: "due", label: "Đến hạn", type: "date" }, { key: "overdue_days", label: "Quá hạn (ngày)", type: "int" },
      { key: "status", label: "Trạng thái", width: 18 }, { key: "collector", label: "Phụ trách thu", width: 20 },
    ],
    fetch: async (db) => {
      const today = vnToday();
      return (await fetchAll((a, b) => db.from("receivables")
        .select("code, description, source, amount, paid_amount, due_date, status, customer:customers!inner(name), collector:profiles!receivables_collector_id_fkey(full_name)")
        .is("deleted_at", null).is("customer.deleted_at", null).neq("status", "cancelled").order("due_date", { nullsFirst: false }).range(a, b)))
        .map((x) => {
          const remain = Number(x.amount) - Number(x.paid_amount);
          const od = remain > 0 && x.due_date && x.due_date < today ? Math.round((Date.parse(today) - Date.parse(x.due_date)) / 864e5) : null;
          return { code: x.code, customer: x.customer?.name, description: x.description, source: RECEIVABLE_SOURCE[x.source], amount: Number(x.amount),
            paid: Number(x.paid_amount), remain, due: x.due_date, overdue_days: od, status: DEBT_STATUS[x.status].label, collector: x.collector?.full_name };
        });
    },
  },

  cashbook: {
    columns: [
      { key: "date", label: "Ngày", type: "date" }, { key: "code", label: "Số phiếu", width: 12 }, { key: "kind", label: "Loại", width: 8 },
      { key: "who", label: "Đối tượng", width: 28 }, { key: "detail", label: "Nội dung", width: 34 }, { key: "method", label: "Hình thức", width: 14 },
      { key: "in", label: "Thu", type: "money", total: true }, { key: "out", label: "Chi", type: "money", total: true },
      { key: "status", label: "Trạng thái", width: 14 }, { key: "reconciled", label: "Đối soát", width: 10 },
    ],
    fetch: async (db, r) => {
      const [receipts, payments] = await Promise.all([
        fetchAll((a, b) => db.from("receipts").select("code, amount, method, received_date, status, reference, reconciled_at, payer_name, customer:customers(name), receivable:receivables(description)")
          .gte("received_date", r.from).lte("received_date", r.to).order("id").range(a, b)),
        fetchAll((a, b) => db.from("payments").select("code, amount, method, paid_date, status, reference, reconciled_at, payee_name, category, supplier:suppliers(name)")
          .gte("paid_date", r.from).lte("paid_date", r.to).order("id").range(a, b)),
      ]);
      const ok = (s: string) => s === "confirmed";
      return [
        ...receipts.map((x) => ({ date: x.received_date, code: x.code, kind: "Thu", who: x.customer?.name ?? x.payer_name, detail: x.receivable?.description ?? x.reference,
          method: PAYMENT_METHOD[x.method], in: ok(x.status) ? Number(x.amount) : null, out: null, status: VOUCHER_STATUS[x.status].label, reconciled: x.reconciled_at ? "✓" : "" })),
        ...payments.map((x) => ({ date: x.paid_date, code: x.code, kind: "Chi", who: x.supplier?.name ?? x.payee_name, detail: EXPENSE_CATEGORY[x.category] + (x.reference ? ` · ${x.reference}` : ""),
          method: PAYMENT_METHOD[x.method], in: null, out: ok(x.status) ? Number(x.amount) : null, status: VOUCHER_STATUS[x.status].label, reconciled: x.reconciled_at ? "✓" : "" })),
      ].sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code));
    },
  },

  stock: {
    columns: [
      { key: "code", label: "Mã VT", width: 10 }, { key: "name", label: "Tên vật tư", width: 32 }, { key: "category", label: "Nhóm", width: 14 },
      { key: "spec", label: "Quy cách", width: 18 }, { key: "unit", label: "ĐVT", width: 8 }, { key: "on_hand", label: "Tồn", type: "qty" },
      { key: "min_stock", label: "Định mức", type: "qty" }, { key: "unit_cost", label: "Đơn giá", type: "money" },
      { key: "value", label: "Giá trị tồn", type: "money", total: true }, { key: "location", label: "Vị trí", width: 10 }, { key: "warn", label: "Cảnh báo", width: 14 },
    ],
    fetch: async (db) => (await fetchAll((a, b) => db.from("items").select("code, name, category, spec, unit, on_hand, min_stock, unit_cost, location")
      .is("deleted_at", null).order("name").range(a, b)))
      .map((i) => ({ ...i, on_hand: Number(i.on_hand), min_stock: Number(i.min_stock), unit_cost: Number(i.unit_cost), value: Number(i.on_hand) * Number(i.unit_cost),
        warn: Number(i.on_hand) <= 0 ? "Hết hàng" : Number(i.min_stock) > 0 && Number(i.on_hand) < Number(i.min_stock) ? "Dưới định mức" : "" })),
  },

  stock_movements: {
    columns: [
      { key: "moved_at", label: "Thời gian", type: "datetime" }, { key: "voucher", label: "Số phiếu", width: 12 }, { key: "kind", label: "Loại", width: 10 },
      { key: "item_code", label: "Mã VT", width: 10 }, { key: "item", label: "Vật tư", width: 30 }, { key: "unit", label: "ĐVT", width: 8 },
      { key: "in", label: "Nhập", type: "qty" }, { key: "out", label: "Xuất", type: "qty" }, { key: "balance", label: "Tồn sau", type: "qty" }, { key: "reason", label: "Diễn giải", width: 34 },
    ],
    fetch: async (db, r) => (await fetchAll((a, b) => db.from("stock_movements")
      .select("delta, balance_after, moved_at, item:items(code, name, unit), voucher:stock_vouchers(code, kind, reason)")
      .gte("moved_at", tsFrom(r)).lte("moved_at", tsTo(r)).order("moved_at").range(a, b)))
      .map((m) => ({ moved_at: m.moved_at, voucher: m.voucher?.code, kind: m.voucher ? STOCK_VOUCHER_KIND[m.voucher.kind].short : "",
        item_code: m.item?.code, item: m.item?.name, unit: m.item?.unit, in: Number(m.delta) > 0 ? Number(m.delta) : null,
        out: Number(m.delta) < 0 ? -Number(m.delta) : null, balance: Number(m.balance_after), reason: m.voucher?.reason })),
  },
};

/** Dòng tổng cộng cho các cột đánh dấu total. */
export function totalsRow(columns: Column[], rows: Row[]): Row | null {
  if (!columns.some((c) => c.total)) return null;
  const labelCol = columns.find((c) => !c.type || c.type === "text") ?? columns[0];
  const out: Row = { [labelCol.key]: "Tổng cộng" };
  for (const c of columns) if (c.total) out[c.key] = rows.reduce((s, r) => s + (Number(r[c.key]) || 0), 0);
  return out;
}
