import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, ConfirmButton, FormGrid, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { BackLink } from "@/components/ui/misc";
import { resetPassword, setUserStatus, updateUser } from "@/features/admin/actions";
import { RoleCheckboxes } from "@/features/admin/role-checkboxes";
import { requirePermission } from "@/lib/auth/guard";
import { AUDIT_OP, AUDIT_TABLES } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Tài khoản" };

export default async function UserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const me = await requirePermission("system", "MANAGE");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: u }, { data: roles }, { data: departments }, { data: logs }] = await Promise.all([
    supabase.from("profiles").select("*, user_roles!user_roles_user_id_fkey(role_code)").eq("id", id).maybeSingle(),
    supabase.from("roles").select("code, name, description").order("sort_order"),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("audit_logs").select("id, table_name, operation, created_at").eq("actor_id", id).order("created_at", { ascending: false }).limit(10),
  ]);
  if (!u) notFound();
  const self = u.id === me.id;

  return (
    <div className="space-y-4 max-w-5xl">
      <BackLink href="/he-thong/tai-khoan">Tài khoản</BackLink>
      {sp.created && (
        <div role="status" className="rounded-lg border px-4 py-3 text-[13px] bg-success/8 border-success/20 text-success-ink">
          Đã tạo tài khoản <strong>{u.email}</strong>. Gửi email và mật khẩu tạm cho nhân viên.
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {u.status === "active" ? <Badge tone="success">Hoạt động</Badge> : <Badge tone="danger">Tạm khóa</Badge>}
            {self && <Badge tone="gold">Tài khoản của bạn</Badge>}
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold">{u.full_name || u.email}</h1>
          <p className="text-muted">{u.email}</p>
        </div>
        {!self && (
          <ActionForm action={setUserStatus}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value={u.status === "active" ? "locked" : "active"} />
            {u.status === "active"
              ? <ConfirmButton variant="danger" icon="lock" confirm="Khóa tài khoản? Người dùng bị đăng xuất và không đăng nhập được nữa.">Khóa tài khoản</ConfirmButton>
              : <ConfirmButton variant="secondary" icon="lock_open" confirm="Mở khóa tài khoản này?">Mở khóa</ConfirmButton>}
          </ActionForm>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader title="Thông tin và vai trò" />
          <ActionForm action={updateUser} className="p-5 space-y-4">
            <input type="hidden" name="id" value={id} />
            <FormGrid>
              <TextField name="full_name" label="Họ và tên" required defaultValue={u.full_name} />
              <SelectField name="department_id" label="Phòng ban" placeholder="— Chọn —" defaultValue={u.department_id ?? ""} options={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))} />
              <TextField name="position" label="Chức vụ" defaultValue={u.position ?? ""} />
              <TextField name="phone" label="Điện thoại" defaultValue={u.phone ?? ""} />
            </FormGrid>
            <RoleCheckboxes roles={roles ?? []} selected={u.user_roles.map((r) => r.role_code)} />
            <SubmitButton icon="save">Lưu</SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Đặt lại mật khẩu" description="Mật khẩu mới có hiệu lực ngay." />
            <ActionForm action={resetPassword} resetOnSuccess className="p-5 space-y-3">
              <input type="hidden" name="id" value={id} />
              <TextField name="password" label="Mật khẩu mới" type="text" required minLength={8} autoComplete="new-password" />
              <SubmitButton variant="secondary" icon="key">Đặt lại</SubmitButton>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader title="Thao tác gần đây" actions={<Link href={`/he-thong/nhat-ky?actor=${id}`} className="text-[13px] text-gold-dark hover:underline">Xem tất cả</Link>} />
            <ul className="divide-y divide-line text-[13px]">
              {(logs ?? []).map((l) => (
                <li key={l.id} className="px-5 py-2 flex justify-between gap-2">
                  <span>{AUDIT_OP[l.operation as keyof typeof AUDIT_OP]?.label ?? l.operation} · {AUDIT_TABLES[l.table_name] ?? l.table_name}</span><span className="text-muted tnum">{formatDateTime(l.created_at)}</span>
                </li>
              ))}
              {!logs?.length && <li className="px-5 py-4 text-muted">Chưa có thao tác</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
