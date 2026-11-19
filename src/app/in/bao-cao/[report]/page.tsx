import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { totalsRow } from "@/features/reports/definitions";
import { displayCell, NUMERIC_TYPES as NUMERIC } from "@/features/reports/format";
import { runReport } from "@/features/reports/run";
import type { SearchParams } from "@/lib/query";
import { cn } from "@/lib/utils";
import { PrintButton } from "../../print-button";

export const metadata: Metadata = { title: "Báo cáo" };

/** Bản in báo cáo — dùng "In / Lưu PDF" của trình duyệt để xuất PDF. */
export default async function PrintReport({ params, searchParams }: { params: Promise<{ report: string }>; searchParams: SearchParams }) {
  const { report } = await params;
  const res = await runReport(report, await searchParams);
  if (!res.ok) {
    if (res.status === 401) redirect("/login");
    notFound();
  }
  const t = totalsRow(res.columns, res.rows);

  return (
    <main className="bg-white min-h-screen text-[11px] leading-4 text-black">
      <style>{"@page { size: A4 landscape; margin: 10mm }"}</style>
      <PrintButton />
      <div className="p-8 print:p-0">
        <header className="border-b-2 border-gold pb-3 mb-4">
          <div className="text-[16px] font-bold uppercase">Đức Quang Elevator · {res.title}</div>
          <div className="text-muted">{res.subtitle}</div>
        </header>
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-canvas">
              <th className="border border-line px-1.5 py-1 text-left">#</th>
              {res.columns.map((c) => <th key={c.key} className={cn("border border-line px-1.5 py-1 text-left", c.type && NUMERIC.has(c.type) && "text-right")}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {res.rows.map((r, i) => (
              <tr key={i} className="break-inside-avoid">
                <td className="border border-line px-1.5 py-0.5 tnum text-muted">{i + 1}</td>
                {res.columns.map((c) => <td key={c.key} className={cn("border border-line px-1.5 py-0.5", c.type && NUMERIC.has(c.type) && "text-right tnum")}>{displayCell(c, r[c.key])}</td>)}
              </tr>
            ))}
            {!res.rows.length && <tr><td colSpan={res.columns.length + 1} className="border border-line px-2 py-4 text-center text-muted">Không có dữ liệu</td></tr>}
            {t && res.rows.length > 0 && (
              <tr className="font-semibold bg-canvas">
                <td className="border border-line" />
                {res.columns.map((c) => <td key={c.key} className={cn("border border-line px-1.5 py-1", c.type && NUMERIC.has(c.type) && "text-right tnum")}>{displayCell(c, t[c.key])}</td>)}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
