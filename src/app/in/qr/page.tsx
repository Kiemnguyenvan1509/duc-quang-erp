import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { appOrigin, getSettings } from "@/features/settings";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "../print-button";

export const metadata: Metadata = { title: "In tem QR thang máy" };

const UUID = /^[0-9a-f-]{36}$/i;

/** Tem QR dán trong cabin / cửa tầng: ?ids=a,b,c hoặc ?customer=<id> (mọi thang của khách). */
export default async function QrLabels({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("elevators");
  const sp = await searchParams;
  const ids = (sp.ids ?? "").split(",").filter((x) => UUID.test(x));
  const supabase = await createClient();
  let q = supabase.from("elevators").select("id, code, location, public_token, brand, customer:customers(name)").is("deleted_at", null).order("code").limit(200);
  if (ids.length) q = q.in("id", ids);
  else if (sp.customer && UUID.test(sp.customer)) q = q.eq("customer_id", sp.customer);
  else q = q.eq("id", "00000000-0000-0000-0000-000000000000");
  const [{ data: els }, origin, { company_hotline }] = await Promise.all([q, appOrigin(), getSettings(["company_hotline"] as const)]);

  return (
    <main className="bg-white min-h-screen text-black">
      <style>{"@page { size: A4; margin: 8mm }"}</style>
      <PrintButton />
      <div className="p-6 print:p-0 grid grid-cols-3 gap-4 print:gap-3 max-w-[210mm] mx-auto">
        {(els ?? []).map((e) => (
          <div key={e.id} className="border-2 border-charcoal rounded-lg p-3 text-center break-inside-avoid">
            <div className="text-[11px] font-bold uppercase tracking-wide">Đức Quang Elevator</div>
            <div className="text-[13px] font-bold uppercase mt-1 text-danger-ink">Quét mã để báo sự cố</div>
            <QrCode value={`${origin}/qr/${e.public_token}`} label={`QR ${e.code}`} className="w-[36mm] mx-auto my-2" />
            <div className="tnum text-[15px] font-bold">{e.code}</div>
            <div className="text-[11px] leading-tight">{[e.customer?.name, e.location].filter(Boolean).join(" · ")}</div>
            {company_hotline && <div className="mt-1.5 text-[12px] font-semibold">Khẩn cấp gọi: <span className="tnum">{company_hotline}</span></div>}
          </div>
        ))}
        {!els?.length && <p className="col-span-3 text-center text-muted py-10">Chưa chọn thang máy để in tem.</p>}
      </div>
    </main>
  );
}
