"use server";

import { z } from "zod";
import { formObject, parseForm, type ActionState } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

/** Người trong tòa nhà báo sự cố qua tem QR (không cần đăng nhập). Chống spam ở database. */
export async function publicReportIncident(_: ActionState, formData: FormData): Promise<ActionState> {
  // Ô bẫy: người thật không nhìn thấy nên luôn để trống
  if (formObject(formData).website) return { ok: true, message: "Đã gửi" };
  const schema = z.object({
    token: z.string().min(8).max(64),
    severity: z.enum(["trapped", "urgent", "normal"], { error: "Chọn tình trạng" }),
    description: z.string({ error: "Mô tả sự cố" }).min(5, "Mô tả ngắn gọn sự cố (ít nhất 5 ký tự)").max(1000),
    reporter_name: z.string().max(100).optional(),
    reporter_phone: z.string().max(20).optional(),
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: code, error } = await supabase.rpc("public_report_incident", {
    p_token: data.token, p_severity: data.severity, p_description: data.description,
    p_reporter_name: data.reporter_name, p_reporter_phone: data.reporter_phone,
  });
  if (error) return { error: error.message };
  return { ok: true, message: `Đã gửi báo sự cố (mã ${code}). Bộ phận kỹ thuật Đức Quang đã nhận thông tin và sẽ liên hệ sớm.` };
}
