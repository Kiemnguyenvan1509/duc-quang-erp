import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { Empty, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { addMaterial, assignWorkOrder, deleteMaterial, deletePhoto, workOrderTransition } from "@/features/service/actions";
import { getTechnicianOptions } from "@/features/common";
import { PhotoUploader } from "@/features/service/photo-uploader";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { requestIssueFromWorkOrder } from "@/features/warehouse/actions";
import { ELEVATOR_STATUS, INCIDENT_SEVERITY, options, PRIORITY, QUOTATION_STATUS, STOCK_VOUCHER_STATUS, WORK_ORDER_STATUS, WORK_ORDER_TYPE } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Phiếu công việc" };

export default async function WorkOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("maintenance");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: w } = await supabase
    .from("work_orders")
    .select(`*, elevator:elevators(id, code, brand, model, location, status),
      customer:customers(id, name, phone, address, contact_name),
      contract:contracts(id, code, title), quotation:quotations(id, code, title, total, status),
      incident:incidents!work_orders_incident_id_fkey(id, code, severity, description),
      tech:profiles!work_orders_technician_id_fkey(full_name, phone),
      assigner:profiles!work_orders_assigned_by_fkey(full_name),
      approver:profiles!work_orders_approved_by_fkey(full_name)`)
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!w) notFound();

  const canAssign = can(p, "maintenance", "ASSIGN") || can(p, "dispatch", "ASSIGN");
  const isMine = w.technician_id === user.id;
  const canWork = can(p, "maintenance", "UPDATE") && (isMine || p.maintenance?.UPDATE === "ALL");
  const canApprove = can(p, "maintenance", "APPROVE");
  const open = !["approved", "cancelled"].includes(w.status);
  const editable = open && canWork && w.status !== "completed";

  const canStock = can(p, "warehouse", "VIEW");
  const [{ data: materials }, { data: photos }, technicians, { data: vouchers }] = await Promise.all([
    supabase.from("work_order_materials").select("*, author:profiles!work_order_materials_created_by_fkey(full_name), lines:stock_voucher_lines(voucher:stock_vouchers(id, code, status, deleted_at))").eq("work_order_id", id).order("created_at"),
    supabase.from("work_order_photos").select("*").eq("work_order_id", id).order("created_at"),
    canAssign && ["new", "assigned"].includes(w.status) ? getTechnicianOptions() : Promise.resolve([]),
    canStock ? supabase.from("stock_vouchers").select("id, code, status").eq("work_order_id", id).is("deleted_at", null).order("created_at") : Promise.resolve({ data: [] }),
  ]);
  /** Phiếu kho còn hiệu lực (không hủy / từ chối / xóa mềm) đang giữ dòng vật tư này. */
  const issuedBy = (m: NonNullable<typeof materials>[number]) =>
    m.lines?.map((l) => l.voucher).find((v) => v && !v.deleted_at && !["cancelled", "rejected"].includes(v.status));
  const pendingStock = (materials ?? []).filter((m) => m.item_id && !issuedBy(m)).length;
  const canRequestStock = can(p, "warehouse", "CREATE") && w.status !== "cancelled" && pendingStock > 0 && (isMine || canWork);
  const { data: signed } = photos?.length
    ? await supabase.storage.from("work-order-photos").createSignedUrls(photos.map((x) => x.storage_path), 3600)
    : { data: [] };
  const urlOf = (path: string) => signed?.find((s) => s.path === path)?.signedUrl ?? undefined;

  const st = WORK_ORDER_STATUS[w.status];
  const overdue = w.planned_date < vnToday() && ["new", "assigned", "in_progress"].includes(w.status);

  return (
    <div className="space-y-4">
      <BackLink href="/bao-tri">Phiếu công việc</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{w.code}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge tone={WORK_ORDER_TYPE[w.type].tone}>{WORK_ORDER_TYPE[w.type].label}</Badge>
            {w.priority !== "normal" && <Badge tone={PRIORITY[w.priority].tone}>Ưu tiên {PRIORITY[w.priority].label.toLowerCase()}</Badge>}
            {overdue && <Badge tone="danger">Quá hạn</Badge>}
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{w.title}</h1>
          <p className="text-muted mt-1">
            Thang <Link href={`/thang-may/${w.elevator?.id}`} className="tnum font-medium text-ink hover:underline">{w.elevator?.code}</Link>
            {" · "}{w.customer?.name} · Ngày <span className="tnum">{formatDate(w.planned_date)}</span>
            {" · "}{w.tech?.full_name ? <>KTV: <strong className="text-ink">{w.tech.full_name}</strong></> : "Chưa giao"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/in/phieu/${id}`} target="_blank" className={buttonClass("secondary")}><Icon name="print" className="text-[18px]" />In biên bản</Link>
          {w.status === "assigned" && canWork && (
            <ActionForm action={workOrderTransition}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="in_progress" />
              <SubmitButton icon="play_arrow">Bắt đầu thực hiện</SubmitButton>
            </ActionForm>
          )}
          {open && canAssign && w.status !== "completed" && (
            <ActionForm action={workOrderTransition}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="cancelled" />
              <ConfirmButton variant="ghost" icon="block" confirm="Hủy phiếu công việc này?">Hủy phiếu</ConfirmButton>
            </ActionForm>
          )}
          {can(p, "maintenance", "DELETE") && <SoftDeleteForm table="work_orders" id={id} redirectTo="/bao-tri" />}
        </div>
      </div>

      {w.approved_at && (
        <div className="rounded-lg border px-4 py-3 text-[13px] bg-success/8 border-success/20 text-success-ink">
          <strong>Đã nghiệm thu</strong> bởi {w.approver?.full_name} lúc <span className="tnum">{formatDateTime(w.approved_at)}</span>
          {w.approval_note && <> · “{w.approval_note}”</>}
        </div>
      )}
      {w.status === "in_progress" && w.approval_note && !w.approved_at && (
        <div className="rounded-lg border px-4 py-3 text-[13px] bg-warning/8 border-warning/20 text-warning-ink">
          <strong>Biên bản bị trả lại:</strong> {w.approval_note}
        </div>
      )}

      {w.status === "completed" && canApprove && (
        <Card className="border-l-[3px] border-l-warning">
          <CardHeader title="Duyệt biên bản hoàn thành" description="Kiểm tra kết quả, vật tư và ảnh hiện trạng trước khi nghiệm thu." />
          <ActionForm action={workOrderTransition} className="p-5 space-y-3">
            <input type="hidden" name="id" value={id} />
            <TextAreaField name="approval_note" label="Ý kiến" rows={2} hint="Bắt buộc khi trả lại" />
            <div className="flex gap-2">
              <SubmitButton name="status" value="approved" icon="verified">Nghiệm thu</SubmitButton>
              <SubmitButton name="status" value="return" variant="danger" icon="undo">Trả lại làm tiếp</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}

      {canAssign && ["new", "assigned"].includes(w.status) && (
        <Card>
          <CardHeader title="Phân công" />
          <ActionForm action={assignWorkOrder} className="p-5 flex flex-col md:flex-row md:items-end gap-3">
            <input type="hidden" name="id" value={id} />
            <SelectField name="technician_id" label="Kỹ thuật viên" placeholder="— Chưa giao —" options={technicians} defaultValue={w.technician_id ?? ""} className="md:w-72" />
            <TextField name="planned_date" label="Ngày thực hiện" type="date" defaultValue={w.planned_date} className="md:w-48" />
            <SubmitButton icon="assignment_ind">Lưu phân công</SubmitButton>
          </ActionForm>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          {w.status === "in_progress" && canWork && (
            <Card className="border-l-[3px] border-l-gold">
              <CardHeader title="Biên bản thực hiện" description="Ghi vật tư và ảnh trước khi nộp. Sau khi nộp sẽ không sửa được." />
              <ActionForm action={workOrderTransition} className="p-5 space-y-4">
                <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="completed" />
                <TextAreaField name="result_note" label="Kết quả thực hiện" required rows={4} defaultValue={w.result_note ?? ""}
                  placeholder="Hạng mục đã kiểm tra, xử lý; tình trạng phanh, cáp, cửa…" />
                <FormGrid>
                  <SelectField name="elevator_condition" label="Tình trạng thang sau xử lý" required placeholder="— Chọn —" options={options(ELEVATOR_STATUS)} />
                  <TextField name="customer_signoff" label="Đại diện khách xác nhận" placeholder="Họ tên, chức vụ" />
                </FormGrid>
                <SubmitButton icon="task_alt">Nộp biên bản hoàn thành</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {(w.result_note || w.status === "completed" || w.status === "approved") && !(w.status === "in_progress" && canWork) && (
            <Card>
              <CardHeader title="Biên bản" />
              <div className="p-5">
                <InfoList items={[
                  { label: "Kết quả thực hiện", value: w.result_note && <span className="whitespace-pre-line">{w.result_note}</span> },
                  { label: "Tình trạng thang sau xử lý", value: w.elevator_condition && <Badge tone={ELEVATOR_STATUS[w.elevator_condition].tone}>{ELEVATOR_STATUS[w.elevator_condition].label}</Badge> },
                  { label: "Khách xác nhận", value: w.customer_signoff },
                  { label: "Hoàn thành lúc", value: formatDateTime(w.completed_at) },
                ]} />
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Vật tư, linh kiện đã dùng"
              description="Chọn từ danh mục kho để đề nghị xuất kho; Giám đốc duyệt thì tồn kho mới giảm."
              actions={canRequestStock ? (
                <ActionForm action={requestIssueFromWorkOrder}>
                  <input type="hidden" name="work_order_id" value={id} />
                  <ConfirmButton size="sm" icon="outbox" confirm={`Gửi đề nghị xuất kho ${pendingStock} vật tư cho Giám đốc duyệt?`}>Đề nghị xuất kho ({pendingStock})</ConfirmButton>
                </ActionForm>
              ) : undefined} />
            {!!vouchers?.length && (
              <div className="px-5 py-2 border-b border-line text-[12px] text-muted flex flex-wrap gap-x-3 gap-y-1">
                Phiếu kho:
                {vouchers.map((v) => (
                  <Link key={v.id} href={`/kho/phieu/${v.id}`} className="hover:underline">
                    <span className="tnum text-ink">{v.code}</span> · {STOCK_VOUCHER_STATUS[v.status].label}
                  </Link>
                ))}
              </div>
            )}
            <Table>
              <THead><Th>Vật tư</Th><Th className="text-right">SL</Th><Th>ĐVT</Th><Th>Người ghi</Th>{editable && <Th />}</THead>
              <tbody>
                {(materials ?? []).map((m) => (
                  <Tr key={m.id}>
                    <Td>
                      {m.material_name}{m.note && <div className="text-[12px] text-muted">{m.note}</div>}
                      {m.item_id ? (() => {
                        const v = issuedBy(m);
                        return v
                          ? <div><Badge tone={STOCK_VOUCHER_STATUS[v.status].tone}>{v.code} · {STOCK_VOUCHER_STATUS[v.status].label}</Badge></div>
                          : <div className="text-[11px] text-warning-ink">Từ kho · chưa đề nghị xuất</div>;
                      })() : <div className="text-[11px] text-muted">Ngoài danh mục kho</div>}
                    </Td>
                    <Td className="text-right tnum">{Number(m.quantity).toLocaleString("vi-VN")}</Td>
                    <Td>{m.unit}</Td>
                    <Td className="text-muted">{m.author?.full_name}</Td>
                    {editable && (
                      <Td className="text-right">
                        {m.created_by === user.id && (
                          <ActionForm action={deleteMaterial}>
                            <input type="hidden" name="id" value={m.id} /><input type="hidden" name="work_order_id" value={id} />
                            <ConfirmButton variant="ghost" size="sm" icon="delete" confirm="Xóa dòng vật tư?" aria-label="Xóa" />
                          </ActionForm>
                        )}
                      </Td>
                    )}
                  </Tr>
                ))}
                {!materials?.length && <EmptyRow colSpan={editable ? 5 : 4}>Chưa ghi nhận vật tư</EmptyRow>}
              </tbody>
            </Table>
            {editable && (
              <ActionForm action={addMaterial} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50">
                <input type="hidden" name="work_order_id" value={id} />
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
                  {canStock && (
                    <RemoteSelect kind="items" name="item_id" label="Chọn từ kho" placeholder="Gõ tên vật tư trong kho… (bỏ trống nếu ngoài danh mục)" className="col-span-2 md:col-span-12" />
                  )}
                  <TextField name="material_name" label={canStock ? "Hoặc tên vật tư ngoài danh mục" : "Vật tư / linh kiện"} className="col-span-2 md:col-span-5" />
                  <TextField name="quantity" label="SL" defaultValue="1" inputMode="decimal" className="md:col-span-2" />
                  <TextField name="unit" label="ĐVT" defaultValue="cái" className="md:col-span-2" hint={canStock ? "Tự lấy theo kho" : undefined} />
                  <div className="md:col-span-3"><SubmitButton icon="add" className="w-full">Thêm</SubmitButton></div>
                </div>
              </ActionForm>
            )}
          </Card>

          <Card>
            <CardHeader title="Ảnh hiện trạng" description={`${photos?.length ?? 0} ảnh`} />
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              {(photos ?? []).map((ph) => (
                <figure key={ph.id} className="relative group">
                  <a href={urlOf(ph.storage_path)} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlOf(ph.storage_path)} alt={ph.caption ?? "Ảnh hiện trạng"} className="w-full h-32 object-cover rounded border border-line" />
                  </a>
                  <figcaption className="text-[11px] text-muted mt-1 tnum">{formatDateTime(ph.created_at)}</figcaption>
                  {editable && ph.uploaded_by === user.id && (
                    <ActionForm action={deletePhoto} className="absolute top-1 right-1">
                      <input type="hidden" name="id" value={ph.id} /><input type="hidden" name="work_order_id" value={id} />
                      <ConfirmButton variant="secondary" size="sm" icon="delete" confirm="Xóa ảnh này?" aria-label="Xóa ảnh" />
                    </ActionForm>
                  )}
                </figure>
              ))}
              {editable && <PhotoUploader workOrderId={id} />}
              {!photos?.length && !editable && <div className="col-span-full"><Empty icon="photo_library">Chưa có ảnh</Empty></div>}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Thông tin phiếu" />
            <div className="p-5">
              <InfoList cols={1} items={[
                { label: "Mô tả", value: w.description && <span className="whitespace-pre-line">{w.description}</span> },
                { label: "Thang máy", value: [w.elevator?.brand, w.elevator?.model, w.elevator?.location].filter(Boolean).join(" · ") || null },
                { label: "Tình trạng thang hiện tại", value: w.elevator && <Badge tone={ELEVATOR_STATUS[w.elevator.status].tone}>{ELEVATOR_STATUS[w.elevator.status].label}</Badge> },
                { label: "Khách hàng", value: w.customer && <span>{w.customer.name}<br /><span className="text-muted">{w.customer.contact_name} {w.customer.phone}</span></span> },
                { label: "Địa chỉ", value: w.customer?.address },
                { label: "Hợp đồng", value: w.contract && `${w.contract.code} · ${w.contract.title}` },
                { label: "Sự cố", value: w.incident && <Link className="hover:underline" href={`/bao-tri/su-co/${w.incident.id}`}>{w.incident.code} · {INCIDENT_SEVERITY[w.incident.severity].label}</Link> },
                { label: "Báo giá (căn cứ thu)", value: w.quotation && <span>{w.quotation.code} · <span className="tnum">{formatVnd(w.quotation.total)}</span> <Badge tone={QUOTATION_STATUS[w.quotation.status].tone}>{QUOTATION_STATUS[w.quotation.status].label}</Badge></span> },
                { label: "Giao bởi", value: w.assigner?.full_name && `${w.assigner.full_name} · ${formatDateTime(w.assigned_at)}` },
                { label: "Bắt đầu", value: formatDateTime(w.started_at) },
              ]} />
            </div>
          </Card>
          {w.type !== "maintenance" && w.type !== "repair_in_contract" && (
            <p className="text-[12px] text-muted px-1 flex gap-1">
              <Icon name="info" className="text-[14px]" />
              Khoản thu chỉ được tạo khi phiếu được nghiệm thu và có báo giá đã duyệt.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
