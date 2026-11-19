"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, type ActionState } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { SOFT_DELETE_TABLES } from "./soft-delete-tables";

const schema = z.object({
  table: z.enum(SOFT_DELETE_TABLES),
  id: z.uuid(),
  restore: z.string().optional(),
  // Chỉ đường dẫn nội bộ: chặn "//evil.com" và "/\evil.com" (trình duyệt hiểu là tên miền khác)
  redirectTo: z.string().regex(/^\/(?![/\\])/),
});

/** Xóa mềm / khôi phục (chỉ Giám đốc + Admin; database kiểm tra quyền). */
export async function softDeleteAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { table, id, restore, redirectTo } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("soft_delete", { p_table: table, p_id: id, p_restore: restore === "1" });
  if (error) return dbError(error);
  revalidatePath(redirectTo);
  redirect(redirectTo);
}
