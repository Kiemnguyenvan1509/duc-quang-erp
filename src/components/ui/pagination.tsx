import Link from "next/link";
import { PAGE_SIZE } from "@/lib/query";
import { cn } from "@/lib/utils";

/** Phân trang giữ nguyên các tham số lọc trên URL. */
export function Pagination({
  page,
  total,
  basePath,
  params,
}: {
  page: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 border-t border-line text-[13px] text-muted">
      <span className="tnum">Tổng {total} bản ghi</span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          {page > 1 && <Link className="px-2 h-8 inline-flex items-center rounded border border-line hover:border-gold" href={href(page - 1)}>Trước</Link>}
          <span className={cn("tnum px-2")}>Trang {page}/{pages}</span>
          {page < pages && <Link className="px-2 h-8 inline-flex items-center rounded border border-line hover:border-gold" href={href(page + 1)}>Sau</Link>}
        </div>
      )}
    </div>
  );
}
