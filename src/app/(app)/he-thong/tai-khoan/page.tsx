import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { FilterBar } from "@/components/ui/misc";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { createUser } from "@/features/admin/actions";
import { RoleCheckboxes } from "@/features/admin/role-checkboxes";
import { requirePermission } from "@/lib/auth/guard";
import { searchTerm, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tài khoản" };

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("system", "MANAGE");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: users }, { data: roles }, { data: departments }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, phone, position, status, departments(name), user_roles!user_roles_user_id_fkey(role_code, roles(name))").order("full_name"),
    supabase.from("roles").select("code, name, description").order("sort_order"),
    supabase.from("departments").select("id, name").order("name"),
  ]);
  const q = searchTerm(sp.q)?.toLowerCase();
  const rows = (users ?? []).filter((u) =>
    (!q || [u.full_name, u.email, u.phone].some((x) => x?.toLowerCase().includes(q)))
    && (!sp.role || u.user_roles.some((r) => r.role_code === sp.role))
    && (!sp.status || u.status === sp.status));

  return (
    <div className="space-y-4">
      <Card>
        <div className="px-4 pt-4"><h1 className="text-[20px] leading-7 font-semibold">Tài khoản người dùng</h1></div>
        <FilterBar q={sp.q} placeholder="Tìm tên, email, số điện thoại…" filters={[
          { name: "role", value: sp.role, all: "Mọi vai trò", options: (roles ?? []).map((r) => ({ value: r.code, label: r.name })) },
          { name: "status", value: sp.status, all: "Mọi trạng thái", options: [{ value: "active", label: "Hoạt động" }, { value: "locked", label: "Tạm khóa" }] },
        ]} />
        <Table>
          <THead><Th>Họ và tên</Th><Th>Email</Th><Th>Phòng ban</Th><Th>Vai trò</Th><Th>Trạng thái</Th></THead>
          <tbody>
            {rows.map((u) => (
              <Tr key={u.id}>
                <Td><CellLink href={`/he-thong/tai-khoan/${u.id}`} sub={u.position}>{u.full_name || "(chưa đặt tên)"}</CellLink></Td>
                <Td className="text-muted">{u.email}<div className="text-[12px]">{u.phone}</div></Td>
                <Td>{u.departments?.name ?? "—"}</Td>
                <Td><div className="flex flex-wrap gap-1">{u.user_roles.map((r) => <Badge key={r.role_code} tone="gold">{r.roles?.name ?? r.role_code}</Badge>)}</div></Td>
                <Td>{u.status === "active" ? <Badge tone="success">Hoạt động</Badge> : <Badge tone="danger">Tạm khóa</Badge>}</Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow colSpan={5}>Không có tài khoản</EmptyRow>}
          </tbody>
        </Table>
      </Card>

      <Card>
        <CardHeader title="Tạo tài khoản" description="Tài khoản dùng được ngay (không cần xác nhận email). Gửi mật khẩu tạm cho nhân viên và nhắc đổi sau khi đăng nhập." />
        <ActionForm action={createUser} className="p-5 space-y-4">
          <FormGrid className="md:grid-cols-3">
            <TextField name="full_name" label="Họ và tên" required />
            <TextField name="email" label="Email đăng nhập" type="email" required autoComplete="off" />
            <TextField name="password" label="Mật khẩu tạm" type="text" required minLength={8} autoComplete="new-password" hint="Tối thiểu 8 ký tự" />
            <SelectField name="department_id" label="Phòng ban" placeholder="— Chọn —" options={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))} />
            <TextField name="position" label="Chức vụ" />
            <TextField name="phone" label="Điện thoại" inputMode="tel" />
          </FormGrid>
          <RoleCheckboxes roles={roles ?? []} />
          <SubmitButton icon="person_add">Tạo tài khoản</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
