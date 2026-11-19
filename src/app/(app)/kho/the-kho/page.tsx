import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { ExportButtons } from "@/features/reports/export-buttons";
import { DateRangeForm, readRange } from "@/features/reports/date-range";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { formatQty, STOCK_VOUCHER_KIND } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, vnDayEnd, vnDayStart } from "@/lib/utils";

export const metadata: Metadata = { title: "Thẻ kho" };

export default async function MovementsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("warehouse");
  if (user.permissions.warehouse?.VIEW !== "ALL") notFound();
  const sp = await searchParams;
  const { from, to } = readRange(sp);
  const supabase = await createClient();
  const { data } = await supabase.from("stock_movements")
    .select("id, delta, balance_after, moved_at, item:items(id, code, name, unit), voucher:stock_vouchers(id, code, kind, reason)")
    .gte("moved_at", vnDayStart(from).toISOString()).lte("moved_at", vnDayEnd(to).toISOString())
    .order("moved_at", { ascending: false }).limit(500);
  const rows = data ?? [];

  return (
    <div className="space-y-4">
      <DateRangeForm from={from} to={to} />
      <Card>
        <CardHeader title="Nhập – xuất trong kỳ" description={`${rows.length} phát sinh${rows.length === 500 ? " (hiển thị 500 dòng gần nhất, xuất Excel để xem đủ)" : ""}`}
          actions={can(user.permissions, "warehouse", "EXPORT") ? <ExportButtons report="stock_movements" params={{ from, to }} /> : undefined} />
        <Table>
          <THead><Th>Thời gian</Th><Th>Vật tư</Th><Th>Phiếu</Th><Th>Diễn giải</Th><Th className="text-right">Nhập</Th><Th className="text-right">Xuất</Th><Th className="text-right">Tồn sau</Th></THead>
          <tbody>
            {rows.map((m) => (
              <Tr key={m.id}>
                <Td className="tnum whitespace-nowrap">{formatDateTime(m.moved_at)}</Td>
                <Td><Link href={`/kho/vat-tu/${m.item?.id}`} className="font-medium hover:underline">{m.item?.name}</Link><div className="text-[12px] text-muted tnum">{m.item?.code}</div></Td>
                <Td className="whitespace-nowrap">{m.voucher && <Link href={`/kho/phieu/${m.voucher.id}`} className="tnum hover:underline">{m.voucher.code}</Link>}<div className="text-[11px] text-muted">{m.voucher && STOCK_VOUCHER_KIND[m.voucher.kind].short}</div></Td>
                <Td className="max-w-64 truncate text-muted">{m.voucher?.reason}</Td>
                <Td className="text-right tnum text-success-ink">{Number(m.delta) > 0 ? formatQty(m.delta) : ""}</Td>
                <Td className="text-right tnum">{Number(m.delta) < 0 ? formatQty(-Number(m.delta)) : ""}</Td>
                <Td className="text-right tnum font-semibold">{formatQty(m.balance_after)} <span className="font-normal text-muted text-[12px]">{m.item?.unit}</span></Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow colSpan={7}>Không có phát sinh trong kỳ</EmptyRow>}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
