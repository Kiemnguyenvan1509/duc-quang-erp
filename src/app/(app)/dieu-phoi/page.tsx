import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { Empty, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getStaff, staffOptions } from "@/features/common";
import { QuickAssign } from "@/features/service/quick-assign";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { PRIORITY, WORK_ORDER_TYPE } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Điều phối kỹ thuật" };

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const WEEKDAY = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default async function DispatchPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("dispatch");
  const p = user.permissions;
  const sp = await searchParams;
  const today = vnToday();
  const base = /^\d{4}-\d{2}-\d{2}$/.test(sp.w ?? "") ? sp.w! : today;
  const dow = (new Date(`${base}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(base, -dow);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const personal = p.dispatch?.VIEW === "OWN";
  const canAssign = can(p, "maintenance", "ASSIGN") || can(p, "dispatch", "ASSIGN");

  const supabase = await createClient();
  let weekQ = supabase
    .from("work_orders")
    .select("id, code, type, status, priority, title, planned_date, technician_id, elevator:elevators(code), customer:customers(name, address)")
    .is("deleted_at", null).neq("status", "cancelled")
    .gte("planned_date", days[0]).lte("planned_date", days[6]).order("priority", { ascending: false });
  if (personal) weekQ = weekQ.eq("technician_id", user.id);

  let overdueQ = supabase.from("work_orders").select("id, technician_id").is("deleted_at", null).lt("planned_date", today).in("status", ["new", "assigned", "in_progress"]);
  if (personal) overdueQ = overdueQ.eq("technician_id", user.id);

  const [staff, { data: week }, { data: unassigned, count: unassignedCount }, { data: overdue }] = await Promise.all([
    personal ? Promise.resolve([{ id: user.id, full_name: user.fullName }]) : getStaff(["TECHNICIAN", "TECHNICAL_MANAGER"]),
    weekQ,
    canAssign
      ? supabase.from("work_orders").select("id, code, type, priority, title, planned_date, elevator:elevators(code), customer:customers(name)", { count: "exact" })
          .is("deleted_at", null).eq("status", "new").order("priority", { ascending: false }).order("planned_date").limit(50)
      : Promise.resolve({ data: [], count: 0 }),
    overdueQ,
  ]);
  const techOptions = staffOptions(staff);
  const items = week ?? [];
  const overdueCount = overdue?.length ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title={personal ? "Lịch làm việc của tôi" : "Điều phối kỹ thuật"}
        description={personal ? "Công việc được giao trong tuần." : "Khối lượng việc của từng kỹ thuật viên theo tuần. Chọn kỹ thuật viên để giao việc chưa phân công."}
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/dieu-phoi?w=${addDays(monday, -7)}`} className={buttonClass("secondary", "sm")} aria-label="Tuần trước"><Icon name="chevron_left" /></Link>
            <span className="tnum text-[13px] font-medium w-44 text-center">{formatDate(days[0])} – {formatDate(days[6])}</span>
            <Link href={`/dieu-phoi?w=${addDays(monday, 7)}`} className={buttonClass("secondary", "sm")} aria-label="Tuần sau"><Icon name="chevron_right" /></Link>
            <Link href="/dieu-phoi" className={buttonClass("ghost", "sm")}>Tuần này</Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Việc trong tuần" value={items.length} unit="phiếu" icon="event_note" />
        <KpiCard label="Đã nghiệm thu" value={items.filter((w) => w.status === "approved").length} icon="verified" />
        <KpiCard label="Chưa phân công" value={canAssign ? (unassignedCount ?? 0) : "—"} icon="person_off" tone={unassignedCount ? "danger" : undefined} />
        <KpiCard label="Quá hạn (tất cả)" value={overdueCount} icon="schedule" tone={overdueCount ? "danger" : undefined} />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse">
            <thead>
              <tr className="bg-canvas border-b border-line text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">
                <th className="px-3 h-10 text-left w-44">Kỹ thuật viên</th>
                {days.map((d, i) => (
                  <th key={d} className={cn("px-2 h-10 text-left", d === today && "text-gold-dark")}>
                    {WEEKDAY[i]} <span className="tnum">{d.slice(8)}/{d.slice(5, 7)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => {
                const mine = items.filter((w) => w.technician_id === s.id);
                return (
                  <tr key={s.id} className="border-b border-line align-top">
                    <td className="px-3 py-2">
                      <div className="font-medium">{s.full_name}</div>
                      <div className="text-[12px] text-muted tnum">{mine.length} việc · {(overdue ?? []).filter((o) => o.technician_id === s.id).length} quá hạn</div>
                    </td>
                    {days.map((d) => (
                      <td key={d} className={cn("px-1.5 py-1.5 space-y-1 border-l border-line", d === today && "bg-gold/5")}>
                        {mine.filter((w) => w.planned_date === d).map((w) => (
                          <Link key={w.id} href={`/bao-tri/${w.id}`} title={`${w.code} · ${w.title}`}
                            className={cn("block rounded-sm border px-1.5 py-1 text-[11px] leading-4 hover:border-gold",
                              w.status === "approved" ? "bg-success/8 border-success/20" :
                              w.status === "completed" ? "bg-warning/8 border-warning/20" :
                              w.planned_date < today ? "bg-danger/8 border-danger/25" :
                              w.type === "emergency" ? "bg-danger/8 border-danger/25" : "bg-surface border-line")}>
                            <div className="flex items-center gap-1">
                              <span className="tnum font-semibold">{w.elevator?.code}</span>
                              {w.priority === "urgent" && <Icon name="priority_high" className="text-[12px] text-danger" />}
                            </div>
                            <div className="truncate text-muted">{w.customer?.name}</div>
                            <div className="truncate">{WORK_ORDER_TYPE[w.type].label}</div>
                          </Link>
                        ))}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {canAssign && (
        <Card>
          <CardHeader title="Việc chưa phân công" description="Ưu tiên khẩn và ngày sớm nhất lên đầu." />
          {unassigned?.length ? (
            <Table>
              <THead><Th>Phiếu</Th><Th>Thang / Khách hàng</Th><Th>Loại</Th><Th>Ngày</Th><Th className="w-56">Giao cho</Th></THead>
              <tbody>
                {unassigned.map((w) => (
                  <Tr key={w.id}>
                    <Td>
                      <Link href={`/bao-tri/${w.id}`} className="font-medium hover:underline">{w.title}</Link>
                      <div className="text-[12px] text-muted tnum">{w.code}</div>
                      {w.priority === "urgent" || w.priority === "high" ? <Badge tone={PRIORITY[w.priority].tone}>{PRIORITY[w.priority].label}</Badge> : null}
                    </Td>
                    <Td><span className="tnum font-medium">{w.elevator?.code}</span><div className="text-[12px] text-muted">{w.customer?.name}</div></Td>
                    <Td><Badge tone={WORK_ORDER_TYPE[w.type].tone}>{WORK_ORDER_TYPE[w.type].label}</Badge></Td>
                    <Td className={cn("tnum whitespace-nowrap", w.planned_date < today && "text-danger-ink font-semibold")}>{formatDate(w.planned_date)}</Td>
                    <Td><QuickAssign id={w.id} technicians={techOptions} /></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <Empty icon="task_alt">Mọi việc đã được phân công</Empty>}
        </Card>
      )}
    </div>
  );
}
