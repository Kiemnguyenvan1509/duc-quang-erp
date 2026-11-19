import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import { EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { DateRangeForm, readRange } from "@/features/reports/date-range";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/auth/types";
import { AUDIT_OP, AUDIT_TABLES } from "@/lib/labels";
import { pageRange, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, vnDayEnd, vnDayStart } from "@/lib/utils";
import type { Json } from "@/types/database";

export const metadata: Metadata = { title: "Nhật ký thao tác" };

const SKIP = new Set(["updated_at", "created_at", "id"]);

function short(v: unknown): string {
  if (v == null) return "∅";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 60 ? s.slice(0, 57) + "…" : s;
}

/** Tóm tắt thay đổi: các trường khác nhau giữa bản cũ và bản mới. */
function summary(op: string, oldD: Json | null, newD: Json | null): string {
  const o = (oldD ?? {}) as Record<string, unknown>;
  const n = (newD ?? {}) as Record<string, unknown>;
  const label = (r: Record<string, unknown>) => String(r.code ?? r.name ?? r.title ?? r.full_name ?? r.description ?? r.material_name ?? r.role_code ?? r.key ?? "");
  if (op === "INSERT") return label(n);
  if (op === "DELETE") return label(o);
  const changed = Object.keys(n).filter((k) => !SKIP.has(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]));
  const head = label(n);
  if (changed.includes("deleted_at")) return `${head} · ${n.deleted_at ? "xóa mềm" : "khôi phục"}`;
  return `${head}${head ? " · " : ""}${changed.slice(0, 4).map((k) => `${k}: ${short(o[k])} → ${short(n[k])}`).join("; ")}${changed.length > 4 ? ` (+${changed.length - 4})` : ""}`;
}

export default async function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  if (user.permissions.system?.VIEW !== "ALL" && !can(user.permissions, "system", "MANAGE")) notFound();
  const sp = await searchParams;
  const { from, to, period } = readRange(sp, "week");
  const { page, from: a, to: b } = pageRange(sp.page);
  const supabase = await createClient();

  let query = supabase.from("audit_logs").select("id, table_name, operation, old_data, new_data, created_at, actor_id", { count: "exact" })
    .gte("created_at", vnDayStart(from).toISOString()).lte("created_at", vnDayEnd(to).toISOString());
  if (sp.table) query = query.eq("table_name", sp.table);
  if (sp.actor) query = query.eq("actor_id", sp.actor);
  if (sp.op === "INSERT" || sp.op === "UPDATE" || sp.op === "DELETE") query = query.eq("operation", sp.op);
  const [{ data, count }, { data: people }] = await Promise.all([
    query.order("created_at", { ascending: false }).range(a, b),
    supabase.from("profiles").select("id, full_name").order("full_name"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const keep = { table: sp.table, actor: sp.actor, op: sp.op };
  const sel = "h-9 px-3 border border-line rounded bg-surface";

  return (
    <div className="space-y-4">
      <DateRangeForm from={from} to={to} period={period} basePath="/he-thong/nhat-ky" extra={keep}>
        <select name="table" defaultValue={sp.table ?? ""} className={sel}>
          <option value="">Mọi dữ liệu</option>
          {Object.entries(AUDIT_TABLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="actor" defaultValue={sp.actor ?? ""} className={sel}>
          <option value="">Mọi người</option>
          {(people ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
        <select name="op" defaultValue={sp.op ?? ""} className={sel}>
          <option value="">Mọi thao tác</option><option value="INSERT">Tạo</option><option value="UPDATE">Sửa</option><option value="DELETE">Xóa</option>
        </select>
      </DateRangeForm>
      <Card>
        <div className="px-4 py-3 border-b border-line flex justify-between">
          <h1 className="text-[18px] font-semibold">Nhật ký thao tác</h1>
          <span className="text-muted text-[13px] tnum">{count ?? 0} bản ghi</span>
        </div>
        <Table>
          <THead><Th>Thời gian</Th><Th>Người thực hiện</Th><Th>Thao tác</Th><Th>Dữ liệu</Th><Th>Nội dung thay đổi</Th></THead>
          <tbody>
            {(data ?? []).map((l) => {
              const op = AUDIT_OP[l.operation as keyof typeof AUDIT_OP];
              return (
                <Tr key={l.id}>
                  <Td className="tnum whitespace-nowrap">{formatDateTime(l.created_at)}</Td>
                  <Td className="whitespace-nowrap">{(l.actor_id && names.get(l.actor_id)) || <span className="text-muted">Hệ thống</span>}</Td>
                  <Td><Badge tone={op?.tone}>{op?.label ?? l.operation}</Badge></Td>
                  <Td className="whitespace-nowrap">{AUDIT_TABLES[l.table_name] ?? l.table_name}</Td>
                  <Td className="text-[12px] text-muted max-w-xl break-words">{summary(l.operation, l.old_data, l.new_data)}</Td>
                </Tr>
              );
            })}
            {!data?.length && <EmptyRow colSpan={5}>Không có thao tác trong kỳ</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={count ?? 0} basePath="/he-thong/nhat-ky" params={sp} />
      </Card>
    </div>
  );
}
