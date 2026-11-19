import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { CellLink, Empty, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getStaff, staffOptions } from "@/features/common";
import { setSalesTarget } from "@/features/sales/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CONTRACT_TYPE, stageLabel } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatMoneyShort, formatVnd, vnDayEnd, vnMonthStart, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Kinh doanh" };

const OPEN_STAGES = ["received", "consulting", "need_recorded", "survey_scheduled", "quoted", "negotiating"] as const;

export default async function SalesWorkspace() {
  const user = await requirePermission("sales");
  const p = user.permissions;
  const isPersonal = p.sales?.VIEW === "OWN";
  const supabase = await createClient();
  const monthStart = vnMonthStart();
  const endToday = vnDayEnd().toISOString();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();

  // Sale: chỉ khách của mình. Quản lý: RLS tự giới hạn theo phạm vi.
  const mine = <T extends { eq: (c: string, v: string) => T }>(q: T) => (isPersonal ? q.eq("owner_id", user.id) : q);

  const [newAssigned, uncontacted, followUps, waitingQuote, negotiating, signed, closedMonth, targets, pendingQ, pendingC, settings] =
    await Promise.all([
      mine(supabase.from("customers").select("id, code, name, phone, assigned_at, owner:profiles!customers_owner_id_fkey(full_name)")
        .is("deleted_at", null).gte("assigned_at", weekAgo).order("assigned_at", { ascending: false }).limit(8)),
      mine(supabase.from("customers").select("id, code, name, phone, assigned_at", { count: "exact" })
        .is("deleted_at", null).is("last_activity_at", null).order("assigned_at").limit(8)),
      mine(supabase.from("customers").select("id, code, name, phone, next_follow_up_at", { count: "exact" })
        .is("deleted_at", null).lte("next_follow_up_at", endToday).order("next_follow_up_at").limit(8)),
      supabase.from("opportunities").select("id, code, title, stage, expected_value, customer:customers(name)", { count: "exact" })
        .is("deleted_at", null).in("stage", ["need_recorded", "survey_scheduled"]).order("updated_at").limit(8),
      supabase.from("opportunities").select("id, code, title, stage, expected_value, next_action_at, customer:customers(name)", { count: "exact" })
        .is("deleted_at", null).in("stage", ["quoted", "negotiating"]).order("next_action_at", { nullsFirst: false }).limit(8),
      supabase.from("contracts").select("id, code, title, value, contract_type, signed_date, owner_id")
        .is("deleted_at", null).in("status", ["active", "completed"]).gte("signed_date", monthStart).order("signed_date", { ascending: false }),
      supabase.from("opportunities").select("stage").is("deleted_at", null).gte("closed_at", monthStart).in("stage", ["won", "handed_over", "lost"]),
      supabase.from("sales_targets").select("user_id, target_amount").eq("month", monthStart),
      can(p, "sales", "APPROVE")
        ? supabase.from("quotations").select("id, code, title, total, customer:customers(name), owner:profiles!quotations_owner_id_fkey(full_name)").eq("status", "pending_approval").is("deleted_at", null)
        : Promise.resolve({ data: [] }),
      can(p, "sales", "APPROVE")
        ? supabase.from("contracts").select("id, code, title, value, customer:customers(name), owner:profiles!contracts_owner_id_fkey(full_name)").eq("status", "pending_approval").is("deleted_at", null)
        : Promise.resolve({ data: [] }),
      supabase.from("app_settings").select("key, value"),
    ]);

  const mySigned = (signed.data ?? []).filter((c) => !isPersonal || c.owner_id === user.id);
  const revenue = mySigned.reduce((s, c) => s + Number(c.value), 0);
  const target = (targets.data ?? []).filter((t) => !isPersonal || t.user_id === user.id).reduce((s, t) => s + Number(t.target_amount), 0);
  const won = (closedMonth.data ?? []).filter((o) => o.stage !== "lost").length;
  const closedTotal = closedMonth.data?.length ?? 0;
  const idleDays = Number(settings.data?.find((s) => s.key === "no_activity_days")?.value ?? 14);

  // Bảng hiệu suất đội (quản lý)
  const showTeam = !isPersonal && can(p, "sales", "VIEW");
  const team = showTeam ? await getStaff(["SALES", "SALES_MANAGER"]) : [];
  const { data: openOpps } = showTeam
    ? await supabase.from("opportunities").select("owner_id").is("deleted_at", null).in("stage", [...OPEN_STAGES])
    : { data: [] as { owner_id: string | null }[] };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">
            {isPersonal ? `Chào ${user.fullName.split(" ").at(-1)}, đây là việc của bạn hôm nay` : "Tổng quan kinh doanh"}
          </h1>
          <p className="text-muted">Ngày {vnToday().split("-").reverse().join("/")}</p>
        </div>
        <div className="flex gap-2">
          {can(p, "customers", "CREATE") && <Link href="/khach-hang/moi" className={buttonClass("secondary")}><Icon name="person_add" className="text-[18px]" />Thêm khách</Link>}
          {can(p, "sales", "CREATE") && <Link href="/kinh-doanh/bao-gia/moi" className={buttonClass("primary")}><Icon name="request_quote" className="text-[18px]" />Tạo báo giá</Link>}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Doanh số tháng" value={formatMoneyShort(revenue)} icon="payments"
          hint={target ? `${Math.round((revenue / target) * 100)}% chỉ tiêu ${formatMoneyShort(target)}` : "Chưa đặt chỉ tiêu"} />
        <KpiCard label="KPI còn thiếu" value={target ? formatMoneyShort(Math.max(target - revenue, 0)) : "—"} icon="flag"
          tone={target && revenue < target ? "danger" : undefined} hint={target && revenue >= target ? "Đã đạt chỉ tiêu 🎉" : undefined} />
        <KpiCard label="Hợp đồng đã ký" value={mySigned.length} unit="HĐ" icon="contract" hint="Trong tháng này" />
        <KpiCard label="Tỷ lệ chốt" value={closedTotal ? `${Math.round((won / closedTotal) * 100)}%` : "—"} icon="target" hint={`${won}/${closedTotal} cơ hội đã đóng trong tháng`} />
      </div>

      {(pendingQ.data?.length || pendingC.data?.length) ? (
        <Card className="border-l-[3px] border-l-warning">
          <CardHeader title="Chờ bạn phê duyệt" description="Báo giá và hợp đồng do Sale gửi lên." />
          <Table>
            <THead><Th>Chứng từ</Th><Th>Khách hàng</Th><Th>Người gửi</Th><Th className="text-right">Giá trị</Th></THead>
            <tbody>
              {(pendingQ.data ?? []).map((q) => (
                <Tr key={q.id}>
                  <Td><CellLink href={`/kinh-doanh/bao-gia/${q.id}`} sub={`Báo giá ${q.code}`}>{q.title}</CellLink></Td>
                  <Td>{q.customer?.name}</Td><Td>{q.owner?.full_name}</Td>
                  <Td className="text-right tnum">{formatVnd(q.total)}</Td>
                </Tr>
              ))}
              {(pendingC.data ?? []).map((c) => (
                <Tr key={c.id}>
                  <Td><CellLink href={`/kinh-doanh/hop-dong/${c.id}`} sub={`Hợp đồng ${c.code}`}>{c.title}</CellLink></Td>
                  <Td>{c.customer?.name}</Td><Td>{c.owner?.full_name}</Td>
                  <Td className="text-right tnum">{formatVnd(c.value)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <WorkList title="Khách mới được giao" icon="fiber_new" hint="7 ngày qua" href="/khach-hang"
          items={(newAssigned.data ?? []).map((c) => ({ href: `/khach-hang/${c.id}`, title: c.name, sub: `${c.phone}${isPersonal ? "" : ` · ${c.owner?.full_name ?? "Chưa giao"}`}`, right: formatDateTime(c.assigned_at) }))} />
        <WorkList title="Khách chưa liên hệ" icon="phone_missed" tone="danger" count={uncontacted.count} href="/khach-hang?view=uncontacted"
          items={(uncontacted.data ?? []).map((c) => ({ href: `/khach-hang/${c.id}`, title: c.name, sub: c.phone, right: formatDateTime(c.assigned_at) }))} />
        <WorkList title="Cần gọi lại hôm nay" icon="call" tone="warning" count={followUps.count} href="/khach-hang?view=followup"
          items={(followUps.data ?? []).map((c) => ({ href: `/khach-hang/${c.id}`, title: c.name, sub: c.phone, right: formatDateTime(c.next_follow_up_at),
            danger: !!c.next_follow_up_at && new Date(c.next_follow_up_at) < new Date() }))} />
        <WorkList title="Khách đang chờ báo giá" icon="hourglass_top" count={waitingQuote.count} href="/kinh-doanh/pipeline"
          items={(waitingQuote.data ?? []).map((o) => ({ href: `/kinh-doanh/co-hoi/${o.id}`, title: o.customer?.name ?? o.title, sub: `${stageLabel(o.stage)} · ${o.title}`, right: formatMoneyShort(Number(o.expected_value)) }))} />
        <WorkList title="Khách đang đàm phán" icon="forum" count={negotiating.count} href="/kinh-doanh/pipeline"
          items={(negotiating.data ?? []).map((o) => ({ href: `/kinh-doanh/co-hoi/${o.id}`, title: o.customer?.name ?? o.title, sub: o.next_action_at ? `Hẹn: ${formatDateTime(o.next_action_at)}` : stageLabel(o.stage), right: formatMoneyShort(Number(o.expected_value)) }))} />
        <WorkList title="Hợp đồng đã ký trong tháng" icon="verified" tone="success" href="/kinh-doanh/hop-dong"
          items={mySigned.slice(0, 8).map((c) => ({ href: `/kinh-doanh/hop-dong/${c.id}`, title: c.title, sub: `${c.code} · ${CONTRACT_TYPE[c.contract_type]}`, right: formatMoneyShort(Number(c.value)) }))} />
      </div>

      <p className="text-[12px] text-muted flex items-center gap-1">
        <Icon name="info" className="text-[14px]" />
        Khách không có hoạt động chăm sóc trên {idleDays} ngày được đánh dấu ở <Link className="underline" href="/khach-hang?view=idle">danh sách khách hàng</Link>.
      </p>

      {showTeam && (
        <Card>
          <CardHeader title="Hiệu suất đội kinh doanh" description="Doanh số tính theo hợp đồng đã ký trong tháng." />
          <Table>
            <THead><Th>Nhân viên</Th><Th className="text-right">Chỉ tiêu</Th><Th className="text-right">Doanh số</Th><Th className="text-right">Đạt</Th><Th className="text-right">Cơ hội đang mở</Th></THead>
            <tbody>
              {team.map((s) => {
                const t = Number(targets.data?.find((x) => x.user_id === s.id)?.target_amount ?? 0);
                const r = (signed.data ?? []).filter((c) => c.owner_id === s.id).reduce((sum, c) => sum + Number(c.value), 0);
                const open = (openOpps ?? []).filter((o) => o.owner_id === s.id).length;
                return (
                  <Tr key={s.id}>
                    <Td className="font-medium">{s.full_name}</Td>
                    <Td className="text-right tnum">{t ? formatVnd(t) : "—"}</Td>
                    <Td className="text-right tnum">{formatVnd(r)}</Td>
                    <Td className="text-right">{t ? <Badge tone={r >= t ? "success" : r >= t * 0.7 ? "warning" : "danger"}>{Math.round((r / t) * 100)}%</Badge> : "—"}</Td>
                    <Td className="text-right tnum">{open}</Td>
                  </Tr>
                );
              })}
              {!team.length && <EmptyRow colSpan={5} />}
            </tbody>
          </Table>
          {can(p, "sales", "ASSIGN") && (
            <ActionForm action={setSalesTarget} className="flex flex-col md:flex-row md:items-end gap-3 p-4 border-t border-line">
              <SelectField name="user_id" label="Đặt chỉ tiêu cho" placeholder="— Chọn nhân viên —" options={staffOptions(team)} className="md:w-64" />
              <TextField name="month" label="Tháng" type="month" defaultValue={monthStart.slice(0, 7)} className="md:w-44" />
              <TextField name="target_amount" label="Chỉ tiêu (đ)" inputMode="numeric" placeholder="2.000.000.000" className="md:w-56" />
              <SubmitButton icon="flag">Lưu chỉ tiêu</SubmitButton>
            </ActionForm>
          )}
        </Card>
      )}
    </div>
  );
}

function WorkList({
  title, icon, items, count, href, hint, tone,
}: {
  title: string;
  icon: string;
  items: { href: string; title: string; sub?: string; right?: string; danger?: boolean }[];
  count?: number | null;
  href: string;
  hint?: string;
  tone?: "danger" | "warning" | "success";
}) {
  const toneCls = tone === "danger" ? "text-danger-ink bg-danger/8" : tone === "warning" ? "text-warning-ink bg-warning/8" : tone === "success" ? "text-success-ink bg-success/8" : "text-gold-dark bg-canvas";
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`grid place-items-center size-8 rounded ${toneCls}`}><Icon name={icon} className="text-[18px]" /></span>
          <div className="min-w-0">
            <h2 className="font-semibold truncate">{title}</h2>
            {hint && <p className="text-[11px] text-muted">{hint}</p>}
          </div>
        </div>
        <Link href={href} className="tnum text-[13px] font-semibold text-gold-dark hover:underline whitespace-nowrap">{count ?? items.length} →</Link>
      </div>
      <ul className="divide-y divide-line flex-1">
        {items.map((i) => (
          <li key={i.href} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-canvas">
            <div className="min-w-0">
              <Link href={i.href} className="font-medium hover:text-gold-dark hover:underline truncate block">{i.title}</Link>
              {i.sub && <p className="text-[12px] text-muted truncate">{i.sub}</p>}
            </div>
            {i.right && <span className={`tnum text-[12px] whitespace-nowrap ${i.danger ? "text-danger-ink font-semibold" : "text-muted"}`}>{i.right}</span>}
          </li>
        ))}
        {!items.length && <li><Empty icon="task_alt">Không có việc nào</Empty></li>}
      </ul>
    </Card>
  );
}
