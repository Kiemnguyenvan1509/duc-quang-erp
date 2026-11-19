import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { DateRangeForm, readRange } from "@/features/reports/date-range";
import { ExportButtons } from "@/features/reports/export-buttons";
import { canExport, REPORT_KEYS, reportMeta, type ReportKey, type ReportMeta } from "@/features/reports/keys";
import { requireUser } from "@/lib/auth/current-user";
import { canExportAny, canOpenSystemMenu } from "@/lib/auth/types";
import { navItemFor } from "@/lib/navigation";
import type { SearchParams } from "@/lib/query";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Báo cáo" };

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (!canOpenSystemMenu(user.permissions)) notFound();
  if (!canExportAny(user.permissions)) redirect("/he-thong/phan-quyen");
  const sp = await searchParams;
  const { from, to, period } = readRange(sp);

  const keys = REPORT_KEYS.filter((k) => canExport(user.permissions, k));
  const groups = new Map<string, ReportKey[]>();
  for (const k of keys) {
    const m = reportMeta(k).module;
    groups.set(m, [...(groups.get(m) ?? []), k]);
  }

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-line rounded-lg p-4 lg:p-6 shadow-card">
        <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">Báo cáo</h1>
        <p className="text-muted mt-1">
          Xuất Excel hoặc PDF theo đúng phạm vi dữ liệu của bạn. Báo cáo có kỳ dùng khoảng ngày bên dưới
          (đang chọn <span className="tnum">{formatDate(from)} – {formatDate(to)}</span>).
        </p>
      </div>
      <DateRangeForm from={from} to={to} period={period} basePath="/he-thong" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[...groups.entries()].map(([module, list]) => {
          const nav = navItemFor(module as ReportMeta["module"]);
          return (
            <Card key={module}>
              <CardHeader title={nav.label} />
              <ul className="divide-y divide-line">
                {list.map((k) => {
                  const m = reportMeta(k);
                  return (
                    <li key={k} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <div className="font-medium flex items-center gap-1.5">
                          <Icon name={nav.icon} className="text-[16px] text-gold-dark" />{m.title}
                        </div>
                        <div className="text-[12px] text-muted">{m.description}{m.dated ? " · theo kỳ" : " · số liệu hiện tại"}</div>
                      </div>
                      <ExportButtons report={k} params={m.dated ? { from, to } : undefined} />
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
