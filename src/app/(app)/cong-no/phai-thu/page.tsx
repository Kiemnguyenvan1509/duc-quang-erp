import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar, LinkTabs } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { DEBT_STATUS, isOverdue, options, RECEIVABLE_SOURCE } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Khoản phải thu" };

export default async function ReceivablesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("finance");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const today = vnToday();
  const supabase = await createClient();

  let query = supabase
    .from("receivables")
    .select("id, code, description, amount, paid_amount, due_date, status, source, customer:customers!inner(id, name), collector:profiles!receivables_collector_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null)
    .is("customer.deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,description.ilike.%${q}%`);
  if (sp.customer) query = query.eq("customer_id", sp.customer);
  if (sp.source) query = query.eq("source", sp.source as "other");
  if (sp.mine) query = query.eq("collector_id", user.id);
  const view = sp.view ?? "open";
  if (view === "open") query = query.in("status", ["unpaid", "partial"]);
  if (view === "overdue") query = query.in("status", ["unpaid", "partial"]).lt("due_date", today);
  if (view === "paid") query = query.eq("status", "paid");
  const { data, count } = await query.order("due_date", { ascending: view !== "paid", nullsFirst: false }).range(from, to);

  const tabs = [["open", "Còn nợ"], ["overdue", "Quá hạn"], ["paid", "Đã thu đủ"], ["all", "Tất cả"]].map(([k, label]) => {
    const p = new URLSearchParams({ view: k, ...(sp.customer ? { customer: sp.customer } : {}), ...(sp.mine ? { mine: "1" } : {}) });
    return { key: k, href: `/cong-no/phai-thu?${p}`, label };
  });

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <h1 className="text-[20px] leading-7 font-semibold">Khoản phải thu</h1>
        <div className="flex gap-2">
          {can(user.permissions, "finance", "EXPORT") && <ExportButtons report="receivables" />}
          {can(user.permissions, "finance", "CREATE") && (
            <Link href="/cong-no/phai-thu/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Khoản thu khác</Link>
          )}
        </div>
      </div>
      <div className="px-4 pt-2"><LinkTabs tabs={tabs} active={tabs.find((t) => t.key === view)?.href ?? tabs[0].href} /></div>
      <FilterBar q={sp.q} placeholder="Tìm mã, nội dung khoản thu…" filters={[
        { name: "source", value: sp.source, all: "Mọi nguồn phát sinh", options: options(RECEIVABLE_SOURCE) },
      ]}>
        <input type="hidden" name="view" value={view} />
        {sp.customer && <input type="hidden" name="customer" value={sp.customer} />}
        <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
          <input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} className="accent-gold" />
          Tôi phụ trách thu
        </label>
      </FilterBar>
      <Table>
        <THead><Th>Khoản thu</Th><Th>Khách hàng</Th><Th>Nguồn</Th><Th>Đến hạn</Th><Th>Phụ trách thu</Th><Th className="text-right">Số tiền</Th><Th className="text-right">Còn nợ</Th><Th>Trạng thái</Th></THead>
        <tbody>
          {(data ?? []).map((r) => {
            const od = isOverdue(r, today);
            return (
              <Tr key={r.id}>
                <Td className="max-w-xs"><CellLink href={`/cong-no/phai-thu/${r.id}`} sub={r.code}>{r.description}</CellLink></Td>
                <Td>{r.customer?.name}</Td>
                <Td className="text-[12px] text-muted">{RECEIVABLE_SOURCE[r.source]}</Td>
                <Td className={`tnum whitespace-nowrap ${od ? "text-danger-ink font-semibold" : ""}`}>{formatDate(r.due_date)}{od && <div className="text-[11px]">Quá hạn</div>}</Td>
                <Td className="whitespace-nowrap">{r.collector?.full_name ?? "—"}</Td>
                <Td className="text-right tnum">{formatVnd(r.amount)}</Td>
                <Td className="text-right tnum font-semibold">{formatVnd(Number(r.amount) - Number(r.paid_amount))}</Td>
                <Td><Badge tone={od ? "danger" : DEBT_STATUS[r.status].tone}>{DEBT_STATUS[r.status].label}</Badge></Td>
              </Tr>
            );
          })}
          {!data?.length && <EmptyRow colSpan={8}>Không có khoản phải thu</EmptyRow>}
        </tbody>
      </Table>
      <Pagination page={page} total={count ?? 0} basePath="/cong-no/phai-thu" params={sp} />
    </Card>
  );
}
