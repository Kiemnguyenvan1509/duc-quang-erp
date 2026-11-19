import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { BackLink, InfoList } from "@/components/ui/misc";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getStaff, staffOptions } from "@/features/common";
import { cancelDebt, createReceipt, updateReceivable } from "@/features/finance/actions";
import { VoucherRowActions } from "@/features/finance/voucher-row-actions";
import { PaymentQr, receivableNote } from "@/features/finance/payment-qr";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { DEBT_STATUS, isOverdue, options, PAYMENT_METHOD, RECEIVABLE_SOURCE, VOUCHER_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Khoản phải thu" };

export default async function ReceivablePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("finance");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: r } = await supabase
    .from("receivables")
    .select("*, customer:customers(id, name, phone, contact_name), contract:contracts(id, code, title), quotation:quotations(id, code), wo:work_orders!receivables_work_order_id_fkey(id, code), collector:profiles!receivables_collector_id_fkey(full_name, phone)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!r) notFound();

  const canCreate = can(p, "finance", "CREATE");
  const canUpdate = can(p, "finance", "UPDATE");
  const canConfirm = can(p, "finance", "CONFIRM_PAYMENT");
  const [{ data: receipts }, staff] = await Promise.all([
    supabase.from("receipts").select("*, confirmer:profiles!receipts_confirmed_by_fkey(full_name)").eq("receivable_id", id).order("received_date", { ascending: false }),
    canUpdate ? getStaff(["SALES", "SALES_MANAGER", "ACCOUNTANT"]) : Promise.resolve([]),
  ]);

  const today = vnToday();
  const left = Number(r.amount) - Number(r.paid_amount);
  const od = isOverdue(r, today);
  const open = r.status === "unpaid" || r.status === "partial";
  const pct = Number(r.amount) ? Math.round((Number(r.paid_amount) / Number(r.amount)) * 100) : 0;

  return (
    <div className="space-y-4">
      <BackLink href="/cong-no/phai-thu">Khoản phải thu</BackLink>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{r.code}</span>
            <Badge tone={DEBT_STATUS[r.status].tone}>{DEBT_STATUS[r.status].label}</Badge>
            {od && <Badge tone="danger">Quá hạn</Badge>}
          </div>
          <h1 className="text-[22px] leading-[30px] font-semibold">{r.description}</h1>
          <p className="text-muted mt-1">
            {can(p, "customers", "VIEW") ? <Link href={`/khach-hang/${r.customer?.id}`} className="font-medium text-ink hover:underline">{r.customer?.name}</Link> : r.customer?.name}
            {" · "}{RECEIVABLE_SOURCE[r.source]} · Hạn <span className="tnum">{formatDate(r.due_date)}</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6 text-right">
          <div><div className="text-[11px] uppercase font-semibold text-muted">Phải thu</div><div className="tnum text-[18px] font-bold">{formatVnd(r.amount)}</div></div>
          <div><div className="text-[11px] uppercase font-semibold text-muted">Đã thu</div><div className="tnum text-[18px] font-bold text-success-ink">{formatVnd(r.paid_amount)}</div></div>
          <div><div className="text-[11px] uppercase font-semibold text-muted">Còn nợ</div><div className={`tnum text-[18px] font-bold ${od ? "text-danger-ink" : ""}`}>{formatVnd(left)}</div></div>
        </div>
      </div>
      <div className="h-2 bg-canvas rounded-sm overflow-hidden"><div className="h-full bg-success" style={{ width: `${pct}%` }} /></div>

      {!canConfirm && (
        <p className="text-[12px] text-muted">Bạn xem được tình trạng thanh toán để chăm sóc khách. Việc xác nhận tiền đã thu do Kế toán thực hiện.</p>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Phiếu thu" description="Phiếu nháp chưa trừ công nợ cho đến khi Kế toán xác nhận." />
            <Table>
              <THead><Th>Phiếu</Th><Th>Ngày thu</Th><Th>Hình thức</Th><Th className="text-right">Số tiền</Th><Th>Trạng thái</Th><Th /></THead>
              <tbody>
                {(receipts ?? []).map((x) => (
                  <Tr key={x.id} className={x.status === "cancelled" ? "opacity-60" : undefined}>
                    <Td>
                      <div className="tnum font-medium">{x.code}</div>
                      <div className="text-[12px] text-muted">{[x.reference, x.payer_name].filter(Boolean).join(" · ")}</div>
                      {x.cancel_reason && <div className="text-[12px] text-danger-ink">Hủy: {x.cancel_reason}</div>}
                    </Td>
                    <Td className="tnum">{formatDate(x.received_date)}</Td>
                    <Td>{PAYMENT_METHOD[x.method]}</Td>
                    <Td className="text-right tnum font-semibold">{formatVnd(x.amount)}</Td>
                    <Td>
                      <Badge tone={VOUCHER_STATUS[x.status].tone}>{VOUCHER_STATUS[x.status].label}</Badge>
                      {x.reconciled_at && <div className="text-[11px] text-success-ink mt-0.5">✓ Đã đối soát</div>}
                      {x.confirmer?.full_name && <div className="text-[11px] text-muted">{x.confirmer.full_name} · {formatDateTime(x.confirmed_at)}</div>}
                    </Td>
                    <Td><VoucherRowActions table="receipts" id={x.id} status={x.status} reconciled={!!x.reconciled_at} canConfirm={canConfirm} canUpdate={canUpdate} /></Td>
                  </Tr>
                ))}
                {!receipts?.length && <EmptyRow colSpan={6}>Chưa có phiếu thu</EmptyRow>}
              </tbody>
            </Table>
            {canCreate && open && (
              <ActionForm action={createReceipt} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50 space-y-3">
                <input type="hidden" name="receivable_id" value={id} />
                <FormGrid className="md:grid-cols-4">
                  <TextField name="amount" label="Số tiền thu (đ)" required inputMode="numeric" defaultValue={String(left)} />
                  <SelectField name="method" label="Hình thức" options={options(PAYMENT_METHOD)} />
                  <TextField name="received_date" label="Ngày thu" type="date" required defaultValue={today} />
                  <TextField name="reference" label="Số UNC / mã GD" hint={`Đối chiếu sao kê theo nội dung “${receivableNote(r.code)}”`} />
                  <TextField name="payer_name" label="Người nộp" className="md:col-span-2" />
                  <TextField name="note" label="Ghi chú" className="md:col-span-2" />
                </FormGrid>
                <div className="flex flex-wrap items-center gap-3">
                  {canConfirm && (
                    <label className="inline-flex items-center gap-2 text-[13px]">
                      <input type="checkbox" name="confirm_now" value="1" defaultChecked className="accent-gold size-4" /> Xác nhận đã nhận tiền ngay
                    </label>
                  )}
                  <SubmitButton icon="add_card">Lập phiếu thu</SubmitButton>
                </div>
              </ActionForm>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {open && left > 0 && (
            <Card>
              <CardHeader title="Mã QR chuyển khoản" description="Khách quét bằng app ngân hàng: tự điền số tiền còn nợ và nội dung là mã khoản thu."
                actions={<Link href={`/in/thanh-toan/${id}`} target="_blank" className={buttonClass("secondary", "sm")}><Icon name="print" className="text-[16px]" />Giấy báo</Link>} />
              <div className="p-5">
                {(await PaymentQr({ code: r.code, amount: left })) ?? (
                  <p className="text-[13px] text-muted">
                    Chưa cấu hình tài khoản nhận tiền.{" "}
                    {can(p, "system", "MANAGE") ? <Link href="/he-thong/cau-hinh" className="text-gold-dark hover:underline">Cấu hình ngay →</Link> : "Liên hệ Giám đốc hoặc Quản trị để cấu hình."}
                  </p>
                )}
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title="Thông tin" />
            <div className="p-5 space-y-4">
              <InfoList cols={1} items={[
                { label: "Hợp đồng", value: r.contract && (can(p, "sales", "VIEW") ? <Link className="hover:underline" href={`/kinh-doanh/hop-dong/${r.contract.id}`}>{r.contract.code} · {r.contract.title}</Link> : r.contract.code) },
                { label: "Báo giá", value: r.quotation?.code },
                { label: "Phiếu sửa chữa", value: r.wo && (can(p, "maintenance", "VIEW") ? <Link className="hover:underline" href={`/bao-tri/${r.wo.id}`}>{r.wo.code}</Link> : r.wo.code) },
                { label: "Liên hệ khách", value: [r.customer?.contact_name, r.customer?.phone].filter(Boolean).join(" · ") || null },
                { label: "Phụ trách thu hồi", value: r.collector && `${r.collector.full_name}${r.collector.phone ? ` · ${r.collector.phone}` : ""}` },
                { label: "Ghi chú", value: r.note },
              ]} />
              {canUpdate && r.status !== "cancelled" && (
                <ActionForm action={updateReceivable} className="pt-4 border-t border-line space-y-3">
                  <input type="hidden" name="id" value={id} />
                  <TextField name="due_date" label="Hạn thanh toán" type="date" defaultValue={r.due_date ?? ""} />
                  <SelectField name="collector_id" label="Người phụ trách thu hồi" placeholder="— Chưa giao —" options={staffOptions(staff)} defaultValue={r.collector_id ?? ""} />
                  <TextAreaField name="note" label="Ghi chú" rows={2} defaultValue={r.note ?? ""} />
                  <SubmitButton size="sm" icon="save">Lưu</SubmitButton>
                </ActionForm>
              )}
              {canUpdate && r.status === "unpaid" && Number(r.paid_amount) === 0 && (
                <ActionForm action={cancelDebt}>
                  <input type="hidden" name="id" value={id} /><input type="hidden" name="table" value="receivables" />
                  <ConfirmButton variant="ghost" size="sm" icon="block" confirm="Hủy khoản phải thu này?">Hủy khoản thu</ConfirmButton>
                </ActionForm>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
