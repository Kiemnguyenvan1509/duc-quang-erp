import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StageSelect } from "@/features/sales/stage-select";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { OPPORTUNITY_STAGES, stageLabel } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatMoneyShort } from "@/lib/utils";

export const metadata: Metadata = { title: "Pipeline kinh doanh" };

export default async function PipelinePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("sales");
  const sp = await searchParams;
  const supabase = await createClient();

  const showClosed = sp.closed === "1";
  const stages = OPPORTUNITY_STAGES.filter((s) => showClosed || !["handed_over", "lost"].includes(s.value));

  let q = supabase
    .from("opportunities")
    .select("id, code, title, stage, expected_value, next_action_at, customer:customers(id, name), owner:profiles!opportunities_owner_id_fkey(full_name)")
    .is("deleted_at", null)
    .in("stage", stages.map((s) => s.value))
    .order("updated_at", { ascending: false })
    .limit(400);
  if (sp.mine) q = q.eq("owner_id", user.id);
  const { data } = await q;
  const now = new Date();
  const canMove = can(user.permissions, "sales", "UPDATE");

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] leading-[30px] font-semibold">Pipeline 8 bước</h1>
          <p className="text-muted">Nhận khách → Tư vấn → Nhu cầu → Khảo sát → Báo giá → Đàm phán → Ký HĐ → Chuyển triển khai</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/kinh-doanh/pipeline?${new URLSearchParams({ ...(sp.mine ? {} : { mine: "1" }), ...(showClosed ? { closed: "1" } : {}) })}`}
            className={buttonClass(sp.mine ? "primary" : "secondary", "md")}>
            <Icon name="person" className="text-[18px]" />Của tôi
          </Link>
          <Link href={`/kinh-doanh/pipeline?${new URLSearchParams({ ...(sp.mine ? { mine: "1" } : {}), ...(showClosed ? {} : { closed: "1" }) })}`}
            className={buttonClass(showClosed ? "primary" : "secondary")}>
            <Icon name="inventory" className="text-[18px]" />{showClosed ? "Ẩn đã đóng" : "Hiện đã đóng"}
          </Link>
          {can(user.permissions, "sales", "CREATE") && (
            <Link href="/kinh-doanh/co-hoi/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Tạo cơ hội</Link>
          )}
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4">
        {stages.map((s) => {
          const items = (data ?? []).filter((o) => o.stage === s.value);
          const total = items.reduce((sum, o) => sum + Number(o.expected_value), 0);
          return (
            <section key={s.value} className="w-[272px] shrink-0 bg-surface-low border border-line rounded-lg flex flex-col max-h-[calc(100vh-260px)]">
              <header className="px-3 py-2.5 border-b border-line bg-surface rounded-t-lg">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[13px]">
                    {s.step && <span className="text-gold-dark mr-1">{s.step}.</span>}{s.label}
                  </span>
                  <span className="tnum text-[11px] px-1.5 rounded-sm bg-canvas text-muted">{items.length}</span>
                </div>
                <div className="tnum text-[12px] text-muted mt-0.5">{formatMoneyShort(total)}</div>
              </header>
              <div className="p-2 space-y-2 overflow-y-auto">
                {items.map((o) => {
                  const overdue = o.next_action_at && new Date(o.next_action_at) < now;
                  return (
                    <article key={o.id} className="bg-surface border border-line rounded p-3 space-y-2 hover:border-gold transition-colors">
                      <div>
                        <Link href={`/kinh-doanh/co-hoi/${o.id}`} className="font-medium leading-5 hover:text-gold-dark hover:underline">{o.title}</Link>
                        <p className="text-[12px] text-muted truncate">{o.customer?.name}</p>
                      </div>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="tnum font-semibold">{formatMoneyShort(Number(o.expected_value))}</span>
                        <span className="text-muted truncate max-w-[120px]">{o.owner?.full_name}</span>
                      </div>
                      {o.next_action_at && (
                        <p className={`text-[11px] tnum ${overdue ? "text-danger-ink font-semibold" : "text-muted"}`}>
                          <Icon name="event" className="text-[13px] align-[-2px]" /> {formatDateTime(o.next_action_at)}
                        </p>
                      )}
                      {canMove && o.stage !== "handed_over"
                        ? <StageSelect id={o.id} stage={o.stage} />
                        : <div className="pt-0.5"><Badge tone={o.stage === "handed_over" ? "success" : "neutral"}>{stageLabel(o.stage)}</Badge></div>}
                    </article>
                  );
                })}
                {!items.length && <p className="text-center text-[12px] text-muted py-6">Trống</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
