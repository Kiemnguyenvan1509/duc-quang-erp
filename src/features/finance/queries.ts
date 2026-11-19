import "server-only";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";

export type Aging = { current: number; d30: number; d60: number; d90: number; over90: number };

/** Khoản phải thu còn mở (RLS tự giới hạn theo phạm vi người xem). */
export async function getOpenReceivables() {
  const supabase = await createClient();
  return fetchAll((a, b) => supabase
    .from("receivables")
    .select("id, code, description, amount, paid_amount, due_date, status, source, customer_id, collector_id, customer:customers!inner(id, name, code), collector:profiles!receivables_collector_id_fkey(full_name)")
    .is("deleted_at", null)
    .is("customer.deleted_at", null)
    .in("status", ["unpaid", "partial"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("id")
    .range(a, b));
}

export function remain(r: { amount: number | string; paid_amount: number | string }) {
  return Number(r.amount) - Number(r.paid_amount);
}

/** Phân nhóm tuổi nợ theo số ngày quá hạn. */
export function aging(rows: { amount: number | string; paid_amount: number | string; due_date: string | null }[], today: string): Aging {
  const a: Aging = { current: 0, d30: 0, d60: 0, d90: 0, over90: 0 };
  const t = Date.parse(today);
  for (const r of rows) {
    const left = remain(r);
    if (!r.due_date || r.due_date >= today) { a.current += left; continue; }
    const days = Math.round((t - Date.parse(r.due_date)) / 86400000);
    if (days <= 30) a.d30 += left;
    else if (days <= 60) a.d60 += left;
    else if (days <= 90) a.d90 += left;
    else a.over90 += left;
  }
  return a;
}
