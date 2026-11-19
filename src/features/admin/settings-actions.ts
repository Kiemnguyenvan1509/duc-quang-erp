"use server";

import { revalidatePath } from "next/cache";
import { dbError, type ActionState } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

/** Lưu các ô cấu hình s.<key>. RLS: chỉ Giám đốc + Quản trị (system MANAGE) sửa được. */
export async function saveSettings(_: ActionState, formData: FormData): Promise<ActionState> {
  const entries = [...formData.entries()].filter(([k]) => k.startsWith("s.")).map(([k, v]) => [k.slice(2), String(v).trim()] as const);
  if (!entries.length) return { error: "Không có gì để lưu" };
  const supabase = await createClient();
  const { data: current } = await supabase.from("app_settings").select("key, value").in("key", entries.map(([k]) => k));
  const fieldErrors: Record<string, string> = {};
  const updates: { key: string; value: string | number }[] = [];
  for (const [key, raw] of entries) {
    const cur = current?.find((c) => c.key === key);
    if (!cur) continue;
    let value: string | number = raw;
    if (typeof cur.value === "number") {
      if (!/^\d+$/.test(raw)) { fieldErrors[`s.${key}`] = "Phải là số nguyên"; continue; }
      value = Number(raw);
    }
    if (key === "bank_bin" && raw && !/^\d{6}$/.test(raw)) { fieldErrors[`s.${key}`] = "Mã BIN gồm 6 chữ số"; continue; }
    if (key === "bank_account_no" && raw && !/^[0-9A-Za-z]{1,19}$/.test(raw)) { fieldErrors[`s.${key}`] = "Chỉ gồm chữ và số, tối đa 19 ký tự"; continue; }
    if (key === "bank_account_name") value = raw.toUpperCase();
    if (cur.value !== value) updates.push({ key, value });
  }
  if (Object.keys(fieldErrors).length) return { error: "Vui lòng kiểm tra lại", fieldErrors };
  let n = 0;
  for (const u of updates) {
    const { data, error } = await supabase.from("app_settings").update({ value: u.value, updated_at: new Date().toISOString() }).eq("key", u.key).select("key");
    if (error) return dbError(error);
    if (!data?.length) return { error: `Bạn không có quyền sửa “${u.key}”` };
    n++;
  }
  revalidatePath("/", "layout");
  return { ok: true, message: n ? `Đã lưu ${n} mục cấu hình` : "Không có thay đổi" };
}
