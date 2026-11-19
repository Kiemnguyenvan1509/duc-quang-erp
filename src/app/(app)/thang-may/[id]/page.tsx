import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QrCode } from "@/components/qr-code";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { ActionForm, ConfirmButton } from "@/components/ui/form";
import { regenerateQr } from "@/features/assets/actions";
import { appOrigin } from "@/features/settings";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CONTRACT_STATUS, ELEVATOR_ORIGIN, ELEVATOR_STATUS, WORK_ORDER_STATUS, WORK_ORDER_TYPE } from "@/lib/labels";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { formatDate, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Hồ sơ thang máy" };

export default async function ElevatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("elevators");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: e } = await supabase
    .from("elevators")
    .select("*, customer:customers(id, name, phone, address), project:projects(id, code, name, handover_date), contract:contracts!elevators_maintenance_contract_id_fkey(id, code, title, status, start_date, end_date, maintenance_interval_months), tech:profiles!elevators_technician_id_fkey(full_name, phone)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!e) notFound();

  const seeService = can(p, "maintenance", "VIEW");
  const [{ data: orders }, { data: incidents }] = seeService
    ? await Promise.all([
        supabase.from("work_orders").select("id, code, type, status, title, planned_date, completed_at, tech:profiles!work_orders_technician_id_fkey(full_name)")
          .eq("elevator_id", id).is("deleted_at", null).neq("status", "cancelled").order("planned_date", { ascending: false }).limit(100),
        supabase.from("incidents").select("id, code, severity, status, description, reported_at").eq("elevator_id", id).is("deleted_at", null).order("reported_at", { ascending: false }).limit(50),
      ])
    : [{ data: [] }, { data: [] }];
  const doneCount = (orders ?? []).filter((o) => o.type === "maintenance" && o.status === "approved").length;
  const plannedCount = (orders ?? []).filter((o) => o.type === "maintenance").length;

  const origin = await appOrigin();
  const today = vnToday();
  const inWarranty = !!e.warranty_until && e.warranty_until >= today;
  const o = ELEVATOR_ORIGIN[e.origin];
  const s = ELEVATOR_STATUS[e.status];

  // Dòng thời gian Đợt 1; Đợt 2 bổ sung lịch sử bảo trì, sửa chữa, sự cố
  const events = [
    { date: e.created_at.slice(0, 10), icon: "add_circle", text: "Lập hồ sơ thang máy trên hệ thống" },
    e.handover_date && { date: e.handover_date, icon: "key", text: e.origin === "ducquang" ? "Đức Quang bàn giao thang" : `Bàn giao (lắp đặt bởi ${e.original_installer ?? "đơn vị khác"})` },
    e.contract?.start_date && { date: e.contract.start_date, icon: "contract", text: `Bắt đầu hợp đồng bảo trì ${e.contract.code}` },
    e.warranty_until && { date: e.warranty_until, icon: "verified_user", text: inWarranty ? "Hết hạn bảo hành" : "Đã hết bảo hành" },
    e.contract?.end_date && { date: e.contract.end_date, icon: "event_busy", text: `Kết thúc hợp đồng bảo trì ${e.contract.code}` },
    ...(incidents ?? []).map((i) => ({ date: i.reported_at.slice(0, 10), icon: "crisis_alert", text: `Sự cố ${i.code}: ${i.description}` })),
    ...(orders ?? []).filter((o) => o.status === "approved" && o.type !== "maintenance")
      .map((o) => ({ date: (o.completed_at ?? o.planned_date).slice(0, 10), icon: "build", text: `${WORK_ORDER_TYPE[o.type].label}: ${o.title}` })),
  ].filter((x): x is { date: string; icon: string; text: string } => !!x).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-4">
      <BackLink href="/thang-may">Hồ sơ thang máy</BackLink>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="flex items-start gap-4 min-w-0">
          <span className="grid place-items-center size-14 rounded-lg bg-charcoal text-gold shrink-0"><Icon name="elevator" className="text-[32px]" /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Badge tone={s.tone}>{s.label}</Badge>
              <Badge tone={o.tone}>{o.label}</Badge>
              {e.warranty_until && <Badge tone={inWarranty ? "success" : "neutral"}>{inWarranty ? "Còn bảo hành" : "Hết bảo hành"}</Badge>}
              {!e.maintenance_contract_id && <Badge tone="warning">Chưa có HĐ bảo trì</Badge>}
            </div>
            <h1 className="tnum text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{e.code}</h1>
            <p className="text-muted">
              {[e.brand, e.model, e.elevator_kind].filter(Boolean).join(" · ") || "Chưa có thông số"}
              {" · "}<Link href={`/khach-hang/${e.customer?.id}`} className="font-medium text-ink hover:underline">{e.customer?.name}</Link>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(p, "maintenance", "CREATE") && (
            <>
              <Link href={`/bao-tri/su-co/moi?elevator=${id}`} className={buttonClass("secondary")}><Icon name="report" className="text-[18px]" />Báo sự cố</Link>
              <Link href={`/bao-tri/moi?elevator=${id}`} className={buttonClass("secondary")}><Icon name="build" className="text-[18px]" />Tạo phiếu</Link>
            </>
          )}
          {can(p, "elevators", "UPDATE") && <Link href={`/thang-may/${id}/sua`} className={buttonClass("secondary")}><Icon name="edit" className="text-[18px]" />Sửa hồ sơ</Link>}
          {can(p, "elevators", "DELETE") && <SoftDeleteForm table="elevators" id={id} redirectTo="/thang-may" />}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Thông số kỹ thuật" />
            <div className="p-5">
              <InfoList cols={3} items={[
                { label: "Thương hiệu", value: e.brand },
                { label: "Model", value: e.model },
                { label: "Loại thang", value: e.elevator_kind },
                { label: "Tải trọng", value: e.capacity_kg && <span className="tnum">{e.capacity_kg} kg</span> },
                { label: "Số tầng / điểm dừng", value: e.floors },
                { label: "Tốc độ", value: e.speed_mps && <span className="tnum">{Number(e.speed_mps)} m/s</span> },
                { label: "Số seri", value: e.serial_no },
                { label: "Vị trí", value: e.location },
                { label: "Đơn vị lắp đặt ban đầu", value: e.origin === "ducquang" ? "Đức Quang Elevator" : e.original_installer },
              ]} />
            </div>
          </Card>
          {seeService && (
            <Card>
              <CardHeader title="Bảo trì & sửa chữa" description={`Bảo trì định kỳ: đã nghiệm thu ${doneCount}/${plannedCount} lần theo lịch`} />
              <Table>
                <THead><Th>Phiếu</Th><Th>Loại</Th><Th>Ngày</Th><Th>Kỹ thuật viên</Th><Th>Trạng thái</Th></THead>
                <tbody>
                  {(orders ?? []).slice(0, 20).map((o) => (
                    <Tr key={o.id}>
                      <Td><CellLink href={`/bao-tri/${o.id}`} sub={o.code}>{o.title}</CellLink></Td>
                      <Td><Badge tone={WORK_ORDER_TYPE[o.type].tone}>{WORK_ORDER_TYPE[o.type].label}</Badge></Td>
                      <Td className={`tnum ${o.planned_date < today && ["new", "assigned", "in_progress"].includes(o.status) ? "text-danger-ink font-semibold" : ""}`}>{formatDate(o.planned_date)}</Td>
                      <Td>{o.tech?.full_name ?? "—"}</Td>
                      <Td><Badge tone={WORK_ORDER_STATUS[o.status].tone}>{WORK_ORDER_STATUS[o.status].label}</Badge></Td>
                    </Tr>
                  ))}
                  {!orders?.length && <EmptyRow colSpan={5}>Chưa có phiếu bảo trì / sửa chữa</EmptyRow>}
                </tbody>
              </Table>
            </Card>
          )}
          <Card>
            <CardHeader title="Lịch sử thiết bị" description="Bàn giao, hợp đồng, sự cố và các lần sửa chữa đã nghiệm thu." />
            <ol className="p-5 space-y-4 relative before:absolute before:left-[35px] before:top-6 before:bottom-6 before:w-0.5 before:bg-line">
              {events.map((ev, i) => (
                <li key={i} className="flex gap-3 relative">
                  <span className={`grid place-items-center size-8 shrink-0 rounded-full z-10 ${ev.date <= today ? "bg-success/15 text-success-ink" : "bg-gold/15 text-gold-ink"}`}>
                    <Icon name={ev.icon} className="text-[16px]" />
                  </span>
                  <div>
                    <div className="tnum text-[12px] text-muted">{formatDate(ev.date)}{ev.date > today && " · sắp tới"}</div>
                    <div>{ev.text}</div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          {e.note && (
            <Card><CardHeader title="Ghi chú" /><p className="p-5 whitespace-pre-line">{e.note}</p></Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Tem QR trên thang" description="Người trong tòa nhà quét để báo sự cố; nhân viên quét để mở hồ sơ này."
              actions={<Link href={`/in/qr?ids=${id}`} target="_blank" className={buttonClass("secondary", "sm")}><Icon name="print" className="text-[16px]" />In tem</Link>} />
            <div className="p-5 flex items-center gap-4">
              <QrCode value={`${origin}/qr/${e.public_token}`} label={`Mã QR thang ${e.code}`} className="w-28 shrink-0 border border-line rounded p-1" />
              <div className="text-[12px] text-muted space-y-2 min-w-0">
                <a href={`/qr/${e.public_token}`} target="_blank" rel="noreferrer" className="block text-gold-dark hover:underline break-all">Mở trang báo sự cố</a>
                {can(p, "elevators", "UPDATE") && (
                  <ActionForm action={regenerateQr}>
                    <input type="hidden" name="id" value={id} />
                    <ConfirmButton variant="ghost" size="sm" icon="autorenew" confirm="Đổi mã QR? Tem cũ đang dán sẽ hết hiệu lực, cần in và dán tem mới.">Đổi mã (tem bị mất / hỏng)</ConfirmButton>
                  </ActionForm>
                )}
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Khách hàng & công trình" />
            <div className="p-5">
              <InfoList cols={1} items={[
                { label: "Khách hàng", value: <Link className="hover:underline" href={`/khach-hang/${e.customer?.id}`}>{e.customer?.name}</Link> },
                { label: "Điện thoại", value: e.customer?.phone },
                { label: "Địa chỉ", value: e.customer?.address },
                { label: "Công trình", value: e.project && (can(p, "projects", "VIEW")
                  ? <Link className="hover:underline" href={`/cong-trinh/${e.project.id}`}>{e.project.code} · {e.project.name}</Link>
                  : `${e.project.code} · ${e.project.name}`) },
              ]} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Bảo hành & bảo trì" />
            <div className="p-5">
              <InfoList cols={1} items={[
                { label: "Ngày bàn giao", value: formatDate(e.handover_date) },
                { label: "Bảo hành đến", value: formatDate(e.warranty_until) },
                { label: "Hợp đồng bảo trì", value: e.contract ? (
                  <span>
                    {can(p, "sales", "VIEW") ? <Link className="hover:underline" href={`/kinh-doanh/hop-dong/${e.contract.id}`}>{e.contract.code}</Link> : e.contract.code}
                    {" "}<Badge tone={CONTRACT_STATUS[e.contract.status].tone}>{CONTRACT_STATUS[e.contract.status].label}</Badge>
                  </span>
                ) : "Chưa có" },
                { label: "Chu kỳ bảo trì", value: e.contract?.maintenance_interval_months ? `${e.contract.maintenance_interval_months} tháng/lần` : "—" },
                { label: "Hiệu lực HĐ", value: e.contract && `${formatDate(e.contract.start_date)} → ${formatDate(e.contract.end_date)}` },
                { label: "Kỹ thuật viên phụ trách", value: e.tech ? `${e.tech.full_name}${e.tech.phone ? ` · ${e.tech.phone}` : ""}` : "Chưa giao" },
              ]} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
