import type { Database } from "@/types/database";

export type AppModule = Database["public"]["Enums"]["app_module"];
export type AppAction = Database["public"]["Enums"]["app_action"];
export type DataScope = Database["public"]["Enums"]["data_scope"];

export type PermissionMap = Partial<Record<AppModule, Partial<Record<AppAction, DataScope>>>>;

export interface CurrentUser {
  id: string;
  email: string | null;
  fullName: string;
  position: string | null;
  departmentName: string | null;
  roles: { code: string; name: string }[];
  permissions: PermissionMap;
}

/** Kiểm tra quyền trên giao diện. Lớp bảo vệ thật nằm ở RLS trong database. */
export function can(
  permissions: PermissionMap,
  module: AppModule,
  action: AppAction = "VIEW",
): boolean {
  return Boolean(permissions[module]?.[action]);
}

/** Có quyền xuất ở ít nhất một phân hệ → được vào trung tâm báo cáo. */
export function canExportAny(permissions: PermissionMap): boolean {
  return Object.values(permissions).some((a) => Boolean(a?.EXPORT));
}

/** Menu "Báo cáo & Hệ thống": chỉ Giám đốc và Quản trị hệ thống (có quyền trên phân hệ system). */
export function canOpenSystemMenu(permissions: PermissionMap): boolean {
  return can(permissions, "system", "VIEW") || can(permissions, "system", "MANAGE");
}
