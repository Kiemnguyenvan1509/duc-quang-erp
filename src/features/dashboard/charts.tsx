import { cn, formatMoneyShort, formatVnd } from "@/lib/utils";

/** Màu biểu đồ đã kiểm tra (CVD, độ tương phản trên nền sáng). */
export const SERIES = { a: "#A8841F", b: "#3B6FB6" } as const;

const monthLabel = (m: string) => `T${Number(m.slice(5, 7))}/${m.slice(2, 4)}`;

/** Biểu đồ cột theo tháng (1 hoặc 2 chuỗi), có tooltip khi rê chuột và bảng số liệu. */
export function MonthBars({
  data,
  series,
}: {
  data: { month: string; [k: string]: number | string }[];
  series: { key: string; label: string; color: string }[];
}) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  return (
    <div className="p-5">
      {series.length > 1 && (
        <div className="flex gap-4 mb-3 text-[12px] text-muted">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-3 h-44 border-b border-line" role="img" aria-label={series.map((s) => s.label).join(", ") + " theo tháng"}>
        {data.map((d) => (
          <div key={d.month} className="group relative flex-1 h-full flex items-end justify-center gap-[2px]">
            {series.map((s) => {
              const v = Number(d[s.key]) || 0;
              return (
                <div key={s.key} className="w-full max-w-7 rounded-t-[4px] transition-opacity group-hover:opacity-80"
                  style={{ height: `${(v / max) * 100}%`, minHeight: v > 0 ? 2 : 0, background: s.color }} />
              );
            })}
            <div className="pointer-events-none absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block z-10 whitespace-nowrap rounded bg-charcoal text-white text-[12px] px-2 py-1 shadow-menu">
              <div className="font-semibold">{monthLabel(d.month)}</div>
              {series.map((s) => <div key={s.key} className="tnum">{s.label}: {formatVnd(Number(d[s.key]) || 0)}</div>)}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-3 mt-1.5">
        {data.map((d) => <div key={d.month} className="flex-1 text-center text-[11px] text-muted tnum">{monthLabel(d.month)}</div>)}
      </div>
      <details className="mt-3 text-[12px]">
        <summary className="cursor-pointer text-muted hover:text-ink">Xem bảng số liệu</summary>
        <table className="w-full mt-2">
          <thead><tr className="text-muted"><th className="text-left font-medium py-1">Tháng</th>{series.map((s) => <th key={s.key} className="text-right font-medium">{s.label}</th>)}</tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month} className="border-t border-line">
                <td className="py-1 tnum">{monthLabel(d.month)}</td>
                {series.map((s) => <td key={s.key} className="text-right tnum">{formatVnd(Number(d[s.key]) || 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Danh sách thanh ngang: giá trị (và chỉ tiêu nếu có). */
export function BarList({
  rows,
  money = true,
  empty = "Chưa có số liệu",
}: {
  /** id: khóa duy nhất của dòng (tên có thể trùng, vd 2 khách cùng tên). Không có thì dùng vị trí. */
  rows: { id?: string; label: string; value: number; target?: number; sub?: string; tone?: "danger" }[];
  money?: boolean;
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.target ?? 0)));
  const fmt = (v: number) => (money ? formatMoneyShort(v) : v.toLocaleString("vi-VN"));
  if (!rows.length) return <p className="p-5 text-muted text-[13px]">{empty}</p>;
  return (
    <ul className="p-5 space-y-3">
      {rows.map((r, i) => (
        <li key={r.id ?? `${i}:${r.label}`} title={money ? `${r.label}: ${formatVnd(r.value)}${r.target ? ` / chỉ tiêu ${formatVnd(r.target)}` : ""}` : undefined}>
          <div className="flex justify-between gap-2 text-[13px] mb-1">
            <span className="truncate">{r.label}{r.sub && <span className="text-muted text-[12px]"> · {r.sub}</span>}</span>
            <span className={cn("tnum font-semibold whitespace-nowrap", r.tone === "danger" && "text-danger-ink")}>
              {fmt(r.value)}{r.target ? <span className="text-muted font-normal"> / {fmt(r.target)}</span> : null}
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-canvas overflow-hidden">
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: SERIES.a }} />
            {r.target ? <div className="absolute inset-y-0 w-[2px] bg-charcoal" style={{ left: `calc(${Math.min(100, (r.target / max) * 100)}% - 1px)` }} title="Chỉ tiêu" /> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
