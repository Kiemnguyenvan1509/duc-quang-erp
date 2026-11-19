import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd } from "@/lib/utils";
import { PrintButton } from "../../print-button";

export const metadata: Metadata = { title: "In báo giá" };

export default async function PrintQuotation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("sales");
  const supabase = await createClient();
  const { data: q } = await supabase
    .from("quotations")
    .select("*, customer:customers(name, phone, address, contact_name, tax_code), owner:profiles!quotations_owner_id_fkey(full_name, phone, email)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!q) notFound();
  const { data: items } = await supabase.from("quotation_items").select("*").eq("quotation_id", id).order("sort_order");
  const afterDiscount = Math.max(Number(q.subtotal) - Number(q.discount), 0);
  const isDraft = !["approved", "sent", "accepted"].includes(q.status);

  return (
    <main className="bg-white min-h-screen text-[13px] leading-5 text-black">
      <PrintButton />
      <div className="max-w-[800px] mx-auto p-10 print:p-0 relative">
        {isDraft && (
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <span className="text-[96px] font-bold text-black/5 -rotate-30">BẢN NHÁP</span>
          </div>
        )}
        <header className="flex justify-between items-start border-b-2 border-gold pb-4">
          <div>
            <div className="text-[20px] font-bold uppercase">Đức Quang Elevator</div>
            <div className="text-muted">Lắp đặt · Bảo trì · Sửa chữa thang máy</div>
          </div>
          <div className="text-right">
            <div className="text-[22px] font-bold">BÁO GIÁ</div>
            <div className="tnum">Số: {q.code}</div>
            <div className="tnum">Ngày: {formatDate(q.created_at)}</div>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 my-6">
          <div>
            <div className="font-semibold uppercase text-[11px] text-muted mb-1">Kính gửi</div>
            <div className="font-semibold">{q.customer?.name}</div>
            {q.customer?.contact_name && <div>Người liên hệ: {q.customer.contact_name}</div>}
            <div>Điện thoại: {q.customer?.phone}</div>
            {q.customer?.address && <div>Địa chỉ: {q.customer.address}</div>}
            {q.customer?.tax_code && <div>MST: {q.customer.tax_code}</div>}
          </div>
          <div>
            <div className="font-semibold uppercase text-[11px] text-muted mb-1">Nhân viên phụ trách</div>
            <div className="font-semibold">{q.owner?.full_name}</div>
            {q.owner?.phone && <div>Điện thoại: {q.owner.phone}</div>}
            {q.owner?.email && <div>Email: {q.owner.email}</div>}
          </div>
        </section>

        <h1 className="text-[16px] font-semibold mb-3">{q.title}</h1>
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-canvas">
              {["STT", "Hạng mục", "ĐVT", "SL", "Đơn giá", "Thành tiền"].map((h) => (
                <th key={h} className="border border-line px-2 py-1.5 text-left text-[12px]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((it, i) => (
              <tr key={it.id}>
                <td className="border border-line px-2 py-1.5 text-center tnum">{i + 1}</td>
                <td className="border border-line px-2 py-1.5 whitespace-pre-line">{it.description}</td>
                <td className="border border-line px-2 py-1.5">{it.unit}</td>
                <td className="border border-line px-2 py-1.5 text-right tnum">{Number(it.quantity).toLocaleString("vi-VN")}</td>
                <td className="border border-line px-2 py-1.5 text-right tnum">{formatVnd(it.unit_price)}</td>
                <td className="border border-line px-2 py-1.5 text-right tnum">{formatVnd(it.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <Row label="Cộng" value={Number(q.subtotal)} />
            {Number(q.discount) > 0 && <Row label="Chiết khấu" value={-Number(q.discount)} />}
            <Row label={`Thuế VAT ${Number(q.vat_rate)}%`} value={Number(q.total) - afterDiscount} />
            <Row label="TỔNG CỘNG" value={Number(q.total)} strong />
          </tfoot>
        </table>

        {q.note && (
          <section className="mt-6">
            <div className="font-semibold mb-1">Điều kiện & ghi chú</div>
            <p className="whitespace-pre-line">{q.note}</p>
          </section>
        )}
        <p className="mt-4">Báo giá có hiệu lực đến ngày <strong className="tnum">{formatDate(q.valid_until)}</strong>.</p>

        <footer className="grid grid-cols-2 text-center mt-12">
          <div><div className="font-semibold">Khách hàng xác nhận</div><div className="text-muted text-[12px]">(Ký, ghi rõ họ tên)</div></div>
          <div><div className="font-semibold">Đại diện Đức Quang Elevator</div><div className="text-muted text-[12px]">(Ký, đóng dấu)</div></div>
        </footer>
      </div>
    </main>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <tr>
      <td colSpan={5} className={`border border-line px-2 py-1.5 text-right ${strong ? "font-bold" : ""}`}>{label}</td>
      <td className={`border border-line px-2 py-1.5 text-right tnum ${strong ? "font-bold" : ""}`}>{formatVnd(value)}</td>
    </tr>
  );
}
