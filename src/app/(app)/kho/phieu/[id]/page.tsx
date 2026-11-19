import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { addStockLine, deleteStockLine, loadAllItemsForCount, stockVoucherAction, updateCountLine, updateStockVoucher } from "@/features/warehouse/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { formatQty, STOCK_VOUCHER_KIND, STOCK_VOUCHER_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Phiếu kho" };

export default async function VoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("warehouse");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: v } = await supabase.from("stock_vouchers")
    .select(`*, supplier:suppliers(id, name), work_order:work_orders(id, code, title),
      requester:profiles!stock_vouchers_requested_by_fkey(full_name), creator:profiles!stock_vouchers_created_by_fkey(full_name),
      approver:profiles!stock_vouchers_approved_by_fkey(full_name)`)
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!v) notFound();

  const isKeeper = can(p, "warehouse", "UPDATE");
  const isOwner = v.created_by === user.id;
  const editable = ["draft", "rejected"].includes(v.status) && (isKeeper || isOwner);
  const canApprove = v.status === "pending_approval" && can(p, "warehouse", "APPROVE");
  const canCancel = ["draft", "rejected", "pending_approval"].includes(v.status) && (isKeeper || isOwner || can(p, "warehouse", "APPROVE"));

  const [{ data: lines }, { data: suppliers }] = await Promise.all([
    supabase.from("stock_voucher_lines").select("*, item:items(id, code, name, unit, on_hand, unit_cost)").eq("voucher_id", id).order("created_at"),
    editable && v.kind === "receipt" ? supabase.from("suppliers").select("id, name").is("deleted_at", null).order("name") : Promise.resolve({ data: [] }),
  ]);
  const posted = v.status === "approved";
  const isCount = v.kind === "adjustment";
  const colCount = (isCount ? 4 : v.kind === "issue" && !posted ? 5 : 4) + (editable ? 1 : 0);
  const totalValue = (lines ?? []).reduce((s, l) => s + Number(l.quantity) * Number(l.unit_cost ?? l.item?.unit_cost ?? 0), 0);
  const st = STOCK_VOUCHER_STATUS[v.status];

  return (
    <div className="space-y-4">
      <BackLink href="/kho/phieu">Phiếu kho</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{v.code}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">{STOCK_VOUCHER_KIND[v.kind].label}</h1>
          <p className="text-muted mt-1">{v.reason ?? "—"} · Ngày <span className="tnum">{formatDate(v.voucher_date)}</span></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/in/phieu-kho/${id}`} target="_blank" className={buttonClass("secondary")}><Icon name="print" className="text-[18px]" />In phiếu</Link>
          {editable && v.kind === "receipt" && isKeeper && (
            <ActionForm action={stockVoucherAction}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="post" />
              <ConfirmButton icon="inventory" confirm="Ghi sổ phiếu nhập? Tồn kho sẽ tăng và không sửa được phiếu nữa.">Ghi sổ nhập kho</ConfirmButton>
            </ActionForm>
          )}
          {editable && v.kind !== "receipt" && (
            <ActionForm action={stockVoucherAction}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="submit" />
              <ConfirmButton icon="send" confirm="Gửi phiếu cho Giám đốc duyệt?">Gửi Giám đốc duyệt</ConfirmButton>
            </ActionForm>
          )}
          {canCancel && (
            <ActionForm action={stockVoucherAction}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="cancel" />
              <ConfirmButton variant="ghost" icon="block" confirm="Hủy phiếu kho này?">Hủy phiếu</ConfirmButton>
            </ActionForm>
          )}
          {can(p, "warehouse", "DELETE") && !posted && <SoftDeleteForm table="stock_vouchers" id={id} redirectTo="/kho/phieu" />}
        </div>
      </div>

      {v.status === "rejected" && v.approval_note && (
        <div className="rounded-lg border px-4 py-3 text-[13px] bg-danger/8 border-danger/20 text-danger-ink">
          <strong>Bị từ chối</strong> bởi {v.approver?.full_name}: “{v.approval_note}”. Sửa lại rồi gửi duyệt lần nữa.
        </div>
      )}
      {posted && (
        <div className="rounded-lg border px-4 py-3 text-[13px] bg-success/8 border-success/20 text-success-ink">
          <strong>Đã ghi sổ</strong> {v.kind === "receipt" ? "bởi" : "· Giám đốc duyệt:"} {v.approver?.full_name} lúc <span className="tnum">{formatDateTime(v.approved_at)}</span>
          {v.approval_note && <> · “{v.approval_note}”</>}
        </div>
      )}

      {canApprove && (
        <Card className="border-l-[3px] border-l-warning">
          <CardHeader title={`Duyệt ${isCount ? "điều chỉnh tồn kho" : "xuất kho"}`} description="Khi duyệt, tồn kho được cập nhật ngay theo các dòng bên dưới." />
          <ActionForm action={stockVoucherAction} className="p-5 space-y-3">
            <input type="hidden" name="id" value={id} />
            <TextAreaField name="note" label="Ý kiến" rows={2} hint="Bắt buộc khi từ chối" />
            <div className="flex gap-2">
              <SubmitButton name="op" value="approve" icon="verified">Duyệt</SubmitButton>
              <SubmitButton name="op" value="reject" variant="danger" icon="close">Từ chối</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title={isCount ? "Kết quả kiểm đếm" : "Vật tư"} description={isCount ? (posted ? "Chênh lệch đã được ghi vào thẻ kho." : "Nhập số đếm thực tế; chênh lệch tính theo tồn sổ sách hiện tại.") : `${lines?.length ?? 0} dòng`}
            actions={editable && isCount ? (
              <ActionForm action={loadAllItemsForCount}>
                <input type="hidden" name="voucher_id" value={id} />
                <SubmitButton variant="secondary" size="sm" icon="playlist_add">Nạp toàn bộ danh mục</SubmitButton>
              </ActionForm>
            ) : undefined} />
          <Table>
            <THead>
              <Th>Vật tư</Th>
              {isCount ? <><Th className="text-right">Sổ sách</Th><Th className="text-right">Thực tế</Th><Th className="text-right">Chênh lệch</Th></>
                : <><Th className="text-right">Số lượng</Th>{v.kind === "issue" && !posted && <Th className="text-right">Tồn hiện tại</Th>}<Th className="text-right">Đơn giá</Th><Th className="text-right">Thành tiền</Th></>}
              {editable && <Th />}
            </THead>
            <tbody>
              {(lines ?? []).map((l) => {
                const book = posted ? Number(l.system_qty ?? 0) : Number(l.item?.on_hand ?? 0);
                const diff = Number(l.quantity) - book;
                const price = Number(l.unit_cost ?? l.item?.unit_cost ?? 0);
                const short = v.kind === "issue" && !posted && Number(l.item?.on_hand ?? 0) < Number(l.quantity);
                return (
                  <Tr key={l.id}>
                    <Td>
                      <Link href={`/kho/vat-tu/${l.item?.id}`} className="font-medium hover:underline">{l.item?.name}</Link>
                      <div className="text-[12px] text-muted tnum">{l.item?.code}{l.note && ` · ${l.note}`}{l.wo_material_id && " · từ phiếu việc"}</div>
                    </Td>
                    {isCount ? (
                      <>
                        <Td className="text-right tnum text-muted">{formatQty(book)}</Td>
                        <Td className="text-right tnum">
                          {editable ? (
                            <ActionForm action={updateCountLine} className="flex justify-end gap-1">
                              <input type="hidden" name="id" value={l.id} /><input type="hidden" name="voucher_id" value={id} />
                              <input name="quantity" defaultValue={String(Number(l.quantity))} inputMode="decimal" className="w-20 h-8 px-2 text-right border border-line rounded tnum" />
                              <SubmitButton variant="ghost" size="sm" icon="check" aria-label="Lưu" pendingText="…" />
                            </ActionForm>
                          ) : formatQty(l.quantity)}
                          <span className="text-muted text-[12px] ml-1">{l.item?.unit}</span>
                        </Td>
                        <Td className={`text-right tnum font-semibold ${diff < 0 ? "text-danger-ink" : diff > 0 ? "text-success-ink" : "text-muted"}`}>{diff > 0 ? "+" : ""}{formatQty(diff)}</Td>
                      </>
                    ) : (
                      <>
                        <Td className="text-right tnum font-semibold whitespace-nowrap">{formatQty(l.quantity)} <span className="font-normal text-muted">{l.item?.unit}</span></Td>
                        {v.kind === "issue" && !posted && <Td className={`text-right tnum ${short ? "text-danger-ink font-semibold" : "text-muted"}`}>{formatQty(l.item?.on_hand)}{short && <div className="text-[11px]">Không đủ</div>}</Td>}
                        <Td className="text-right tnum">{formatVnd(price)}</Td>
                        <Td className="text-right tnum">{formatVnd(price * Number(l.quantity))}</Td>
                      </>
                    )}
                    {editable && (
                      <Td className="text-right">
                        <ActionForm action={deleteStockLine}>
                          <input type="hidden" name="id" value={l.id} /><input type="hidden" name="voucher_id" value={id} />
                          <ConfirmButton variant="ghost" size="sm" icon="delete" confirm="Xóa dòng này?" aria-label="Xóa" />
                        </ActionForm>
                      </Td>
                    )}
                  </Tr>
                );
              })}
              {!lines?.length && <EmptyRow colSpan={colCount}>Chưa có vật tư</EmptyRow>}
              {!isCount && !!lines?.length && (
                <tr className="bg-canvas font-semibold">
                  <Td colSpan={v.kind === "issue" && !posted ? 4 : 3} className="text-right">Tổng giá trị</Td>
                  <Td className="text-right tnum">{formatVnd(totalValue)}</Td>
                  {editable && <Td />}
                </tr>
              )}
            </tbody>
          </Table>
          {editable && (
            <ActionForm action={addStockLine} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50">
              <input type="hidden" name="voucher_id" value={id} />
              <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end">
                <RemoteSelect kind="items" name="item_id" label="Vật tư" required placeholder="Gõ tên, mã, quy cách…" className="col-span-2 md:col-span-5" />
                <TextField name="quantity" label={isCount ? "Số đếm thực tế" : "Số lượng"} required inputMode="decimal" className="md:col-span-2" />
                {v.kind === "receipt" ? <TextField name="unit_cost" label="Đơn giá (đ)" inputMode="numeric" className="md:col-span-2" /> : <TextField name="note" label="Ghi chú" className="md:col-span-2" />}
                <div className="md:col-span-3"><SubmitButton icon="add" className="w-full">Thêm dòng</SubmitButton></div>
              </div>
            </ActionForm>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Thông tin phiếu" />
            <div className="p-5">
              <InfoList cols={1} items={[
                { label: "Nhà cung cấp", value: v.kind === "receipt" ? v.supplier?.name : undefined },
                { label: "Phiếu công việc", value: v.work_order && <Link href={`/bao-tri/${v.work_order.id}`} className="hover:underline">{v.work_order.code} · {v.work_order.title}</Link> },
                { label: v.kind === "issue" ? "Người nhận vật tư" : "Người đề nghị", value: v.requester?.full_name },
                { label: "Người lập", value: v.creator?.full_name && `${v.creator.full_name} · ${formatDateTime(v.created_at)}` },
                { label: "Gửi duyệt lúc", value: v.submitted_at && formatDateTime(v.submitted_at) },
                { label: "Ghi chú", value: v.note && <span className="whitespace-pre-line">{v.note}</span> },
              ].filter((x) => x.value !== undefined)} />
            </div>
          </Card>
          {editable && (
            <Card>
              <CardHeader title="Sửa thông tin phiếu" />
              <ActionForm action={updateStockVoucher} className="p-5 space-y-3">
                <input type="hidden" name="id" value={id} />
                <TextField name="voucher_date" label="Ngày phiếu" type="date" required defaultValue={v.voucher_date} />
                {v.kind === "receipt" && <SelectField name="supplier_id" label="Nhà cung cấp" placeholder="— Không chọn —" defaultValue={v.supplier_id ?? ""} options={(suppliers ?? []).map((s) => ({ value: s.id, label: s.name }))} />}
                <TextField name="reason" label="Lý do / diễn giải" defaultValue={v.reason ?? ""} />
                <TextAreaField name="note" label="Ghi chú" rows={2} defaultValue={v.note ?? ""} />
                <SubmitButton variant="secondary" icon="save">Lưu</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
