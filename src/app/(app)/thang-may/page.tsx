import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, KpiCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { ELEVATOR_ORIGIN, ELEVATOR_STATUS, options } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDate, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Thang máy" };

export default async function ElevatorsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("elevators");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  const today = vnToday();

  let query = supabase
    .from("elevators")
    .select("id, code, brand, model, capacity_kg, floors, origin, status, location, warranty_until, maintenance_contract_id, customer:customers(name), tech:profiles!elevators_technician_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,brand.ilike.%${q}%,model.ilike.%${q}%,location.ilike.%${q}%,serial_no.ilike.%${q}%`);
  if (sp.origin) query = query.eq("origin", sp.origin as "ducquang");
  if (sp.status) query = query.eq("status", sp.status as "operating");
  if (sp.nocontract) query = query.is("maintenance_contract_id", null);

  const [{ data, count }, { data: all }] = await Promise.all([
    query.order("code").range(from, to),
    supabase.from("elevators").select("origin, status, maintenance_contract_id").is("deleted_at", null),
  ]);
  const stats = all ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Hồ sơ thang máy"
        description="Mỗi thang có mã riêng và lịch sử xuyên suốt, dù do Đức Quang lắp hay nhận bảo trì từ đơn vị khác."
        actions={<>
          {can(user.permissions, "elevators", "EXPORT") && <ExportButtons report="elevators" />}
          {can(user.permissions, "elevators", "CREATE") && (
            <Link href="/thang-may/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Thêm thang máy</Link>
          )}
        </>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Tổng số thang" value={stats.length} icon="elevator" />
        <KpiCard label="Đức Quang lắp đặt" value={stats.filter((e) => e.origin === "ducquang").length} icon="verified" />
        <KpiCard label="Nhận bảo trì ngoài" value={stats.filter((e) => e.origin === "takeover").length} icon="handshake" />
        <KpiCard label="Đang lỗi / tạm dừng" value={stats.filter((e) => e.status === "faulty" || e.status === "stopped").length} icon="warning"
          tone={stats.some((e) => e.status === "faulty") ? "danger" : undefined} />
      </div>
      <Card>
        <FilterBar q={sp.q} placeholder="Tìm mã thang, hãng, model, vị trí, số seri…" filters={[
          { name: "origin", value: sp.origin, all: "Mọi nguồn thiết bị", options: options(ELEVATOR_ORIGIN) },
          { name: "status", value: sp.status, all: "Mọi tình trạng", options: options(ELEVATOR_STATUS) },
        ]}>
          <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
            <input type="checkbox" name="nocontract" value="1" defaultChecked={!!sp.nocontract} className="accent-gold" />
            Chưa có HĐ bảo trì
          </label>
        </FilterBar>
        <Table>
          <THead><Th>Mã thang</Th><Th>Khách hàng</Th><Th>Thông số</Th><Th>Nguồn</Th><Th>Tình trạng</Th><Th>Bảo hành</Th><Th>Kỹ thuật</Th></THead>
          <tbody>
            {(data ?? []).map((e) => (
              <Tr key={e.id}>
                <Td><CellLink href={`/thang-may/${e.id}`} sub={[e.brand, e.model].filter(Boolean).join(" ") || undefined}>{e.code}</CellLink></Td>
                <Td>{e.customer?.name}{e.location && <div className="text-[12px] text-muted">{e.location}</div>}</Td>
                <Td className="tnum whitespace-nowrap">{[e.capacity_kg && `${e.capacity_kg} kg`, e.floors && `${e.floors} tầng`].filter(Boolean).join(" · ") || "—"}</Td>
                <Td><Badge tone={ELEVATOR_ORIGIN[e.origin].tone}>{ELEVATOR_ORIGIN[e.origin].label}</Badge></Td>
                <Td><Badge tone={ELEVATOR_STATUS[e.status].tone}>{ELEVATOR_STATUS[e.status].label}</Badge></Td>
                <Td className="tnum whitespace-nowrap">
                  {e.warranty_until ? (e.warranty_until >= today ? formatDate(e.warranty_until) : <span className="text-muted">Hết hạn</span>) : "—"}
                </Td>
                <Td className="whitespace-nowrap">{e.tech?.full_name ?? <span className="text-muted">Chưa giao</span>}</Td>
              </Tr>
            ))}
            {!data?.length && <EmptyRow colSpan={7}>Chưa có hồ sơ thang máy</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={count ?? 0} basePath="/thang-may" params={sp} />
      </Card>
    </div>
  );
}
