import "server-only";
import { getCurrentUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/utils";
import { REPORTS, type Row } from "./definitions";
import { canExport, isReportKey, reportMeta, type ReportKey } from "./keys";
import { readRange } from "./period";

export type ReportResult =
  | { ok: true; key: ReportKey; title: string; subtitle: string; columns: (typeof REPORTS)[ReportKey]["columns"]; rows: Row[]; range?: { from: string; to: string } }
  | { ok: false; status: 401 | 404 };

/** Chạy báo cáo với quyền của người đang đăng nhập (RLS giới hạn đúng phạm vi dữ liệu). */
export async function runReport(key: string, sp: Record<string, string | undefined>): Promise<ReportResult> {
  if (!isReportKey(key)) return { ok: false, status: 404 };
  const user = await getCurrentUser();
  if (!user) return { ok: false, status: 401 };
  if (!canExport(user.permissions, key)) return { ok: false, status: 404 };

  const meta = reportMeta(key);
  const range = meta.dated ? readRange(sp) : undefined;
  const supabase = await createClient();
  const rows = await REPORTS[key].fetch(supabase, range ?? { from: "", to: "" });
  const scope = user.permissions[meta.module]?.VIEW;
  const scopeNote = scope === "ALL" ? "" : " · Phạm vi: dữ liệu bạn được xem";
  const subtitle = `${range ? `Kỳ ${formatDate(range.from)} – ${formatDate(range.to)} · ` : ""}${rows.length} dòng · Xuất bởi ${user.fullName} lúc ${formatDateTime(new Date())}${scopeNote}`;
  return { ok: true, key, title: meta.title, subtitle, columns: REPORTS[key].columns, rows, range };
}
