import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { BackLink, InfoList } from "@/components/ui/misc";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { cancelDebt, createPayment } from "@/features/finance/actions";
import { requireFinanceAll } from "@/features/finance/guard";
import { VoucherRowActions } from "@/features/finance/voucher-row-actions";
import { can } from "@/lib/auth/types";
import { DEBT_STATUS, isOverdue, options, PAYMENT_METHOD, VOUCHER_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Khoản phải trả" };

export default async function PayablePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireFinanceAll();
  const p = user.permissions;
  const supabase = await createClient();
  const { data: d } = await supabase.from("payables").select("*, supplier:suppliers(*)").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!d) notFound();
  const { data: payments } = await supabase.from("payments").select("*").eq("payable_id", id).order("paid_date", { ascending: false });

  const today = vnToday();
  const left = Number(d.amount) - Number(d.paid_amount);
  const open = d.status === "unpaid" || d.status === "partial";
  const canConfirm = can(p, "finance", "CONFIRM_PAYMENT");
  const canUpdate = can(p, "finance", "UPDATE");

  return (
    <div className="space-y-4">
      <BackLink href="/cong-no/nha-cung-cap">Công nợ nhà cung cấp</BackLink>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{d.code}</span>
            <Badge tone={DEBT_STATUS[d.status].tone}>{DEBT_STATUS[d.status].label}</Badge>
            {isOverdue(d, today) && <Badge tone="danger">Quá hạn</Badge>}
          </div>
          <h1 className="text-[22px] leading-[30px] font-semibold">{d.description}</h1>
          <p className="text-muted mt-1">{d.supplier?.name} · Hạn <span className="tnum">{formatDate(d.due_date)}</span></p>
        </div>
        <div className="grid grid-cols-3 gap-6 text-right">
          <div><div className="text-[11px] uppercase font-semibold text-muted">Phải trả</div><div className="tnum text-[18px] font-bold">{formatVnd(d.amount)}</div></div>
          <div><div className="text-[11px] uppercase font-semibold text-muted">Đã trả</div><div className="tnum text-[18px] font-bold text-success-ink">{formatVnd(d.paid_amount)}</div></div>
          <div><div className="text-[11px] uppercase font-semibold text-muted">Còn lại</div><div className="tnum text-[18px] font-bold">{formatVnd(left)}</div></div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title="Phiếu chi" />
          <Table>
            <THead><Th>Phiếu</Th><Th>Ngày chi</Th><Th>Hình thức</Th><Th className="text-right">Số tiền</Th><Th>Trạng thái</Th><Th /></THead>
            <tbody>
              {(payments ?? []).map((x) => (
                <Tr key={x.id} className={x.status === "cancelled" ? "opacity-60" : undefined}>
                  <Td><div className="tnum font-medium">{x.code}</div><div className="text-[12px] text-muted">{x.reference}</div>{x.cancel_reason && <div className="text-[12px] text-danger-ink">Hủy: {x.cancel_reason}</div>}</Td>
                  <Td className="tnum">{formatDate(x.paid_date)}</Td>
                  <Td>{PAYMENT_METHOD[x.method]}</Td>
                  <Td className="text-right tnum font-semibold">{formatVnd(x.amount)}</Td>
                  <Td><Badge tone={VOUCHER_STATUS[x.status].tone}>{VOUCHER_STATUS[x.status].label}</Badge>{x.reconciled_at && <div className="text-[11px] text-success-ink">✓ Đã đối soát</div>}</Td>
                  <Td><VoucherRowActions table="payments" id={x.id} status={x.status} reconciled={!!x.reconciled_at} canConfirm={canConfirm} canUpdate={canUpdate} /></Td>
                </Tr>
              ))}
              {!payments?.length && <EmptyRow colSpan={6}>Chưa có phiếu chi</EmptyRow>}
            </tbody>
          </Table>
          {can(p, "finance", "CREATE") && open && (
            <ActionForm action={createPayment} resetOnSuccess className="p-4 border-t border-line bg-surface-low/50 space-y-3">
              <input type="hidden" name="payable_id" value={id} />
              <input type="hidden" name="category" value="supplier" />
              <FormGrid className="md:grid-cols-4">
                <TextField name="amount" label="Số tiền chi (đ)" required inputMode="numeric" defaultValue={String(left)} />
                <SelectField name="method" label="Hình thức" options={options(PAYMENT_METHOD)} />
                <TextField name="paid_date" label="Ngày chi" type="date" required defaultValue={today} />
                <TextField name="reference" label="Số UNC / chứng từ" />
              </FormGrid>
              <div className="flex flex-wrap items-center gap-3">
                {canConfirm && <label className="inline-flex items-center gap-2 text-[13px]"><input type="checkbox" name="confirm_now" value="1" defaultChecked className="accent-gold size-4" /> Xác nhận đã chi ngay</label>}
                <SubmitButton icon="payments">Lập phiếu chi</SubmitButton>
              </div>
            </ActionForm>
          )}
        </Card>
        <Card className="self-start">
          <CardHeader title="Nhà cung cấp" />
          <div className="p-5 space-y-4">
            <InfoList cols={1} items={[
              { label: "Tên", value: d.supplier?.name },
              { label: "Điện thoại", value: d.supplier?.phone },
              { label: "Mã số thuế", value: d.supplier?.tax_code },
              { label: "Tài khoản", value: d.supplier?.bank_info },
              { label: "Số hóa đơn", value: d.invoice_no },
              { label: "Ghi chú", value: d.note },
            ]} />
            {canUpdate && d.status === "unpaid" && Number(d.paid_amount) === 0 && (
              <ActionForm action={cancelDebt}>
                <input type="hidden" name="id" value={id} /><input type="hidden" name="table" value="payables" />
                <ConfirmButton variant="ghost" size="sm" icon="block" confirm="Hủy khoản phải trả này?">Hủy khoản phải trả</ConfirmButton>
              </ActionForm>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
