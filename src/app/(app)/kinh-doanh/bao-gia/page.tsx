import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { options, QUOTATION_STATUS } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Báo giá" };

export default async function QuotationsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("sales");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  let query = supabase
    .from("quotations")
    .select("id, code, title, status, total, valid_until, created_at, customer:customers(name), owner:profiles!quotations_owner_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,title.ilike.%${q}%`);
  if (sp.status) query = query.eq("status", sp.status as "draft");
  const { data, count } = await query.order("created_at", { ascending: false }).range(from, to);

  return (
    <Card>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h1 className="text-[20px] leading-7 font-semibold">Báo giá</h1>
        <div className="flex gap-2">
          {can(user.permissions, "sales", "EXPORT") && <ExportButtons report="quotations" params={{ period: "year" }} />}
          {can(user.permissions, "sales", "CREATE") && (
            <Link href="/kinh-doanh/bao-gia/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Tạo báo giá</Link>
          )}
        </div>
      </div>
      <FilterBar q={sp.q} placeholder="Tìm mã, tiêu đề báo giá…"
        filters={[{ name: "status", value: sp.status, all: "Mọi trạng thái", options: options(QUOTATION_STATUS) }]} />
      <Table>
        <THead><Th>Báo giá</Th><Th>Khách hàng</Th><Th>Phụ trách</Th><Th>Trạng thái</Th><Th>Hiệu lực đến</Th><Th className="text-right">Tổng tiền</Th></THead>
        <tbody>
          {(data ?? []).map((r) => (
            <Tr key={r.id}>
              <Td><CellLink href={`/kinh-doanh/bao-gia/${r.id}`} sub={`${r.code} · ${formatDate(r.created_at)}`}>{r.title}</CellLink></Td>
              <Td>{r.customer?.name}</Td>
              <Td className="whitespace-nowrap">{r.owner?.full_name}</Td>
              <Td><Badge tone={QUOTATION_STATUS[r.status].tone}>{QUOTATION_STATUS[r.status].label}</Badge></Td>
              <Td className="tnum">{formatDate(r.valid_until)}</Td>
              <Td className="text-right tnum font-medium">{formatVnd(r.total)}</Td>
            </Tr>
          ))}
          {!data?.length && <EmptyRow colSpan={6}>Chưa có báo giá</EmptyRow>}
        </tbody>
      </Table>
      <Pagination page={page} total={count ?? 0} basePath="/kinh-doanh/bao-gia" params={sp} />
    </Card>
  );
}
