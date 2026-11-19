import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, KpiCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar, LinkTabs } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { options, PRIORITY, WORK_ORDER_STATUS, WORK_ORDER_TYPE } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDate, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Bảo trì & Sửa chữa" };

const OPEN = ["new", "assigned", "in_progress"] as const;

export default async function WorkOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("maintenance");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const today = vnToday();
  const supabase = await createClient();

  let query = supabase
    .from("work_orders")
    .select("id, code, type, status, priority, title, planned_date, elevator:elevators(code, location), customer:customers(name), tech:profiles!work_orders_technician_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,title.ilike.%${q}%`);
  if (sp.type) query = query.eq("type", sp.type as "maintenance");
  if (sp.status) query = query.eq("status", sp.status as "new");
  if (sp.view === "today") query = query.eq("planned_date", today).in("status", [...OPEN]);
  if (sp.view === "overdue") query = query.lt("planned_date", today).in("status", [...OPEN]);
  if (sp.view === "review") query = query.eq("status", "completed");
  if (sp.view === "unassigned") query = query.eq("status", "new");
  if (sp.view === "upcoming") query = query.gte("planned_date", today).lte("planned_date", vnToday(7)).in("status", [...OPEN]);
  if (sp.mine) query = query.eq("technician_id", user.id);

  const ascending = ["today", "overdue", "upcoming", "unassigned"].includes(sp.view ?? "");
  const [{ data, count }, cToday, cOverdue, cReview, cIncidents] = await Promise.all([
    query.order("planned_date", { ascending }).order("priority", { ascending: false }).range(from, to),
    supabase.from("work_orders").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("planned_date", today).in("status", [...OPEN]),
    supabase.from("work_orders").select("id", { count: "exact", head: true }).is("deleted_at", null).lt("planned_date", today).in("status", [...OPEN]),
    supabase.from("work_orders").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("status", "completed"),
    supabase.from("incidents").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["open", "in_progress"]),
  ]);

  const views = [
    { key: "", label: "Tất cả" },
    { key: "today", label: "Hôm nay" },
    { key: "upcoming", label: "7 ngày tới" },
    { key: "overdue", label: "Quá hạn" },
    { key: "review", label: "Chờ duyệt biên bản" },
    { key: "unassigned", label: "Chưa giao" },
  ];
  const href = (key: string) => {
    const p = new URLSearchParams();
    if (key) p.set("view", key);
    if (sp.mine) p.set("mine", "1");
    const s = p.toString();
    return s ? `/bao-tri?${s}` : "/bao-tri";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">Bảo trì & Sửa chữa</h1>
          <p className="text-muted">Mọi phiếu đều gắn với hồ sơ thang máy.</p>
        </div>
        <div className="flex gap-2">
          {can(user.permissions, "maintenance", "EXPORT") && <ExportButtons report="work_orders" />}
          {can(user.permissions, "maintenance", "CREATE") && (
            <>
              <Link href="/bao-tri/su-co/moi" className={buttonClass("secondary")}><Icon name="report" className="text-[18px]" />Báo sự cố</Link>
              <Link href="/bao-tri/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Tạo phiếu</Link>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Việc hôm nay" value={cToday.count ?? 0} unit="phiếu" icon="today" />
        <KpiCard label="Quá hạn" value={cOverdue.count ?? 0} unit="phiếu" icon="schedule" tone={cOverdue.count ? "danger" : undefined} />
        <KpiCard label="Chờ duyệt biên bản" value={cReview.count ?? 0} unit="phiếu" icon="fact_check" />
        <KpiCard label="Sự cố đang xử lý" value={cIncidents.count ?? 0} icon="crisis_alert" tone={cIncidents.count ? "danger" : undefined} />
      </div>

      <Card>
        <div className="px-4 pt-2">
          <LinkTabs tabs={views.map((v) => ({ href: href(v.key), label: v.label }))} active={href(sp.view ?? "")} />
        </div>
        <FilterBar q={sp.q} placeholder="Tìm mã phiếu, nội dung…" filters={[
          { name: "type", value: sp.type, all: "Mọi loại phiếu", options: options(WORK_ORDER_TYPE) },
          { name: "status", value: sp.status, all: "Mọi trạng thái", options: options(WORK_ORDER_STATUS) },
        ]}>
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
            <input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} className="accent-gold" />
            Việc của tôi
          </label>
        </FilterBar>
        <Table>
          <THead><Th>Phiếu</Th><Th>Thang / Khách hàng</Th><Th>Loại</Th><Th>Ngày</Th><Th>Kỹ thuật viên</Th><Th>Trạng thái</Th></THead>
          <tbody>
            {(data ?? []).map((w) => {
              const overdue = w.planned_date < today && (OPEN as readonly string[]).includes(w.status);
              return (
                <Tr key={w.id}>
                  <Td>
                    <CellLink href={`/bao-tri/${w.id}`} sub={w.code}>{w.title}</CellLink>
                    {w.priority !== "normal" && w.priority !== "low" && <Badge tone={PRIORITY[w.priority].tone} className="mt-1">{PRIORITY[w.priority].label}</Badge>}
                  </Td>
                  <Td><span className="tnum font-medium">{w.elevator?.code}</span><div className="text-[12px] text-muted">{w.customer?.name}</div></Td>
                  <Td><Badge tone={WORK_ORDER_TYPE[w.type].tone}>{WORK_ORDER_TYPE[w.type].label}</Badge></Td>
                  <Td className={`tnum whitespace-nowrap ${overdue ? "text-danger-ink font-semibold" : ""}`}>{formatDate(w.planned_date)}{overdue && <div className="text-[11px]">Quá hạn</div>}</Td>
                  <Td className="whitespace-nowrap">{w.tech?.full_name ?? <span className="text-muted">Chưa giao</span>}</Td>
                  <Td><Badge tone={WORK_ORDER_STATUS[w.status].tone}>{WORK_ORDER_STATUS[w.status].label}</Badge></Td>
                </Tr>
              );
            })}
            {!data?.length && <EmptyRow colSpan={6}>Không có phiếu phù hợp</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={count ?? 0} basePath="/bao-tri" params={sp} />
      </Card>
    </div>
  );
}
