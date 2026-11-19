import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { FilterBar } from "@/components/ui/misc";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { getOpenReceivables, remain } from "@/features/finance/queries";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Công nợ khách hàng" };

export default async function CustomerDebtsPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("finance");
  const sp = await searchParams;
  const today = vnToday();
  const open = await getOpenReceivables();

  type Row = { id: string; name: string; code: string; count: number; remain: number; overdue: number; nextDue: string | null; contracts: Set<string> };
  const map = new Map<string, Row>();
  for (const r of open) {
    if (!r.customer) continue;
    const row = map.get(r.customer.id) ?? { id: r.customer.id, name: r.customer.name, code: r.customer.code, count: 0, remain: 0, overdue: 0, nextDue: null, contracts: new Set<string>() };
    row.count++;
    row.remain += remain(r);
    if (r.due_date && r.due_date < today) row.overdue += remain(r);
    if (r.due_date && r.due_date >= today && (!row.nextDue || r.due_date < row.nextDue)) row.nextDue = r.due_date;
    if (r.description) row.contracts.add(r.description.split(" · ")[0]);
    map.set(r.customer.id, row);
  }
  const q = sp.q?.toLowerCase().trim();
  let rows = [...map.values()].filter((r) => !q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q));
  if (sp.overdue) rows = rows.filter((r) => r.overdue > 0);
  rows.sort((a, b) => b.overdue - a.overdue || b.remain - a.remain);
  const sum = rows.reduce((s, r) => s + r.remain, 0);
  const sumOverdue = rows.reduce((s, r) => s + r.overdue, 0);

  return (
    <Card>
      <div className="px-4 pt-4">
        <h1 className="text-[20px] leading-7 font-semibold">Công nợ theo khách hàng</h1>
        <p className="text-[12px] text-muted">Tổng hợp các khoản còn nợ của từng khách, theo từng hợp đồng.</p>
      </div>
      <FilterBar q={sp.q} placeholder="Tìm tên, mã khách hàng…">
        <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
          <input type="checkbox" name="overdue" value="1" defaultChecked={!!sp.overdue} className="accent-gold" /> Chỉ khách có nợ quá hạn
        </label>
      </FilterBar>
      <Table>
        <THead><Th>Khách hàng</Th><Th>Chứng từ</Th><Th className="text-right">Số khoản</Th><Th>Hạn gần nhất</Th><Th className="text-right">Còn nợ</Th><Th className="text-right">Quá hạn</Th></THead>
        <tbody>
          {rows.map((r) => (
            <Tr key={r.id}>
              <Td><CellLink href={`/cong-no/phai-thu?customer=${r.id}&view=open`} sub={r.code}>{r.name}</CellLink></Td>
              <Td className="text-[12px] text-muted max-w-56 truncate">{[...r.contracts].join(", ")}</Td>
              <Td className="text-right tnum">{r.count}</Td>
              <Td className="tnum">{formatDate(r.nextDue)}</Td>
              <Td className="text-right tnum font-semibold">{formatVnd(r.remain)}</Td>
              <Td className={`text-right tnum ${r.overdue ? "text-danger-ink font-semibold" : "text-muted"}`}>{r.overdue ? formatVnd(r.overdue) : "—"}</Td>
            </Tr>
          ))}
          {!rows.length && <EmptyRow colSpan={6}>Không có công nợ</EmptyRow>}
        </tbody>
        {!!rows.length && (
          <tfoot className="border-t border-line">
            <tr className="font-semibold">
              <td colSpan={4} className="px-4 py-2.5 text-right">Tổng cộng {rows.length} khách</td>
              <td className="px-4 py-2.5 text-right tnum">{formatVnd(sum)}</td>
              <td className="px-4 py-2.5 text-right tnum text-danger-ink">{formatVnd(sumOverdue)}</td>
            </tr>
          </tfoot>
        )}
      </Table>
    </Card>
  );
}
