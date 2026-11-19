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
import { INCIDENT_SEVERITY, INCIDENT_STATUS, options } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Sự cố" };

export default async function IncidentsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("maintenance");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  let query = supabase
    .from("incidents")
    .select("id, code, severity, status, description, reported_at, reporter_name, source, elevator:elevators(code, location), customer:customers(name), wo:work_orders!incidents_work_order_id_fkey(id, code, status)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,description.ilike.%${q}%`);
  if (sp.status) query = query.eq("status", sp.status as "open");
  else if (!sp.all) query = query.in("status", ["open", "in_progress"]);
  if (sp.severity) query = query.eq("severity", sp.severity as "normal");
  const { data, count } = await query.order("reported_at", { ascending: false }).range(from, to);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <div>
          <h1 className="text-[20px] leading-7 font-semibold">Sự cố</h1>
          <p className="text-[12px] text-muted">{sp.all || sp.status ? "Tất cả sự cố" : "Đang mở và đang xử lý"}</p>
        </div>
        <div className="flex gap-2">
          <Link href={sp.all ? "/bao-tri/su-co" : "/bao-tri/su-co?all=1"} className={buttonClass("secondary")}>{sp.all ? "Chỉ sự cố đang mở" : "Xem cả đã xử lý"}</Link>
          {can(user.permissions, "maintenance", "EXPORT") && <ExportButtons report="incidents" />}
          {can(user.permissions, "maintenance", "CREATE") && (
            <Link href="/bao-tri/su-co/moi" className={buttonClass("primary")}><Icon name="report" className="text-[18px]" />Báo sự cố</Link>
          )}
        </div>
      </div>
      <FilterBar q={sp.q} placeholder="Tìm mã, mô tả sự cố…" filters={[
        { name: "severity", value: sp.severity, all: "Mọi mức độ", options: options(INCIDENT_SEVERITY) },
        { name: "status", value: sp.status, all: "Trạng thái (đang mở)", options: options(INCIDENT_STATUS) },
      ]}>
        {sp.all && <input type="hidden" name="all" value="1" />}
      </FilterBar>
      <Table>
        <THead><Th>Sự cố</Th><Th>Thang / Khách hàng</Th><Th>Mức độ</Th><Th>Báo lúc</Th><Th>Phiếu xử lý</Th><Th>Trạng thái</Th></THead>
        <tbody>
          {(data ?? []).map((i) => (
            <Tr key={i.id} className={i.severity === "trapped" && i.status !== "resolved" ? "bg-danger/5" : undefined}>
              <Td className="max-w-md"><CellLink href={`/bao-tri/su-co/${i.id}`} sub={`${i.code}${i.source === "qr" ? " · khách báo qua QR" : ""}${i.reporter_name ? ` · báo bởi ${i.reporter_name}` : ""}`}>{i.description}</CellLink></Td>
              <Td><span className="tnum font-medium">{i.elevator?.code}</span><div className="text-[12px] text-muted">{i.customer?.name}</div></Td>
              <Td><Badge tone={INCIDENT_SEVERITY[i.severity].tone}>{INCIDENT_SEVERITY[i.severity].label}</Badge></Td>
              <Td className="tnum whitespace-nowrap">{formatDateTime(i.reported_at)}</Td>
              <Td>{i.wo ? <Link className="tnum hover:underline" href={`/bao-tri/${i.wo.id}`}>{i.wo.code}</Link> : <span className="text-danger-ink text-[12px] font-semibold">Chưa điều phối</span>}</Td>
              <Td><Badge tone={INCIDENT_STATUS[i.status].tone}>{INCIDENT_STATUS[i.status].label}</Badge></Td>
            </Tr>
          ))}
          {!data?.length && <EmptyRow colSpan={6}>Không có sự cố</EmptyRow>}
        </tbody>
      </Table>
      <Pagination page={page} total={count ?? 0} basePath="/bao-tri/su-co" params={sp} />
    </Card>
  );
}
