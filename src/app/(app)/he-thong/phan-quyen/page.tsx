import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { saveRolePermissions } from "@/features/admin/actions";
import { requireUser } from "@/lib/auth/current-user";
import { can, type AppAction, type AppModule, type DataScope } from "@/lib/auth/types";
import { NAV_ITEMS } from "@/lib/navigation";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Phân quyền" };

const ACTIONS: { code: AppAction; label: string }[] = [
  { code: "VIEW", label: "Xem" },
  { code: "CREATE", label: "Tạo" },
  { code: "UPDATE", label: "Sửa" },
  { code: "DELETE", label: "Xóa" },
  { code: "APPROVE", label: "Duyệt" },
  { code: "ASSIGN", label: "Giao" },
  { code: "CONFIRM_PAYMENT", label: "XN tiền" },
  { code: "EXPORT", label: "Xuất" },
  { code: "MANAGE", label: "Quản trị" },
];

const SCOPE_LABEL: Record<DataScope, string> = { ALL: "Tất cả", DEPARTMENT: "Phòng", OWN: "Của mình", ASSIGNED: "Được giao", CUSTOM: "Tùy chỉnh" };
const SCOPE_TONE: Record<DataScope, string> = {
  ALL: "text-success-ink", DEPARTMENT: "text-gold-ink", OWN: "text-ink", ASSIGNED: "text-warning-ink", CUSTOM: "text-muted",
};

export default async function PermissionsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const isAdmin = can(user.permissions, "system", "MANAGE");
  if (!can(user.permissions, "system", "VIEW") && !isAdmin) notFound();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: roles }, { data: perms }] = await Promise.all([
    supabase.from("roles").select("code, name, description").order("sort_order"),
    supabase.from("role_permissions").select("role_code, module, action, scope"),
  ]);
  const lookup = new Map<string, DataScope>();
  for (const p of perms ?? []) lookup.set(`${p.role_code}|${p.module}|${p.action}`, p.scope);
  const editing = isAdmin ? roles?.find((r) => r.code === sp.role) : undefined;

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-line rounded-lg p-4 lg:p-6 shadow-card">
        <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">Phân quyền</h1>
        <p className="text-muted mt-1">Vai trò → Thao tác → Phạm vi dữ liệu. Database (RLS) áp dụng đúng bảng này cho mọi truy cập.</p>
        {isAdmin && (
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="text-[13px] text-muted self-center">Sửa quyền của:</span>
            {(roles ?? []).map((r) => (
              <Link key={r.code} href={`/he-thong/phan-quyen?role=${r.code}`}
                className={cn("h-8 px-3 inline-flex items-center rounded border text-[13px]", editing?.code === r.code ? "border-gold bg-gold/15 font-semibold" : "border-line hover:border-gold")}>
                {r.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <Card className="border-l-[3px] border-l-gold">
          <CardHeader title={`Sửa quyền: ${editing.name}`} description={`${editing.description ?? ""} · Ô trống = không cấp. Người dùng của vai trò này thấy thay đổi ở lần tải trang kế tiếp.`} />
          <ActionForm action={saveRolePermissions} className="p-4 space-y-4">
            <input type="hidden" name="role" value={editing.code} />
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-canvas border-b border-line">
                  <tr className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">
                    <th className="px-2 h-9 text-left sticky left-0 bg-canvas">Phân hệ</th>
                    {ACTIONS.map((a) => <th key={a.code} className="px-1 h-9 text-center whitespace-nowrap">{a.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {NAV_ITEMS.map((m) => (
                    <tr key={m.module} className="border-b border-line">
                      <td className="px-2 py-1.5 font-medium whitespace-nowrap sticky left-0 bg-surface">{m.label}</td>
                      {ACTIONS.map((a) => {
                        const cur = lookup.get(`${editing.code}|${m.module}|${a.code}`);
                        const locked = (editing.code === "SUPER_ADMIN" || editing.code === "DIRECTOR") && m.module === "system" && a.code === "MANAGE";
                        return (
                          <td key={a.code} className="px-1 py-1 text-center">
                            {locked ? (
                              <><input type="hidden" name={`p.${m.module}.${a.code}`} value="ALL" /><span className="text-success-ink font-medium" title="Không gỡ được để tránh khóa hệ thống">Tất cả 🔒</span></>
                            ) : (
                              <select name={`p.${m.module}.${a.code}`} defaultValue={cur ?? ""}
                                className={cn("h-8 w-[92px] px-1 border rounded bg-surface text-[12px]", cur ? "border-gold/60 font-medium" : "border-line text-muted")}>
                                <option value="">—</option>
                                <option value="OWN">Của mình</option>
                                <option value="ASSIGNED">Được giao</option>
                                <option value="DEPARTMENT">Phòng</option>
                                <option value="ALL">Tất cả</option>
                              </select>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-3">
              <SubmitButton icon="save">Lưu quyền</SubmitButton>
              <Link href="/he-thong/phan-quyen" className="text-[13px] text-muted hover:text-ink">Đóng</Link>
            </div>
          </ActionForm>
        </Card>
      )}

      <Card>
        <CardHeader title="Ma trận phân quyền đang áp dụng" description="Mỗi ô ghi phạm vi dữ liệu. Trống = không cấp quyền." />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-canvas border-b border-line">
              <tr className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">
                <th className="px-3 h-10 sticky left-0 bg-canvas">Phân hệ / Vai trò</th>
                {ACTIONS.map((a) => <th key={a.code} className="px-3 h-10 text-center whitespace-nowrap">{a.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {NAV_ITEMS.map((item) => (
                <ModuleRows key={item.module} module={item.module} label={item.label} roles={roles ?? []} lookup={lookup} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function ModuleRows({ module, label, roles, lookup }: {
  module: AppModule; label: string; roles: { code: string; name: string }[]; lookup: Map<string, DataScope>;
}) {
  const rows = roles.filter((r) => ACTIONS.some((a) => lookup.has(`${r.code}|${module}|${a.code}`)));
  return (
    <>
      <tr className="bg-surface-low border-b border-line">
        <td colSpan={ACTIONS.length + 1} className="px-3 py-2 font-semibold text-[13px]">{label}</td>
      </tr>
      {rows.map((r) => (
        <tr key={r.code} className="border-b border-line hover:bg-canvas">
          <td className="px-3 py-2 pl-6 sticky left-0 bg-surface whitespace-nowrap">{r.name}</td>
          {ACTIONS.map((a) => {
            const scope = lookup.get(`${r.code}|${module}|${a.code}`);
            return (
              <td key={a.code} className="px-3 py-2 text-center whitespace-nowrap">
                {scope ? <span className={cn("font-medium", SCOPE_TONE[scope])}>{SCOPE_LABEL[scope]}</span> : <span className="text-line">—</span>}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
