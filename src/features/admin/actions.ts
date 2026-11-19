"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, parseForm, type ActionState } from "@/lib/actions";
import { opt, optUuid, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type E = Database["public"]["Enums"];
const MODULES = ["dashboard", "customers", "sales", "projects", "elevators", "maintenance", "dispatch", "finance", "warehouse", "system"] as const satisfies readonly E["app_module"][];
const ACTIONS = ["VIEW", "CREATE", "UPDATE", "DELETE", "APPROVE", "ASSIGN", "EXPORT", "CONFIRM_PAYMENT", "MANAGE"] as const satisfies readonly E["app_action"][];
const SCOPES = ["OWN", "ASSIGNED", "DEPARTMENT", "ALL"] as const satisfies readonly E["data_scope"][];

const roles = (f: FormData) => f.getAll("roles").map(String).filter(Boolean);
const password = z.string({ error: "Nhập mật khẩu" }).min(8, "Mật khẩu tối thiểu 8 ký tự");

export async function createUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    email: z.email({ error: "Email không hợp lệ" }),
    password,
    full_name: req("Nhập họ tên"),
    department_id: optUuid,
    position: opt,
    phone: opt,
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const r = roles(formData);
  if (!r.length) return { error: "Chọn ít nhất một vai trò", fieldErrors: { roles: "Bắt buộc" } };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("admin_create_user", {
    p_email: data.email, p_password: data.password, p_full_name: data.full_name,
    p_department: data.department_id, p_position: data.position, p_phone: data.phone, p_roles: r,
  });
  if (error) return dbError(error);
  revalidatePath("/he-thong", "layout");
  redirect(`/he-thong/tai-khoan/${id}?created=1`);
}

export async function updateUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ id: z.uuid(), full_name: req("Nhập họ tên"), department_id: optUuid, position: opt, phone: opt });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const r = roles(formData);
  if (!r.length) return { error: "Chọn ít nhất một vai trò", fieldErrors: { roles: "Bắt buộc" } };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({
    full_name: data.full_name, department_id: data.department_id ?? null, position: data.position ?? null, phone: data.phone ?? null,
  }).eq("id", data.id);
  if (error) return dbError(error);
  const { error: e2 } = await supabase.rpc("admin_set_roles", { p_user: data.id, p_roles: r });
  if (e2) return dbError(e2);
  revalidatePath("/he-thong", "layout");
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã lưu tài khoản" };
}

export async function setUserStatus(_: ActionState, formData: FormData): Promise<ActionState> {
  const p = z.object({ id: z.uuid(), status: z.enum(["active", "locked"]) }).safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: "Yêu cầu không hợp lệ" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_status", { p_user: p.data.id, p_status: p.data.status });
  if (error) return dbError(error);
  revalidatePath("/he-thong", "layout");
  return { ok: true, message: p.data.status === "locked" ? "Đã khóa tài khoản và đăng xuất mọi phiên" : "Đã mở khóa tài khoản" };
}

export async function resetPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(z.object({ id: z.uuid(), password }), formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_password", { p_user: data.id, p_password: data.password });
  if (error) return dbError(error);
  return { ok: true, message: "Đã đặt lại mật khẩu" };
}

/** Lưu ma trận quyền của một vai trò: ô trống = không cấp. */
export async function saveRolePermissions(_: ActionState, formData: FormData): Promise<ActionState> {
  const role = String(formData.get("role") ?? "");
  if (!role) return { error: "Thiếu vai trò" };
  const wanted: { role_code: string; module: E["app_module"]; action: E["app_action"]; scope: E["data_scope"] }[] = [];
  for (const m of MODULES) {
    for (const a of ACTIONS) {
      const v = formData.get(`p.${m}.${a}`);
      if (typeof v === "string" && (SCOPES as readonly string[]).includes(v)) {
        wanted.push({ role_code: role, module: m, action: a, scope: v as E["data_scope"] });
      }
    }
  }
  const supabase = await createClient();
  const { data: current, error: e0 } = await supabase.from("role_permissions").select("module, action").eq("role_code", role);
  if (e0) return dbError(e0);
  const keep = new Set(wanted.map((w) => `${w.module}.${w.action}`));
  if ((role === "SUPER_ADMIN" || role === "DIRECTOR") && !keep.has("system.MANAGE")) {
    return { error: `Không được gỡ quyền quản trị hệ thống của vai trò ${role}` };
  }
  const remove = (current ?? []).filter((c) => !keep.has(`${c.module}.${c.action}`));
  for (const r of remove) {
    const { error } = await supabase.from("role_permissions").delete().eq("role_code", role).eq("module", r.module).eq("action", r.action);
    if (error) return dbError(error);
  }
  if (wanted.length) {
    const { error } = await supabase.from("role_permissions").upsert(wanted, { onConflict: "role_code,module,action" });
    if (error) return dbError(error);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `Đã lưu ${wanted.length} quyền, gỡ ${remove.length} quyền. Người dùng thấy thay đổi ở lần tải trang kế tiếp.` };
}
