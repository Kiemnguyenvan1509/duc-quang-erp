import type { NextRequest } from "next/server";
import { buildWorkbook } from "@/features/reports/render";
import { runReport } from "@/features/reports/run";
import { vnToday } from "@/lib/utils";

/** Xuất Excel một báo cáo. Kiểm tra quyền EXPORT; dữ liệu theo RLS của người dùng. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  const res = await runReport(report, Object.fromEntries(req.nextUrl.searchParams));
  if (!res.ok) return new Response(res.status === 401 ? "Chưa đăng nhập" : "Không tìm thấy", { status: res.status });

  const buf = await buildWorkbook(res);
  const stamp = res.range ? `${res.range.from}_${res.range.to}` : vnToday();
  const ascii = `${res.key}_${stamp}.xlsx`;
  const nice = `${res.title} ${stamp}.xlsx`;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nice)}`,
      "Cache-Control": "no-store",
    },
  });
}
