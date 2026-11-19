import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { closeIncident } from "@/features/service/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { INCIDENT_SEVERITY, INCIDENT_STATUS, WORK_ORDER_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Sự cố" };

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("maintenance");
  const p = user.permissions;
  const supabase = await createClient();
  const { data: i } = await supabase
    .from("incidents")
    .select("*, elevator:elevators(id, code, brand, model, location, status), customer:customers(id, name, phone, address), wo:work_orders!incidents_work_order_id_fkey(id, code, status, tech:profiles!work_orders_technician_id_fkey(full_name)), creator:profiles!incidents_created_by_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!i) notFound();

  const canAssign = can(p, "maintenance", "ASSIGN") || can(p, "dispatch", "ASSIGN");
  const open = i.status === "open" || i.status === "in_progress";

  return (
    <div className="space-y-4 max-w-5xl">
      <BackLink href="/bao-tri/su-co">Sự cố</BackLink>
      <div className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border p-4 lg:p-6 rounded-lg shadow-card ${i.severity === "trapped" && open ? "border-danger border-l-[3px]" : "border-line"}`}>
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{i.code}</span>
            <Badge tone={INCIDENT_SEVERITY[i.severity].tone}>{INCIDENT_SEVERITY[i.severity].label}</Badge>
            <Badge tone={INCIDENT_STATUS[i.status].tone}>{INCIDENT_STATUS[i.status].label}</Badge>
          </div>
          <h1 className="text-[22px] leading-[30px] font-semibold">{i.description}</h1>
          <p className="text-muted mt-1">
            Thang <Link href={`/thang-may/${i.elevator?.id}`} className="tnum font-medium text-ink hover:underline">{i.elevator?.code}</Link> · {i.customer?.name} · báo lúc <span className="tnum">{formatDateTime(i.reported_at)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {open && !i.work_order_id && canAssign && (
            <Link href={`/bao-tri/moi?incident=${id}`} className={buttonClass("primary")}><Icon name="engineering" className="text-[18px]" />Tạo phiếu xử lý</Link>
          )}
          {open && canAssign && (
            <>
              <ActionForm action={closeIncident}>
                <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="resolved" />
                <ConfirmButton icon="task_alt" confirm="Đánh dấu sự cố đã xử lý?">Đã xử lý</ConfirmButton>
              </ActionForm>
              <ActionForm action={closeIncident}>
                <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="cancelled" />
                <ConfirmButton variant="ghost" icon="block" confirm="Hủy báo sự cố này (báo nhầm)?">Hủy</ConfirmButton>
              </ActionForm>
            </>
          )}
          {can(p, "maintenance", "DELETE") && <SoftDeleteForm table="incidents" id={id} redirectTo="/bao-tri/su-co" />}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Thông tin sự cố" />
          <div className="p-5">
            <InfoList cols={1} items={[
              { label: "Người báo", value: <>{[i.reporter_name, i.reporter_phone].filter(Boolean).join(" · ") || "—"}{i.source === "qr" && <> <Badge tone="gold">Báo qua QR</Badge></>}</> },
              { label: "Ghi nhận bởi", value: i.creator?.full_name },
              { label: "Đề xuất xử lý", value: i.proposal && <span className="whitespace-pre-line">{i.proposal}</span> },
              { label: "Đã xử lý lúc", value: formatDateTime(i.resolved_at) },
              { label: "Phiếu xử lý", value: i.wo ? (
                <span><Link className="tnum hover:underline" href={`/bao-tri/${i.wo.id}`}>{i.wo.code}</Link> <Badge tone={WORK_ORDER_STATUS[i.wo.status].tone}>{WORK_ORDER_STATUS[i.wo.status].label}</Badge> · {i.wo.tech?.full_name ?? "Chưa giao"}</span>
              ) : "Chưa điều phối" },
            ]} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Thang máy & khách hàng" />
          <div className="p-5">
            <InfoList cols={1} items={[
              { label: "Thang", value: [i.elevator?.brand, i.elevator?.model, i.elevator?.location].filter(Boolean).join(" · ") || null },
              { label: "Khách hàng", value: i.customer?.name },
              { label: "Điện thoại", value: i.customer?.phone },
              { label: "Địa chỉ", value: i.customer?.address },
            ]} />
          </div>
        </Card>
      </div>
    </div>
  );
}
