import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { CurrentUser, PermissionMap } from "./types";

/** Người dùng hiện tại + quyền, gọi một lần cho mỗi request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: roleRows }, { data: perms }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, position, status, departments(name)")
      .eq("id", user.id)
      .single(),
    supabase.from("user_roles").select("roles(code, name, sort_order)").eq("user_id", user.id),
    supabase.rpc("my_permissions"),
  ]);

  const permissions: PermissionMap = {};
  for (const p of perms ?? []) {
    (permissions[p.module] ??= {})[p.action] = p.scope;
  }

  const roles = (roleRows ?? [])
    .map((r) => r.roles)
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ code, name }) => ({ code, name }));

  return {
    id: user.id,
    email: user.email ?? null,
    fullName: profile?.full_name || user.email || "",
    position: profile?.position ?? null,
    departmentName: profile?.departments?.name ?? null,
    roles,
    permissions: profile?.status === "locked" ? {} : permissions,
  };
});

/** Dùng trong layout/trang cần đăng nhập. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
