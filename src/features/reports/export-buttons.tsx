import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { ReportKey } from "./keys";

/** Nút Xuất Excel / PDF. Dữ liệu xuất đúng phạm vi quyền của người dùng (RLS). */
export function ExportButtons({ report, params }: { report: ReportKey; params?: Record<string, string | undefined> }) {
  const qs = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v) as [string, string][]).toString();
  const suffix = qs ? `?${qs}` : "";
  return (
    <div className="flex gap-2">
      <a href={`/api/xuat/${report}${suffix}`} className={buttonClass("secondary", "sm")} download>
        <Icon name="table_view" className="text-[16px]" />Excel
      </a>
      <a href={`/in/bao-cao/${report}${suffix}`} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
        <Icon name="picture_as_pdf" className="text-[16px]" />PDF
      </a>
    </div>
  );
}
