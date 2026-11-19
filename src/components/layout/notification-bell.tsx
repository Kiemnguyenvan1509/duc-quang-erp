"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { markNotificationsRead } from "@/features/service/actions";
import { cn, formatDateTime } from "@/lib/utils";

export interface NotificationItem {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
  read_at: string | null;
}

const ICON: Record<string, string> = {
  incident: "crisis_alert", work_assigned: "assignment_ind", work_completed: "fact_check", work_reminder: "alarm",
  work_overdue: "schedule", work_returned: "undo", work_approved: "verified", approval_request: "approval",
  approval_result: "task_alt", debt_due: "payments", debt_overdue: "money_off", lead_uncontacted: "phone_missed",
  callback: "call", contract_expiring: "event_busy",
};

export function NotificationBell({ items, unread }: { items: NotificationItem[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const markRead = (id?: number) => start(async () => {
    const fd = new FormData();
    if (id) fd.set("id", String(id));
    await markNotificationsRead({}, fd);
  });

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative p-2 rounded text-muted hover:text-ink hover:bg-canvas" title="Thông báo" aria-label={`Thông báo, ${unread} chưa đọc`}>
        <Icon name="notifications" className="text-[22px]" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4 h-4 px-1 grid place-items-center rounded-full bg-danger text-white text-[10px] font-bold tnum">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-lg shadow-menu z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <span className="font-semibold">Thông báo</span>
            {unread > 0 && (
              <button disabled={pending} onClick={() => markRead()} className="text-[12px] text-gold-dark hover:underline disabled:opacity-50">Đánh dấu đã đọc tất cả</button>
            )}
          </div>
          <ul className="max-h-[420px] overflow-y-auto divide-y divide-line">
            {items.map((n) => (
              <li key={n.id} className={cn("flex gap-3 px-4 py-3 hover:bg-canvas", !n.read_at && "bg-gold/5")}>
                <span className={cn("grid place-items-center size-8 shrink-0 rounded-full", n.kind.includes("overdue") || n.kind === "incident" ? "bg-danger/10 text-danger-ink" : "bg-canvas text-gold-dark")}>
                  <Icon name={ICON[n.kind] ?? "notifications"} className="text-[16px]" />
                </span>
                <div className="min-w-0 flex-1">
                  {n.link ? (
                    <Link href={n.link} onClick={() => { setOpen(false); if (!n.read_at) markRead(n.id); }} className="font-medium leading-5 hover:underline">{n.title}</Link>
                  ) : <span className="font-medium leading-5">{n.title}</span>}
                  {n.body && <p className="text-[12px] text-muted line-clamp-2">{n.body}</p>}
                  <p className="text-[11px] text-muted tnum mt-0.5">{formatDateTime(n.created_at)}</p>
                </div>
                {!n.read_at && <span className="size-2 rounded-full bg-gold mt-2 shrink-0" />}
              </li>
            ))}
            {!items.length && <li className="px-4 py-10 text-center text-muted">Chưa có thông báo</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
