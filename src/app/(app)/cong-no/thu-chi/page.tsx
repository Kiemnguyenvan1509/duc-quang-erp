import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { createPayment } from "@/features/finance/actions";
import { requireFinanceAll } from "@/features/finance/guard";
import { VoucherRowActions } from "@/features/finance/voucher-row-actions";
import { can } from "@/lib/auth/types";
import { EXPENSE_CATEGORY, options, PAYMENT_METHOD, VOUCHER_STATUS } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoneyShort, formatVnd, vnMonthStart, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Thu chi" };

export default async function CashbookPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireFinanceAll();
  const p = user.permissions;
  const sp = await searchParams;
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : vnMonthStart();
  const toDate = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : vnToday();
  const supabase = await createClient();

  const onlyOpen = !!sp.unreconciled;
  const [receipts, payments] = await Promise.all([
    fetchAll((a, b) => {
      let q = supabase.from("receipts").select("id, code, amount, method, received_date, status, reference, reconciled_at, payer_name, customer:customers(name), receivable:receivables(id, description)")
        .gte("received_date", fromDate).lte("received_date", toDate);
      if (onlyOpen) q = q.eq("status", "confirmed").is("reconciled_at", null);
      return q.order("received_date", { ascending: false }).order("id").range(a, b);
    }),
    fetchAll((a, b) => {
      let q = supabase.from("payments").select("id, code, amount, method, paid_date, status, reference, reconciled_at, payee_name, category, payable_id, supplier:suppliers(name)")
        .gte("paid_date", fromDate).lte("paid_date", toDate);
      if (onlyOpen) q = q.eq("status", "confirmed").is("reconciled_at", null);
      return q.order("paid_date", { ascending: false }).order("id").range(a, b);
    }),
  ]);

  type Line = { kind: "in" | "out"; id: string; code: string; date: string; who: string; detail: string; link?: string; amount: number; method: keyof typeof PAYMENT_METHOD; status: "draft" | "confirmed" | "cancelled"; reconciled: boolean };
  const lines: Line[] = [
    ...receipts.map((r): Line => ({ kind: "in", id: r.id, code: r.code, date: r.received_date, who: r.customer?.name ?? r.payer_name ?? "", detail: r.receivable?.description ?? r.reference ?? "", link: r.receivable ? `/cong-no/phai-thu/${r.receivable.id}` : undefined, amount: Number(r.amount), method: r.method, status: r.status, reconciled: !!r.reconciled_at })),
    ...payments.map((x): Line => ({ kind: "out", id: x.id, code: x.code, date: x.paid_date, who: x.supplier?.name ?? x.payee_name ?? "", detail: EXPENSE_CATEGORY[x.category] + (x.reference ? ` · ${x.reference}` : ""), link: x.payable_id ? `/cong-no/phai-tra/${x.payable_id}` : undefined, amount: Number(x.amount), method: x.method, status: x.status, reconciled: !!x.reconciled_at })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.code.localeCompare(a.code));

  const confirmed = lines.filter((l) => l.status === "confirmed");
  const totalIn = confirmed.filter((l) => l.kind === "in").reduce((s, l) => s + l.amount, 0);
  const totalOut = confirmed.filter((l) => l.kind === "out").reduce((s, l) => s + l.amount, 0);
  const unrec = confirmed.filter((l) => !l.reconciled).length;
  const drafts = lines.filter((l) => l.status === "draft").length;

  return (
    <div className="space-y-4">
      <form className="flex flex-col md:flex-row md:items-end gap-3 bg-surface border border-line rounded-lg p-4 shadow-card">
        <div><label className="block text-[13px] font-medium mb-2">Từ ngày</label><input type="date" name="from" defaultValue={fromDate} className="h-9 px-3 border border-line rounded" /></div>
        <div><label className="block text-[13px] font-medium mb-2">Đến ngày</label><input type="date" name="to" defaultValue={toDate} className="h-9 px-3 border border-line rounded" /></div>
        <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
          <input type="checkbox" name="unreconciled" value="1" defaultChecked={!!sp.unreconciled} className="accent-gold" /> Chỉ phiếu chưa đối soát
        </label>
        <button className="h-9 px-4 rounded border border-line hover:border-gold">Xem</button>
      </form>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Tổng thu" value={formatMoneyShort(totalIn)} icon="south_west" hint={formatVnd(totalIn)} />
        <KpiCard accent label="Tổng chi" value={formatMoneyShort(totalOut)} icon="north_east" hint={formatVnd(totalOut)} />
        <KpiCard label="Chênh lệch" value={formatMoneyShort(totalIn - totalOut)} icon="balance" tone={totalIn - totalOut < 0 ? "danger" : undefined} />
        <KpiCard label="Cần xử lý" value={`${unrec} / ${drafts}`} icon="fact_check" hint="Chưa đối soát / phiếu nháp" />
      </div>

      <Card>
        <CardHeader title="Sổ thu chi" description={`${formatDate(fromDate)} – ${formatDate(toDate)}. Chỉ phiếu đã xác nhận được tính vào tổng.`}
          actions={can(p, "finance", "EXPORT") ? <ExportButtons report="cashbook" params={{ from: fromDate, to: toDate }} /> : undefined} />
        <Table>
          <THead><Th>Phiếu</Th><Th>Ngày</Th><Th>Đối tượng</Th><Th>Nội dung</Th><Th className="text-right">Thu</Th><Th className="text-right">Chi</Th><Th>Trạng thái</Th><Th /></THead>
          <tbody>
            {lines.map((l) => (
              <Tr key={l.kind + l.id} className={l.status === "cancelled" ? "opacity-50" : undefined}>
                <Td className="tnum font-medium whitespace-nowrap">{l.code}<div className="text-[11px] text-muted font-normal">{PAYMENT_METHOD[l.method]}</div></Td>
                <Td className="tnum">{formatDate(l.date)}</Td>
                <Td>{l.who}</Td>
                <Td className="max-w-64 truncate">{l.link ? <Link href={l.link} className="hover:underline">{l.detail}</Link> : l.detail}</Td>
                <Td className="text-right tnum text-success-ink font-semibold">{l.kind === "in" ? formatVnd(l.amount) : ""}</Td>
                <Td className="text-right tnum font-semibold">{l.kind === "out" ? formatVnd(l.amount) : ""}</Td>
                <Td><Badge tone={VOUCHER_STATUS[l.status].tone}>{VOUCHER_STATUS[l.status].label}</Badge>{l.reconciled && <div className="text-[11px] text-success-ink">✓ Đối soát</div>}</Td>
                <Td><VoucherRowActions table={l.kind === "in" ? "receipts" : "payments"} id={l.id} status={l.status} reconciled={l.reconciled}
                  canConfirm={can(p, "finance", "CONFIRM_PAYMENT")} canUpdate={can(p, "finance", "UPDATE")} /></Td>
              </Tr>
            ))}
            {!lines.length && <EmptyRow colSpan={8}>Không có phiếu trong kỳ</EmptyRow>}
          </tbody>
        </Table>
      </Card>

      {can(p, "finance", "CREATE") && (
        <Card>
          <CardHeader title="Lập phiếu chi khác" description="Lương, chi phí vận hành… Phiếu chi trả nhà cung cấp lập từ khoản phải trả." />
          <ActionForm action={createPayment} resetOnSuccess className="p-5 space-y-3">
            <FormGrid className="md:grid-cols-4">
              <SelectField name="category" label="Loại chi" options={options(EXPENSE_CATEGORY).filter((o) => o.value !== "supplier")} />
              <TextField name="payee_name" label="Người nhận" required className="md:col-span-2" />
              <TextField name="amount" label="Số tiền (đ)" required inputMode="numeric" />
              <SelectField name="method" label="Hình thức" options={options(PAYMENT_METHOD)} />
              <TextField name="paid_date" label="Ngày chi" type="date" required defaultValue={vnToday()} />
              <TextField name="reference" label="Chứng từ" />
              <TextField name="note" label="Ghi chú" />
            </FormGrid>
            <div className="flex flex-wrap items-center gap-3">
              {can(p, "finance", "CONFIRM_PAYMENT") && <label className="inline-flex items-center gap-2 text-[13px]"><input type="checkbox" name="confirm_now" value="1" defaultChecked className="accent-gold size-4" /> Xác nhận đã chi ngay</label>}
              <SubmitButton icon="payments">Lập phiếu chi</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
