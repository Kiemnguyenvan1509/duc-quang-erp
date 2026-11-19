import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import {
  addQuotationItem, approveQuotation, deleteQuotationItem, quotationTransition, updateQuotation,
} from "@/features/sales/actions";
import { ApprovalPanel } from "@/features/sales/approval-panel";
import { TransitionButton } from "@/features/sales/transition-button";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { QUOTATION_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Báo giá" };

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("sales");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: q } = await supabase
    .from("quotations")
    .select("*, customer:customers(id, name, code, phone, address), opportunity:opportunities(id, code, title), owner:profiles!quotations_owner_id_fkey(full_name), approver:profiles!quotations_approved_by_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!q) notFound();
  const { data: items } = await supabase.from("quotation_items").select("*").eq("quotation_id", id).order("sort_order");

  const st = QUOTATION_STATUS[q.status];
  const canEdit = can(p, "sales", "UPDATE") && (q.status === "draft" || q.status === "rejected");
  const canUpdate = can(p, "sales", "UPDATE");
  const afterDiscount = Math.max(Number(q.subtotal) - Number(q.discount), 0);

  return (
    <div className="space-y-4">
      <BackLink href="/kinh-doanh/bao-gia">Danh sách báo giá</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{q.code}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{q.title}</h1>
          <p className="text-muted mt-1">
            <Link href={`/khach-hang/${q.customer?.id}`} className="font-medium text-ink hover:underline">{q.customer?.name}</Link>
            {q.opportunity && <> · <Link href={`/kinh-doanh/co-hoi/${q.opportunity.id}`} className="hover:underline">{q.opportunity.code}</Link></>}
            {" · "}Phụ trách: {q.owner?.full_name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/in/bao-gia/${id}`} target="_blank" className={buttonClass("secondary")}><Icon name="print" className="text-[18px]" />In / PDF</Link>
          {canUpdate && (
            <>
              {canEdit && <TransitionButton action={quotationTransition} id={id} status="pending_approval" label="Gửi duyệt" variant="primary" icon="send" confirm="Gửi báo giá cho Giám đốc duyệt? Sau khi gửi sẽ không sửa được nội dung." />}
              {q.status === "pending_approval" && <TransitionButton action={quotationTransition} id={id} status="draft" label="Rút lại để sửa" icon="undo" />}
              {q.status === "approved" && <TransitionButton action={quotationTransition} id={id} status="sent" label="Đã gửi khách" variant="primary" icon="outgoing_mail" />}
              {q.status === "sent" && (
                <>
                  <TransitionButton action={quotationTransition} id={id} status="accepted" label="Khách đồng ý" variant="primary" icon="thumb_up" />
                  <TransitionButton action={quotationTransition} id={id} status="declined" label="Khách từ chối" icon="thumb_down" confirm="Xác nhận khách từ chối báo giá?" />
                </>
              )}
              {["draft", "rejected", "approved"].includes(q.status) && (
                <TransitionButton action={quotationTransition} id={id} status="cancelled" label="Hủy báo giá" variant="ghost" icon="block" confirm="Hủy báo giá này?" />
              )}
            </>
          )}
          {q.status === "accepted" && can(p, "sales", "CREATE") && (
            <Link href={`/kinh-doanh/hop-dong/moi?quotation=${id}`} className={buttonClass("primary")}><Icon name="contract" className="text-[18px]" />Tạo hợp đồng</Link>
          )}
          {can(p, "sales", "DELETE") && <SoftDeleteForm table="quotations" id={id} redirectTo="/kinh-doanh/bao-gia" />}
        </div>
      </div>

      {q.status === "pending_approval" && can(p, "sales", "APPROVE") && (
        <ApprovalPanel id={id} action={approveQuotation} what="báo giá" />
      )}
      {q.approved_at && (
        <div className={`rounded-lg border px-4 py-3 text-[13px] ${q.status === "rejected" ? "bg-danger/8 border-danger/20 text-danger-ink" : "bg-success/8 border-success/20 text-success-ink"}`}>
          <strong>{q.status === "rejected" ? "Bị từ chối" : "Đã duyệt"}</strong> bởi {q.approver?.full_name} lúc <span className="tnum">{formatDateTime(q.approved_at)}</span>
          {q.approval_note && <> · “{q.approval_note}”</>}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title="Hạng mục báo giá" description={canEdit ? "Thêm, xóa hạng mục khi báo giá còn ở trạng thái nháp." : "Nội dung đã khóa."} />
          <Table>
            <THead><Th>#</Th><Th>Hạng mục</Th><Th>ĐVT</Th><Th className="text-right">SL</Th><Th className="text-right">Đơn giá</Th><Th className="text-right">Thành tiền</Th>{canEdit && <Th />}</THead>
            <tbody>
              {(items ?? []).map((it, i) => (
                <Tr key={it.id}>
                  <Td className="tnum text-muted">{i + 1}</Td>
                  <Td className="whitespace-pre-line">{it.description}</Td>
                  <Td>{it.unit}</Td>
                  <Td className="text-right tnum">{Number(it.quantity).toLocaleString("vi-VN")}</Td>
                  <Td className="text-right tnum">{formatVnd(it.unit_price)}</Td>
                  <Td className="text-right tnum font-medium">{formatVnd(it.amount)}</Td>
                  {canEdit && (
                    <Td className="text-right">
                      <ActionForm action={deleteQuotationItem}>
                        <input type="hidden" name="id" value={it.id} />
                        <input type="hidden" name="quotation_id" value={id} />
                        <ConfirmButton variant="ghost" size="sm" icon="delete" confirm="Xóa hạng mục này?" aria-label="Xóa" />
                      </ActionForm>
                    </Td>
                  )}
                </Tr>
              ))}
              {!items?.length && <EmptyRow colSpan={canEdit ? 7 : 6}>Chưa có hạng mục</EmptyRow>}
            </tbody>
            <tfoot className="border-t border-line">
              <SumRow label="Cộng" value={q.subtotal} extra={canEdit} />
              {Number(q.discount) > 0 && <SumRow label="Chiết khấu" value={-Number(q.discount)} extra={canEdit} />}
              <SumRow label={`VAT ${Number(q.vat_rate)}%`} value={Number(q.total) - afterDiscount} extra={canEdit} />
              <SumRow label="Tổng cộng" value={q.total} extra={canEdit} strong />
            </tfoot>
          </Table>
          {canEdit && (
            <ActionForm action={addQuotationItem} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50">
              <input type="hidden" name="quotation_id" value={id} />
              <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
                <TextField name="description" label="Hạng mục" required className="col-span-2 md:col-span-5" placeholder="Thang máy tải khách 750kg, 10 điểm dừng…" />
                <TextField name="unit" label="ĐVT" defaultValue="bộ" className="md:col-span-1" />
                <TextField name="quantity" label="SL" defaultValue="1" inputMode="decimal" className="md:col-span-2" />
                <TextField name="unit_price" label="Đơn giá (đ)" required inputMode="numeric" className="md:col-span-2" />
                <div className="md:col-span-2"><SubmitButton icon="add" className="w-full">Thêm</SubmitButton></div>
              </div>
            </ActionForm>
          )}
        </Card>

        <Card>
          <CardHeader title="Thông tin báo giá" />
          <div className="p-5">
            {canEdit ? (
              <ActionForm action={updateQuotation} className="space-y-4">
                <input type="hidden" name="id" value={id} />
                <FormGrid className="md:grid-cols-1">
                  <TextField name="title" label="Tiêu đề" required defaultValue={q.title} />
                  <TextField name="valid_until" label="Hiệu lực đến" type="date" defaultValue={q.valid_until ?? ""} />
                  <TextField name="discount" label="Chiết khấu (đ)" inputMode="numeric" defaultValue={String(q.discount)} />
                  <TextField name="vat_rate" label="VAT (%)" type="number" step="0.01" defaultValue={String(q.vat_rate)} />
                  <TextAreaField name="note" label="Ghi chú / điều kiện" rows={4} defaultValue={q.note ?? ""} />
                </FormGrid>
                <SubmitButton size="sm" icon="save">Lưu</SubmitButton>
              </ActionForm>
            ) : (
              <InfoList cols={1} items={[
                { label: "Hiệu lực đến", value: formatDate(q.valid_until) },
                { label: "Gửi khách lúc", value: formatDateTime(q.sent_at) },
                { label: "Ghi chú / điều kiện", value: q.note && <span className="whitespace-pre-line">{q.note}</span> },
              ]} />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SumRow({ label, value, extra, strong }: { label: string; value: number | string; extra: boolean; strong?: boolean }) {
  return (
    <tr>
      <td colSpan={5} className={`px-4 py-1.5 text-right ${strong ? "font-semibold" : "text-muted"}`}>{label}</td>
      <td className={`px-4 py-1.5 text-right tnum ${strong ? "font-bold text-[16px]" : ""}`}>{formatVnd(Number(value))}</td>
      {extra && <td />}
    </tr>
  );
}
