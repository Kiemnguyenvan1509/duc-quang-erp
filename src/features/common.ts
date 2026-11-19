import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Staff = { id: string; full_name: string };

/** Nhân sự đang hoạt động thuộc các role cho trước (dùng cho ô chọn người phụ trách). */
export async function getStaff(roles: string[]): Promise<Staff[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, user_roles!user_roles_user_id_fkey!inner(role_code)")
    .in("user_roles.role_code", roles)
    .eq("status", "active")
    .order("full_name");
  return (data ?? []).map(({ id, full_name }) => ({ id, full_name }));
}

export const staffOptions = (staff: Staff[]) => staff.map((s) => ({ value: s.id, label: s.full_name }));

export async function getTechnicianOptions() {
  return staffOptions(await getStaff(["TECHNICIAN", "TECHNICAL_MANAGER"]));
}

