import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { ActionForm, FormGrid, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { BackLink } from "@/components/ui/misc";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { updateItem } from "@/features/warehouse/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { formatQty, STOCK_VOUCHER_KIND } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatVnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Vật tư" };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("warehouse");
  const p = user.permissions;
  const supabase = await createClient();
  const { data: item } = await supabase.from("items").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!item) notFound();

  const { data: moves } = await supabase.from("stock_movements")
    .select("id, delta, balance_after, moved_at, voucher:stock_vouchers(id, code, kind, reason), actor:profiles!stock_movements_created_by_fkey(full_name)")
    .eq("item_id", id).order("moved_at", { ascending: false }).limit(100);
  const { data: pending } = await supabase.from("stock_voucher_lines")
    .select("quantity, voucher:stock_vouchers!inner(id, code, kind, status)")
    .eq("item_id", id).in("voucher.status", ["draft", "pending_approval"]).eq("voucher.kind", "issue").is("voucher.deleted_at", null);
  const reserved = (pending ?? []).reduce((s, l) => s + Number(l.quantity), 0);
  const isLow = Number(item.min_stock) > 0 && Number(item.on_hand) < Number(item.min_stock);
  const canEdit = can(p, "warehouse", "UPDATE");

  return (
    <div className="space-y-4">
      <BackLink href="/kho">Tồn kho</BackLink>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{item.code}</span>
            {item.category && <Badge>{item.category}</Badge>}
            {isLow && <Badge tone="danger">Dưới định mức</Badge>}
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">{item.name}</h1>
          <p className="text-muted">{[item.spec, item.location && `Kệ ${item.location}`].filter(Boolean).join(" · ") || "—"}</p>
        </div>
        {can(p, "warehouse", "DELETE") && <SoftDeleteForm table="items" id={id} redirectTo="/kho" />}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Tồn hiện tại" value={formatQty(item.on_hand)} unit={item.unit} tone={isLow ? "danger" : undefined} />
        <KpiCard label="Định mức tối thiểu" value={Number(item.min_stock) > 0 ? formatQty(item.min_stock) : "—"} unit={item.unit} />
        <KpiCard label="Đang chờ xuất" value={formatQty(reserved)} unit={item.unit} hint={`${pending?.length ?? 0} phiếu nháp / chờ duyệt`} />
        <KpiCard label="Giá trị tồn" value={formatVnd(Number(item.on_hand) * Number(item.unit_cost))} hint={`Đơn giá ${formatVnd(Number(item.unit_cost))}`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title="Thẻ kho" description="100 phát sinh gần nhất" />
          {p.warehouse?.VIEW === "ALL" ? (
            <Table>
              <THead><Th>Thời gian</Th><Th>Phiếu</Th><Th>Diễn giải</Th><Th className="text-right">Nhập</Th><Th className="text-right">Xuất</Th><Th className="text-right">Tồn</Th></THead>
              <tbody>
                {(moves ?? []).map((m) => (
                  <Tr key={m.id}>
                    <Td className="tnum whitespace-nowrap">{formatDateTime(m.moved_at)}</Td>
                    <Td className="whitespace-nowrap">
                      {m.voucher && <Link href={`/kho/phieu/${m.voucher.id}`} className="tnum font-medium hover:underline">{m.voucher.code}</Link>}
                      <div className="text-[11px] text-muted">{m.voucher && STOCK_VOUCHER_KIND[m.voucher.kind].short}</div>
                    </Td>
                    <Td className="max-w-64 truncate text-muted">{m.voucher?.reason}{m.actor && <div className="text-[11px]">{m.actor.full_name}</div>}</Td>
                    <Td className="text-right tnum text-success-ink">{Number(m.delta) > 0 ? formatQty(m.delta) : ""}</Td>
                    <Td className="text-right tnum">{Number(m.delta) < 0 ? formatQty(-Number(m.delta)) : ""}</Td>
                    <Td className="text-right tnum font-semibold">{formatQty(m.balance_after)}</Td>
                  </Tr>
                ))}
                {!moves?.length && <EmptyRow colSpan={6}>Chưa có phát sinh</EmptyRow>}
              </tbody>
            </Table>
          ) : <p className="p-5 text-muted">Thẻ kho chỉ hiển thị cho bộ phận kho và quản lý.</p>}
        </Card>

        {canEdit && (
          <Card>
            <CardHeader title="Thông tin vật tư" description="Tồn kho chỉ thay đổi qua phiếu nhập / xuất / kiểm kê." />
            <ActionForm action={updateItem} className="p-5 space-y-4">
              <input type="hidden" name="id" value={id} />
              <FormGrid className="md:grid-cols-1">
                <TextField name="name" label="Tên vật tư" required defaultValue={item.name} />
                <TextField name="category" label="Nhóm" defaultValue={item.category ?? ""} />
                <TextField name="spec" label="Quy cách / mã hãng" defaultValue={item.spec ?? ""} />
                <div className="grid grid-cols-2 gap-3">
                  <TextField name="unit" label="Đơn vị tính" required defaultValue={item.unit} />
                  <TextField name="location" label="Vị trí kệ" defaultValue={item.location ?? ""} />
                  <TextField name="min_stock" label="Định mức tối thiểu" inputMode="decimal" defaultValue={String(Number(item.min_stock))} />
                  <TextField name="unit_cost" label="Đơn giá (đ)" inputMode="numeric" defaultValue={String(Number(item.unit_cost))} />
                </div>
                <TextAreaField name="note" label="Ghi chú" rows={2} defaultValue={item.note ?? ""} />
              </FormGrid>
              <SubmitButton icon="save">Lưu</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}
