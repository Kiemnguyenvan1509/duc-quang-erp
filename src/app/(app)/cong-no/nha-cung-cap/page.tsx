import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { createPayable, createSupplier } from "@/features/finance/actions";
import { requireFinanceAll } from "@/features/finance/guard";
import { can } from "@/lib/auth/types";
import { DEBT_STATUS, isOverdue } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Công nợ nhà cung cấp" };

export default async function SuppliersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireFinanceAll();
  const sp = await searchParams;
  const today = vnToday();
  const supabase = await createClient();
  const canCreate = can(user.permissions, "finance", "CREATE");

  let payQ = supabase
    .from("payables")
    .select("id, code, description, invoice_no, amount, paid_amount, due_date, status, supplier:suppliers(id, name)")
    .is("deleted_at", null).order("due_date", { ascending: true, nullsFirst: false }).limit(300);
  if (!sp.all) payQ = payQ.in("status", ["unpaid", "partial"]);
  if (sp.supplier) payQ = payQ.eq("supplier_id", sp.supplier);
  const [{ data: suppliers }, { data: payables }, { data: openTotals }] = await Promise.all([
    supabase.from("suppliers").select("id, code, name, phone, tax_code").is("deleted_at", null).order("name"),
    payQ,
    supabase.from("payables").select("supplier_id, amount, paid_amount").is("deleted_at", null).in("status", ["unpaid", "partial"]).limit(1000),
  ]);
  const bySupplier = new Map<string, number>();
  for (const p of openTotals ?? []) {
    bySupplier.set(p.supplier_id, (bySupplier.get(p.supplier_id) ?? 0) + Number(p.amount) - Number(p.paid_amount));
  }
  const hrefFor = (next: { all?: string; supplier?: string }) => {
    const q = new URLSearchParams();
    if (next.all) q.set("all", "1");
    if (next.supplier) q.set("supplier", next.supplier);
    const s = q.toString();
    return s ? `/cong-no/nha-cung-cap?${s}` : "/cong-no/nha-cung-cap";
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <Card className="xl:col-span-2">
        <CardHeader title="Khoản phải trả" description={sp.all ? "Tất cả khoản phải trả" : "Các khoản còn phải trả"}
          actions={
            <div className="flex items-center gap-3 text-[13px]">
              {sp.supplier && <Link href={hrefFor({ all: sp.all })} className="text-muted hover:text-ink hover:underline">Bỏ lọc NCC</Link>}
              <Link href={hrefFor({ all: sp.all ? undefined : "1", supplier: sp.supplier })} className="text-gold-dark hover:underline">
                {sp.all ? "Chỉ còn nợ" : "Xem tất cả"}
              </Link>
            </div>
          } />
        <Table>
          <THead><Th>Khoản phải trả</Th><Th>Nhà cung cấp</Th><Th>Hạn</Th><Th className="text-right">Còn phải trả</Th><Th>Trạng thái</Th></THead>
          <tbody>
            {(payables ?? []).map((p) => {
              const od = isOverdue(p, today);
              return (
                <Tr key={p.id}>
                  <Td><CellLink href={`/cong-no/phai-tra/${p.id}`} sub={`${p.code}${p.invoice_no ? ` · HĐ ${p.invoice_no}` : ""}`}>{p.description}</CellLink></Td>
                  <Td>{p.supplier?.name}</Td>
                  <Td className={`tnum ${od ? "text-danger-ink font-semibold" : ""}`}>{formatDate(p.due_date)}</Td>
                  <Td className="text-right tnum font-semibold">{formatVnd(Number(p.amount) - Number(p.paid_amount))}</Td>
                  <Td><Badge tone={od ? "danger" : DEBT_STATUS[p.status].tone}>{DEBT_STATUS[p.status].label}</Badge></Td>
                </Tr>
              );
            })}
            {!payables?.length && <EmptyRow colSpan={5}>Không có khoản phải trả</EmptyRow>}
          </tbody>
        </Table>
        {canCreate && !!suppliers?.length && (
          <ActionForm action={createPayable} className="p-4 border-t border-line bg-surface-low/50 space-y-3">
            <div className="text-[13px] font-semibold">Ghi nhận khoản phải trả mới</div>
            <FormGrid className="md:grid-cols-3">
              <SelectField name="supplier_id" label="Nhà cung cấp" required placeholder="— Chọn —" options={(suppliers ?? []).map((s) => ({ value: s.id, label: s.name }))} defaultValue={sp.supplier} />
              <TextField name="description" label="Nội dung" required className="md:col-span-2" placeholder="Mua cáp tải, bo mạch…" />
              <TextField name="invoice_no" label="Số hóa đơn" />
              <TextField name="amount" label="Số tiền (đ)" required inputMode="numeric" />
              <TextField name="due_date" label="Hạn thanh toán" type="date" defaultValue={vnToday(30)} />
            </FormGrid>
            <SubmitButton icon="add">Ghi nhận</SubmitButton>
          </ActionForm>
        )}
      </Card>

      <Card className="self-start">
        <CardHeader title="Nhà cung cấp" description={`${suppliers?.length ?? 0} nhà cung cấp`} />
        <ul className="divide-y divide-line">
          {(suppliers ?? []).map((s) => (
            <li key={s.id} className="px-4 py-2.5 flex justify-between gap-3">
              <div className="min-w-0">
                <Link href={hrefFor({ all: "1", supplier: s.id })} className="font-medium hover:underline truncate block">{s.name}</Link>
                <div className="text-[12px] text-muted">{[s.code, s.phone, s.tax_code && `MST ${s.tax_code}`].filter(Boolean).join(" · ")}</div>
              </div>
              <span className="tnum text-[13px] font-semibold whitespace-nowrap">{bySupplier.get(s.id) ? formatVnd(bySupplier.get(s.id)!) : "—"}</span>
            </li>
          ))}
          {!suppliers?.length && <li className="px-4 py-6 text-center text-muted">Chưa có nhà cung cấp</li>}
        </ul>
        {canCreate && (
          <ActionForm action={createSupplier} resetOnSuccess className="p-4 border-t border-line space-y-3">
            <div className="text-[13px] font-semibold">Thêm nhà cung cấp</div>
            <TextField name="name" label="Tên" required />
            <div className="grid grid-cols-2 gap-3">
              <TextField name="phone" label="Điện thoại" />
              <TextField name="tax_code" label="Mã số thuế" />
            </div>
            <TextField name="bank_info" label="Tài khoản ngân hàng" />
            <TextField name="address" label="Địa chỉ" />
            <SubmitButton size="sm" icon="add_business">Thêm</SubmitButton>
          </ActionForm>
        )}
      </Card>
    </div>
  );
}
