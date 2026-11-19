import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar, LinkTabs } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { ExportButtons } from "@/features/reports/export-buttons";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { options, STOCK_VOUCHER_KIND, STOCK_VOUCHER_STATUS } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Phiếu kho" };

type Kind = "receipt" | "issue" | "adjustment";
type Status = "draft" | "pending_approval" | "approved" | "rejected" | "cancelled";

export default async function VouchersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("warehouse");
  const p = user.permissions;
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  let query = supabase.from("stock_vouchers")
    .select("id, code, kind, status, voucher_date, reason, supplier:suppliers(name), work_order:work_orders(id, code), requester:profiles!stock_vouchers_requested_by_fkey(full_name), lines:stock_voucher_lines(count)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,reason.ilike.%${q}%`);
  if (sp.kind) query = query.eq("kind", sp.kind as Kind);
  const view = sp.view ?? (can(p, "warehouse", "APPROVE") ? "pending" : "all");
  if (view === "pending") query = query.eq("status", "pending_approval");
  if (view === "draft") query = query.in("status", ["draft", "rejected"]);
  if (view === "posted") query = query.eq("status", "approved");
  if (view === "all" && sp.status) query = query.eq("status", sp.status as Status);
  const { data, count } = await query.order("created_at", { ascending: false }).range(from, to);

  const tabs = [["pending", "Chờ duyệt"], ["draft", "Nháp / bị từ chối"], ["posted", "Đã ghi sổ"], ["all", "Tất cả"]].map(([k, label]) => ({
    key: k, href: `/kho/phieu?view=${k}${sp.kind ? `&kind=${sp.kind}` : ""}`, label,
  }));
  const isKeeper = can(p, "warehouse", "UPDATE");

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <h1 className="text-[20px] leading-7 font-semibold">Phiếu kho</h1>
        <div className="flex flex-wrap gap-2">
          {can(p, "warehouse", "EXPORT") && p.warehouse?.VIEW === "ALL" && <ExportButtons report="stock_movements" />}
          {isKeeper && <Link href="/kho/phieu/moi?kind=receipt" className={buttonClass("secondary")}><Icon name="move_to_inbox" className="text-[18px]" />Nhập kho</Link>}
          {can(p, "warehouse", "CREATE") && <Link href="/kho/phieu/moi?kind=issue" className={buttonClass(isKeeper ? "secondary" : "primary")}><Icon name="outbox" className="text-[18px]" />{isKeeper ? "Xuất kho" : "Đề nghị xuất kho"}</Link>}
          {isKeeper && <Link href="/kho/phieu/moi?kind=adjustment" className={buttonClass("secondary")}><Icon name="fact_check" className="text-[18px]" />Kiểm kê</Link>}
        </div>
      </div>
      <div className="px-4 pt-2"><LinkTabs tabs={tabs} active={tabs.find((t) => t.key === view)?.href ?? tabs[3].href} /></div>
      <FilterBar q={sp.q} placeholder="Tìm số phiếu, lý do…" filters={[
        { name: "kind", value: sp.kind, all: "Mọi loại phiếu", options: Object.entries(STOCK_VOUCHER_KIND).map(([value, v]) => ({ value, label: v.label })) },
        ...(view === "all" ? [{ name: "status", value: sp.status, all: "Mọi trạng thái", options: options(STOCK_VOUCHER_STATUS) }] : []),
      ]}>
        <input type="hidden" name="view" value={view} />
      </FilterBar>
      <Table>
        <THead><Th>Số phiếu</Th><Th>Loại</Th><Th>Ngày</Th><Th>Lý do / đối tượng</Th><Th>Người đề nghị</Th><Th className="text-right">Dòng</Th><Th>Trạng thái</Th></THead>
        <tbody>
          {(data ?? []).map((v) => (
            <Tr key={v.id}>
              <Td><CellLink href={`/kho/phieu/${v.id}`}>{v.code}</CellLink></Td>
              <Td className="whitespace-nowrap"><Icon name={STOCK_VOUCHER_KIND[v.kind].icon} className="text-[16px] align-middle text-muted mr-1" />{STOCK_VOUCHER_KIND[v.kind].short}</Td>
              <Td className="tnum">{formatDate(v.voucher_date)}</Td>
              <Td className="max-w-sm">
                <div className="truncate">{v.reason ?? "—"}</div>
                <div className="text-[12px] text-muted">
                  {v.supplier?.name}
                  {v.work_order && <Link href={`/bao-tri/${v.work_order.id}`} className="hover:underline">Phiếu việc {v.work_order.code}</Link>}
                </div>
              </Td>
              <Td className="whitespace-nowrap">{v.requester?.full_name ?? "—"}</Td>
              <Td className="text-right tnum">{v.lines?.[0]?.count ?? 0}</Td>
              <Td><Badge tone={STOCK_VOUCHER_STATUS[v.status].tone}>{STOCK_VOUCHER_STATUS[v.status].label}</Badge></Td>
            </Tr>
          ))}
          {!data?.length && <EmptyRow colSpan={7}>Không có phiếu</EmptyRow>}
        </tbody>
      </Table>
      <Pagination page={page} total={count ?? 0} basePath="/kho/phieu" params={sp} />
    </Card>
  );
}
