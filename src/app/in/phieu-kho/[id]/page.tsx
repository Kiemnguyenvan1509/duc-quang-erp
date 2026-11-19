import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";
import { formatQty, STOCK_VOUCHER_KIND, STOCK_VOUCHER_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatVnd } from "@/lib/utils";
import { PrintButton } from "../../print-button";
import { Sign } from "../../sign";

export const metadata: Metadata = { title: "Phiếu kho" };

export default async function PrintStockVoucher({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("warehouse");
  const supabase = await createClient();
  const { data: v } = await supabase.from("stock_vouchers")
    .select("*, supplier:suppliers(name), work_order:work_orders(code, title), requester:profiles!stock_vouchers_requested_by_fkey(full_name), creator:profiles!stock_vouchers_created_by_fkey(full_name), approver:profiles!stock_vouchers_approved_by_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!v) notFound();
  const { data: lines } = await supabase.from("stock_voucher_lines").select("*, item:items(code, name, unit, unit_cost)").eq("voucher_id", id).order("created_at");
  const isCount = v.kind === "adjustment";
  const total = (lines ?? []).reduce((s, l) => s + Number(l.quantity) * Number(l.unit_cost ?? l.item?.unit_cost ?? 0), 0);
  const head = isCount ? ["STT", "Mã", "Vật tư", "ĐVT", "Sổ sách", "Thực tế", "Chênh lệch"] : ["STT", "Mã", "Vật tư", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền"];

  return (
    <main className="bg-white min-h-screen text-[13px] leading-5 text-black">
      <PrintButton />
      <div className="max-w-[800px] mx-auto p-10 print:p-0">
        <header className="flex justify-between items-start border-b-2 border-gold pb-4">
          <div>
            <div className="text-[20px] font-bold uppercase">Đức Quang Elevator</div>
            <div className="text-muted">Kho vật tư</div>
          </div>
          <div className="text-right">
            <div className="text-[18px] font-bold uppercase">{STOCK_VOUCHER_KIND[v.kind].label}</div>
            <div className="tnum">Số: {v.code}</div>
            <div className="tnum">Ngày: {formatDate(v.voucher_date)}</div>
            {v.status !== "approved" && <div className="text-danger-ink font-semibold">{STOCK_VOUCHER_STATUS[v.status].label}</div>}
          </div>
        </header>

        <section className="my-5 space-y-1">
          {v.supplier && <div>Nhà cung cấp: <strong>{v.supplier.name}</strong></div>}
          {v.requester && v.kind === "issue" && <div>Người nhận: <strong>{v.requester.full_name}</strong></div>}
          {v.work_order && <div>Phiếu công việc: {v.work_order.code} · {v.work_order.title}</div>}
          <div>Lý do: {v.reason ?? "—"}</div>
        </section>

        <table className="w-full border-collapse">
          <thead><tr className="bg-canvas">{head.map((h) => <th key={h} className="border border-line px-2 py-1 text-left text-[12px]">{h}</th>)}</tr></thead>
          <tbody>
            {(lines ?? []).map((l, i) => {
              const price = Number(l.unit_cost ?? l.item?.unit_cost ?? 0);
              const book = Number(l.system_qty ?? 0);
              return (
                <tr key={l.id}>
                  <td className="border border-line px-2 py-1 text-center tnum">{i + 1}</td>
                  <td className="border border-line px-2 py-1 tnum">{l.item?.code}</td>
                  <td className="border border-line px-2 py-1">{l.item?.name}</td>
                  <td className="border border-line px-2 py-1">{l.item?.unit}</td>
                  {isCount ? (
                    <>
                      <td className="border border-line px-2 py-1 text-right tnum">{l.system_qty == null ? "" : formatQty(book)}</td>
                      <td className="border border-line px-2 py-1 text-right tnum">{formatQty(l.quantity)}</td>
                      <td className="border border-line px-2 py-1 text-right tnum">{l.system_qty == null ? "" : formatQty(Number(l.quantity) - book)}</td>
                    </>
                  ) : (
                    <>
                      <td className="border border-line px-2 py-1 text-right tnum">{formatQty(l.quantity)}</td>
                      <td className="border border-line px-2 py-1 text-right tnum">{formatVnd(price)}</td>
                      <td className="border border-line px-2 py-1 text-right tnum">{formatVnd(price * Number(l.quantity))}</td>
                    </>
                  )}
                </tr>
              );
            })}
            {!isCount && (
              <tr className="font-semibold"><td colSpan={6} className="border border-line px-2 py-1 text-right">Tổng cộng</td><td className="border border-line px-2 py-1 text-right tnum">{formatVnd(total)}</td></tr>
            )}
          </tbody>
        </table>

        <footer className="grid grid-cols-3 text-center mt-12 gap-4">
          <Sign title="Người lập phiếu" name={v.creator?.full_name} />
          <Sign title={v.kind === "issue" ? "Người nhận" : v.kind === "receipt" ? "Người giao hàng" : "Thủ kho"} name={v.kind === "issue" ? v.requester?.full_name : undefined} />
          <Sign title={v.kind === "receipt" ? "Thủ kho" : "Giám đốc duyệt"} name={v.approver?.full_name} sub={v.approved_at ? formatDateTime(v.approved_at) : undefined} />
        </footer>
      </div>
    </main>
  );
}

