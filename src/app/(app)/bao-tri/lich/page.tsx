import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { cn, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Lịch bảo trì" };

const pad = (n: number) => String(n).padStart(2, "0");

export default async function MaintenanceCalendar({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("maintenance");
  const sp = await searchParams;
  const today = vnToday();
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Thứ 2 = 0
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;

  const supabase = await createClient();
  let q = supabase
    .from("work_orders")
    .select("id, code, type, status, planned_date, elevator:elevators(code), customer:customers(name), tech:profiles!work_orders_technician_id_fkey(full_name)")
    .is("deleted_at", null).neq("status", "cancelled")
    .gte("planned_date", `${month}-01`).lte("planned_date", `${month}-${pad(daysInMonth)}`)
    .order("planned_date");
  if (sp.type === "maintenance") q = q.eq("type", "maintenance");
  if (sp.mine) q = q.eq("technician_id", user.id);
  const { data } = await q;

  const byDay = new Map<string, NonNullable<typeof data>>();
  for (const w of data ?? []) byDay.set(w.planned_date, [...(byDay.get(w.planned_date) ?? []), w]);
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${pad(i + 1)}`)];
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ m: month, ...(sp.type ? { type: sp.type } : {}), ...(sp.mine ? { mine: "1" } : {}), ...extra });
    return `/bao-tri/lich?${p}`;
  };
  const toggle = (key: "type" | "mine", value: string) => {
    const p = new URLSearchParams({ m: month });
    if (sp.type && key !== "type") p.set("type", sp.type);
    if (sp.mine && key !== "mine") p.set("mine", "1");
    if (!sp[key]) p.set(key, value);
    return `/bao-tri/lich?${p}`;
  };

  const tone = (w: { status: string; planned_date: string }) =>
    w.status === "approved" ? "bg-success/10 text-success-ink border-success/20"
    : w.status === "completed" ? "bg-warning/10 text-warning-ink border-warning/20"
    : w.planned_date < today ? "bg-danger/10 text-danger-ink border-danger/25"
    : w.status === "new" ? "bg-canvas text-neutral-ink border-line"
    : "bg-gold/12 text-gold-ink border-gold/30";

  return (
    <Card>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 border-b border-line">
        <div className="flex items-center gap-2">
          <Link href={qs({ m: prev })} className={buttonClass("secondary", "sm")} aria-label="Tháng trước"><Icon name="chevron_left" /></Link>
          <h1 className="text-[20px] font-semibold w-44 text-center">Tháng {m}/{y}</h1>
          <Link href={qs({ m: next })} className={buttonClass("secondary", "sm")} aria-label="Tháng sau"><Icon name="chevron_right" /></Link>
          <Link href={qs({ m: today.slice(0, 7) })} className={buttonClass("ghost", "sm")}>Hôm nay</Link>
        </div>
        <div className="flex flex-wrap gap-2 text-[12px]">
          <Link href={toggle("type", "maintenance")} className={buttonClass(sp.type ? "primary" : "secondary", "sm")}>Chỉ bảo trì định kỳ</Link>
          <Link href={toggle("mine", "1")} className={buttonClass(sp.mine ? "primary" : "secondary", "sm")}>Lịch của tôi</Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 px-4 py-2 text-[11px] text-muted border-b border-line">
        <Legend cls="bg-gold/12 border-gold/30" label="Đã giao" />
        <Legend cls="bg-canvas border-line" label="Chưa giao" />
        <Legend cls="bg-danger/10 border-danger/25" label="Quá hạn" />
        <Legend cls="bg-warning/10 border-warning/20" label="Chờ duyệt" />
        <Legend cls="bg-success/10 border-success/20" label="Đã nghiệm thu" />
      </div>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-7 min-w-[840px]">
          {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
            <div key={d} className="px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-muted bg-canvas border-b border-line">{d}</div>
          ))}
          {cells.map((day, i) => (
            <div key={i} className={cn("min-h-28 border-b border-r border-line p-1.5 space-y-1", !day && "bg-surface-low/50", day === today && "bg-gold/5")}>
              {day && (
                <>
                  <div className={cn("tnum text-[12px] font-semibold", day === today ? "text-gold-dark" : "text-muted")}>{Number(day.slice(8))}</div>
                  {(byDay.get(day) ?? []).slice(0, 5).map((w) => (
                    <Link key={w.id} href={`/bao-tri/${w.id}`} title={`${w.code} · ${w.customer?.name ?? ""} · ${w.tech?.full_name ?? "Chưa giao"}`}
                      className={cn("block text-[11px] leading-4 px-1.5 py-0.5 rounded-sm border truncate hover:brightness-95", tone(w))}>
                      <span className="tnum font-semibold">{w.elevator?.code}</span> {w.customer?.name}
                    </Link>
                  ))}
                  {(byDay.get(day)?.length ?? 0) > 5 && (
                    <span className="block text-[11px] text-muted">+{byDay.get(day)!.length - 5} phiếu khác</span>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className={cn("size-3 rounded-sm border", cls)} />{label}</span>;
}
