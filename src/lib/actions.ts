import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";

export type ActionState = { ok?: boolean; error?: string; message?: string; fieldErrors?: Record<string, string> };

/** Đổi lỗi Postgres/RLS thành câu tiếng Việt cho người dùng. */
export function dbError(error: PostgrestError | null | undefined): ActionState {
  if (!error) return { error: "Có lỗi xảy ra, vui lòng thử lại" };
  if (error.code === "23505") {
    if (error.message.includes("phone")) return { error: "Số điện thoại đã tồn tại trong hệ thống", fieldErrors: { phone: "Số điện thoại đã tồn tại" } };
    return { error: "Dữ liệu bị trùng (mã hoặc khóa đã tồn tại)" };
  }
  if (error.code === "42501" && /row-level security/i.test(error.message)) {
    return { error: "Bạn không có quyền thực hiện thao tác này" };
  }
  if (error.code === "23514") return { error: "Dữ liệu không hợp lệ" };
  // Lỗi do trigger nghiệp vụ đã viết sẵn tiếng Việt
  return { error: error.message };
}

/** Chuyển FormData → object; chuỗi rỗng → undefined. */
export function formObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of formData.entries()) {
    if (k.startsWith("$ACTION")) continue;
    const s = typeof v === "string" ? v.trim() : undefined;
    out[k] = s === "" ? undefined : s;
  }
  return out;
}

export function parseForm<T extends z.ZodType>(schema: T, formData: FormData):
  | { data: z.infer<T>; state?: undefined }
  | { data?: undefined; state: ActionState } {
  const parsed = schema.safeParse(formObject(formData));
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { state: { error: "Vui lòng kiểm tra lại thông tin", fieldErrors } };
}
