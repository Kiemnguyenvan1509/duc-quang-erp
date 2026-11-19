import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { aging, getOpenReceivables, remain } from "@/features/finance/queries";
import { requirePermission } from "@/lib/auth/guard";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoneyShort, formatVnd, vnMonthStart, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Công nợ & Thu chi" };

export default async function FinanceOverview() {
  const user = await requirePermission("finance");
  const all = user.permissions.finance?.VIEW === "ALL";
  const today = vnToday();
  const supabase = await createClient();

  const [open, totals, monthReceipts, payables] = await Promise.all([
    getOpenReceivables(),
    fetchAll((a, b) => supabase.from("receivables").select("amount, paid_amount, customer:customers!inner(id)").is("deleted_at", null).is("customer.deleted_at", null).neq("status", "cancelled").order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("receipts").select("amount").eq("status", "confirmed").gte("received_date", vnMonthStart()).order("id").range(a, b)),
    all
      ? fetchAll((a, b) => supabase.from("payables").select("amount, paid_amount, due_date, status").is("deleted_at", null).in("status", ["unpaid", "partial"]).order("id").range(a, b))
      : Promise.resolve([] as { amount: number; paid_amount: number; due_date: string | null; status: string }[]),
  ]);

  const total = totals.reduce((s, r) => s + Number(r.amount), 0);
  const paid = totals.reduce((s, r) => s + Number(r.paid_amount), 0);
  const outstanding = open.reduce((s, r) => s + remain(r), 0);
  const overdueRows = open.filter((r) => r.due_date && r.due_date < today);
  const overdue = overdueRows.reduce((s, r) => s + remain(r), 0);
  const age = aging(open, today);
  const collectedMonth = monthReceipts.reduce((s, r) => s + Number(r.amount), 0);

  const byCustomer = new Map<string, { id: string; name: string; remain: number; overdue: number }>();
  for (const r of open) {
    if (!r.customer) continue;
    const c = byCustomer.get(r.customer.id) ?? { id: r.customer.id, name: r.customer.name, remain: 0, overdue: 0 };
    c.remain += remain(r);
    if (r.due_date && r.due_date < today) c.overdue += remain(r);
    byCustomer.set(r.customer.id, c);
  }
  const top = [...byCustomer.values()].sort((a, b) => b.remain - a.remain).slice(0, 8);
  const dueSoon = open.filter((r) => r.due_date && r.due_date >= today && r.due_date <= vnToday(7));
  const payRemain = payables.reduce((s, r) => s + Number(r.amount) - Number(r.paid_amount), 0);
  const payOverdue = payables.filter((r) => r.due_date && r.due_date < today).reduce((s, r) => s + Number(r.amount) - Number(r.paid_amount), 0);

  const buckets = [
    { label: "Chưa đến hạn", value: age.current, tone: "bg-success" },
    { label: "Quá hạn 1–30 ngày", value: age.d30, tone: "bg-warning" },
    { label: "31–60 ngày", value: age.d60, tone: "bg-[#f97316]" },
    { label: "61–90 ngày", value: age.d90, tone: "bg-danger" },
    { label: "Trên 90 ngày", value: age.over90, tone: "bg-[#991b1b]" },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">Tổng công nợ</h1>
        <p className="text-muted">{all ? "Toàn công ty." : "Theo khách hàng bạn phụ trách. Chỉ Kế toán xác nhận tiền đã thu."}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard accent label="Tổng phải thu" value={formatMoneyShort(total)} icon="account_balance_wallet" hint={formatVnd(total)} />
        <KpiCard accent label="Đã thu" value={formatMoneyShort(paid)} icon="payments" hint={`Tháng này: ${formatMoneyShort(collectedMonth)}`} />
        <KpiCard accent label="Còn nợ" value={formatMoneyShort(outstanding)} icon="pending" hint={`${open.length} khoản đang mở`} />
        <KpiCard label="Nợ quá hạn" value={formatMoneyShort(overdue)} icon="warning" tone={overdue ? "danger" : undefined}
          hint={<Link href="/cong-no/phai-thu?view=overdue" className="underline">{overdueRows.length} khoản quá hạn</Link>} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <CardHeader title="Tuổi nợ phải thu" description="Phân theo số ngày quá hạn." />
          <div className="p-5 space-y-3">
            <div className="flex h-3 rounded-sm overflow-hidden bg-canvas">
              {buckets.map((b) => outstanding > 0 && b.value > 0 && (
                <div key={b.label} className={b.tone} style={{ width: `${(b.value / outstanding) * 100}%` }} title={`${b.label}: ${formatVnd(b.value)}`} />
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {buckets.map((b) => (
                <div key={b.label}>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted"><span className={`size-2 rounded-full ${b.tone}`} />{b.label}</div>
                  <div className="tnum font-semibold mt-0.5">{formatMoneyShort(b.value)}</div>
                </div>
              ))}
            </div>
          </div>
          <Table>
            <THead><Th>Khách hàng nợ nhiều nhất</Th><Th className="text-right">Còn nợ</Th><Th className="text-right">Quá hạn</Th></THead>
            <tbody>
              {top.map((c) => (
                <Tr key={c.id}>
                  <Td><CellLink href={`/cong-no/phai-thu?customer=${c.id}`}>{c.name}</CellLink></Td>
                  <Td className="text-right tnum">{formatVnd(c.remain)}</Td>
                  <Td className={`text-right tnum ${c.overdue ? "text-danger-ink font-semibold" : "text-muted"}`}>{c.overdue ? formatVnd(c.overdue) : "—"}</Td>
                </Tr>
              ))}
              {!top.length && <EmptyRow colSpan={3}>Không có công nợ</EmptyRow>}
            </tbody>
          </Table>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Đến hạn trong 7 ngày" />
            <ul className="divide-y divide-line">
              {dueSoon.slice(0, 10).map((r) => (
                <li key={r.id} className="px-4 py-2.5 flex justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/cong-no/phai-thu/${r.id}`} className="font-medium hover:underline truncate block">{r.customer?.name}</Link>
                    <p className="text-[12px] text-muted truncate">{r.description}</p>
                  </div>
                  <div className="text-right">
                    <div className="tnum text-[13px] font-semibold">{formatMoneyShort(remain(r))}</div>
                    <div className="tnum text-[11px] text-muted">{formatDate(r.due_date)}</div>
                  </div>
                </li>
              ))}
              {!dueSoon.length && <li className="px-4 py-6 text-center text-muted">Không có khoản nào</li>}
            </ul>
          </Card>
          {all && (
            <Card>
              <CardHeader title="Công nợ nhà cung cấp" />
              <div className="p-5 grid grid-cols-2 gap-4">
                <div><div className="text-[11px] uppercase font-semibold text-muted">Còn phải trả</div><div className="tnum text-[20px] font-bold">{formatMoneyShort(payRemain)}</div></div>
                <div><div className="text-[11px] uppercase font-semibold text-muted">Quá hạn</div><div className={`tnum text-[20px] font-bold ${payOverdue ? "text-danger-ink" : ""}`}>{formatMoneyShort(payOverdue)}</div></div>
              </div>
              <div className="px-5 pb-4"><Link className="text-[13px] text-gold-dark hover:underline" href="/cong-no/nha-cung-cap">Xem chi tiết →</Link></div>
            </Card>
          )}
          <p className="text-[12px] text-muted px-1"><Badge tone="gold">Tự động</Badge> Khoản phải thu được tạo khi đến kỳ thanh toán hợp đồng, hoặc khi phiếu sửa chữa có báo giá được nghiệm thu.</p>
        </div>
      </div>
    </div>
  );
}
