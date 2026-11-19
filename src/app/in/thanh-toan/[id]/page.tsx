import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaymentQr } from "@/features/finance/payment-qr";
import { getSettings } from "@/features/settings";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";
import { PrintButton } from "../../print-button";
import { Sign } from "../../sign";

export const metadata: Metadata = { title: "Giấy báo thanh toán" };

/** Giấy báo thanh toán gửi khách, kèm mã VietQR. */
export default async function PaymentNotice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("finance");
  const supabase = await createClient();
  const { data: r } = await supabase.from("receivables")
    .select("code, description, amount, paid_amount, due_date, status, customer:customers(name, address, contact_name, phone, tax_code), contract:contracts(code, title)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!r) notFound();
  const left = Number(r.amount) - Number(r.paid_amount);
  const { company_hotline } = await getSettings(["company_hotline"] as const);
  const qr = left > 0 && r.status !== "cancelled" ? await PaymentQr({ code: r.code, amount: left }) : null;

  return (
    <main className="bg-white min-h-screen text-[13px] leading-5 text-black">
      <PrintButton />
      <div className="max-w-[760px] mx-auto p-10 print:p-0">
        <header className="flex justify-between items-start border-b-2 border-gold pb-4">
          <div>
            <div className="text-[20px] font-bold uppercase">Đức Quang Elevator</div>
            <div className="text-muted">Lắp đặt · Bảo trì · Sửa chữa thang máy{company_hotline && ` · Hotline ${company_hotline}`}</div>
          </div>
          <div className="text-right">
            <div className="text-[18px] font-bold uppercase">Giấy báo thanh toán</div>
            <div className="tnum">Số: {r.code}</div>
            <div className="tnum">Ngày: {formatDate(vnToday())}</div>
          </div>
        </header>

        <section className="my-5 space-y-1">
          <div>Kính gửi: <strong>{r.customer?.name}</strong></div>
          {r.customer?.address && <div>Địa chỉ: {r.customer.address}</div>}
          {r.customer?.tax_code && <div>Mã số thuế: {r.customer.tax_code}</div>}
          {(r.customer?.contact_name || r.customer?.phone) && (
            <div>Người liên hệ: {[r.customer.contact_name, r.customer.phone].filter(Boolean).join(" · ")}</div>
          )}
        </section>

        <p>Đức Quang Elevator trân trọng thông báo khoản thanh toán sau:</p>
        <table className="w-full border-collapse my-3">
          <tbody>
            {[
              ["Nội dung", r.description],
              ["Hợp đồng", r.contract ? `${r.contract.code} · ${r.contract.title}` : "—"],
              ["Số tiền", formatVnd(r.amount)],
              ["Đã thanh toán", formatVnd(r.paid_amount)],
              ["Số tiền cần thanh toán", formatVnd(left)],
              ["Hạn thanh toán", formatDate(r.due_date)],
            ].map(([k, v]) => (
              <tr key={k}><td className="border border-line px-3 py-1.5 w-56 bg-canvas font-medium">{k}</td><td className="border border-line px-3 py-1.5 tnum">{v}</td></tr>
            ))}
          </tbody>
        </table>

        {qr ? (
          <section className="border border-line rounded p-4 mt-4">
            <div className="font-semibold mb-3">Chuyển khoản nhanh: mở app ngân hàng, quét mã QR bên dưới</div>
            {qr}
            <p className="text-[12px] text-muted mt-3">Vui lòng giữ nguyên nội dung chuyển khoản để Đức Quang ghi nhận thanh toán chính xác.</p>
          </section>
        ) : left > 0 && r.status !== "cancelled" && <p className="text-muted">Thông tin tài khoản nhận tiền chưa được cấu hình.</p>}

        <footer className="grid grid-cols-2 text-center mt-12">
          <div />
          <Sign title="Kế toán" />
        </footer>
      </div>
    </main>
  );
}
