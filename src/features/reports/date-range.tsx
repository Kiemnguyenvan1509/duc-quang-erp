import Link from "next/link";
import { cn } from "@/lib/utils";
import { PERIODS, type Period } from "./period";

export { readRange } from "./period";

/** Chọn kỳ nhanh (ngày/tuần/tháng/quý/năm) hoặc khoảng ngày tùy chọn. Dùng form GET. */
export function DateRangeForm({
  from,
  to,
  period,
  basePath = "",
  extra,
  children,
}: {
  from: string;
  to: string;
  period?: Period;
  basePath?: string;
  extra?: Record<string, string | undefined>;
  children?: React.ReactNode;
}) {
  const keep = Object.fromEntries(Object.entries(extra ?? {}).filter(([, v]) => v)) as Record<string, string>;
  return (
    <div className="flex flex-col lg:flex-row lg:items-end gap-3 bg-surface border border-line rounded-lg p-4 shadow-card">
      <div className="flex flex-wrap gap-1">
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={`${basePath}?${new URLSearchParams({ ...keep, period: p.value })}`}
            className={cn(
              "h-9 px-3 inline-flex items-center rounded border text-[13px]",
              period === p.value ? "border-gold bg-gold/15 text-gold-ink font-semibold" : "border-line hover:border-gold",
            )}
          >
            {p.label}
          </Link>
        ))}
      </div>
      <form className="flex flex-wrap items-end gap-3 lg:ml-auto">
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <div><label className="block text-[12px] text-muted mb-1">Từ ngày</label><input key={from} type="date" name="from" defaultValue={from} className="h-9 px-3 border border-line rounded" /></div>
        <div><label className="block text-[12px] text-muted mb-1">Đến ngày</label><input key={to} type="date" name="to" defaultValue={to} className="h-9 px-3 border border-line rounded" /></div>
        {children}
        <button className="h-9 px-4 rounded border border-line hover:border-gold">Xem</button>
      </form>
    </div>
  );
}
