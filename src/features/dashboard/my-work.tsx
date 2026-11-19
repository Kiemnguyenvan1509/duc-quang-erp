import "server-only";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { workOrderTransition } from "@/features/service/actions";
import { PRIORITY, WORK_ORDER_STATUS, WORK_ORDER_TYPE } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate, vnToday } from "@/lib/utils";

/** Việc của kỹ thuật viên: quá hạn, hôm nay, 7 ngày tới. Tối ưu cho điện thoại. */
export async function MyWork({ userId }: { userId: string }) {
  const today = vnToday();
  const supabase = await createClient();
  const [{ data: rows }, { count: waiting }] = await Promise.all([
    supabase.from("work_orders")
      .select("id, code, type, status, priority, title, planned_date, elevator:elevators(code, location), customer:customers(name, address, phone, contact_name)")
      .eq("technician_id", userId).is("deleted_at", null).in("status", ["assigned", "in_progress"])
      .lte("planned_date", vnToday(7)).order("planned_date").order("priority", { ascending: false }).limit(50),
    supabase.from("work_orders").select("id", { count: "exact", head: true }).eq("technician_id", userId).eq("status", "completed").is("deleted_at", null),
  ]);
  const list = rows ?? [];
  const groups = [
    { key: "overdue", title: "Quá hạn", items: list.filter((w) => w.planned_date < today) },
    { key: "today", title: "Hôm nay", items: list.filter((w) => w.planned_date === today) },
    { key: "soon", title: "7 ngày tới", items: list.filter((w) => w.planned_date > today) },
  ];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold flex items-center gap-2"><Icon name="engineering" className="text-gold-dark" />Việc của tôi</h2>
        <div className="flex gap-3 text-[13px]">
          {!!waiting && <span className="text-muted">{waiting} biên bản chờ duyệt</span>}
          <Link href="/bao-tri/lich" className="text-muted hover:text-ink">Lịch →</Link>
        </div>
      </div>
      {!list.length && <p className="bg-surface border border-line rounded-lg p-5 text-muted">Không có việc trong 7 ngày tới.</p>}
      {groups.filter((g) => g.items.length).map((g) => (
        <div key={g.key} className="space-y-2">
          <h3 className={cn("text-[12px] font-semibold uppercase tracking-[0.04em]", g.key === "overdue" ? "text-danger-ink" : "text-muted")}>{g.title} · {g.items.length}</h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {g.items.map((w) => {
              const addr = w.customer?.address;
              return (
                <li key={w.id} className={cn("bg-surface border rounded-lg shadow-card p-4 space-y-3", g.key === "overdue" ? "border-danger/40" : "border-line")}>
                  <Link href={`/bao-tri/${w.id}`} className="block">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="tnum text-[12px] text-muted">{w.code}</span>
                      <Badge tone={WORK_ORDER_TYPE[w.type].tone}>{WORK_ORDER_TYPE[w.type].label}</Badge>
                      {w.status === "in_progress" && <Badge tone={WORK_ORDER_STATUS.in_progress.tone}>Đang làm</Badge>}
                      {(w.priority === "high" || w.priority === "urgent") && <Badge tone={PRIORITY[w.priority].tone}>{PRIORITY[w.priority].label}</Badge>}
                    </div>
                    <div className="font-semibold text-[15px]">{w.title}</div>
                    <div className="text-[13px] text-muted">
                      <span className="tnum font-medium text-ink">{w.elevator?.code}</span>{w.elevator?.location && ` · ${w.elevator.location}`} · {w.customer?.name}
                    </div>
                    {g.key !== "today" && <div className="text-[12px] tnum text-muted mt-0.5">Ngày {formatDate(w.planned_date)}</div>}
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    {w.status === "assigned" && w.planned_date <= today && (
                      <ActionForm action={workOrderTransition}>
                        <input type="hidden" name="id" value={w.id} /><input type="hidden" name="status" value="in_progress" />
                        <SubmitButton size="sm" icon="play_arrow">Bắt đầu</SubmitButton>
                      </ActionForm>
                    )}
                    {w.status === "in_progress" && (
                      <Link href={`/bao-tri/${w.id}`} className="h-[30px] px-3 inline-flex items-center gap-1.5 rounded bg-gold text-charcoal font-semibold text-[13px]">
                        <Icon name="task_alt" className="text-[16px]" />Ghi biên bản
                      </Link>
                    )}
                    {w.customer?.phone && (
                      <a href={`tel:${w.customer.phone}`} className="h-[30px] px-3 inline-flex items-center gap-1.5 rounded border border-line text-[13px]">
                        <Icon name="call" className="text-[16px]" />Gọi khách
                      </a>
                    )}
                    {addr && (
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`} target="_blank" rel="noreferrer"
                        className="h-[30px] px-3 inline-flex items-center gap-1.5 rounded border border-line text-[13px]">
                        <Icon name="directions" className="text-[16px]" />Chỉ đường
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
