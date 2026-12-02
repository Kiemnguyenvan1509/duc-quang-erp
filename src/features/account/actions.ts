"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LAST_SEEN_COOKIE } from "@/lib/auth/idle";
import { parseForm, type ActionState } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

/** Người dùng tự đổi mật khẩu (cần nhập đúng mật khẩu hiện tại). */
export async function changeOwnPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    current: z.string({ error: "Nhập mật khẩu hiện tại" }).min(1, "Nhập mật khẩu hiện tại"),
    next: z.string({ error: "Nhập mật khẩu mới" }).min(8, "Mật khẩu mới tối thiểu 8 ký tự"),
    confirm: z.string({ error: "Nhập lại mật khẩu mới" }),
  }).refine((d) => d.next === d.confirm, { path: ["confirm"], message: "Mật khẩu nhập lại không khớp" })
    .refine((d) => d.next !== d.current, { path: ["next"], message: "Mật khẩu mới phải khác mật khẩu hiện tại" });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Phiên đăng nhập đã hết, vui lòng đăng nhập lại" };

  // Kiểm tra mật khẩu hiện tại bằng một phiên tạm (không ghi cookie)
  const probe = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { error: wrong } = await probe.auth.signInWithPassword({ email: user.email, password: data.current });
  if (wrong) return { error: "Mật khẩu hiện tại không đúng", fieldErrors: { current: "Không đúng" } };
  await probe.auth.signOut({ scope: "local" });

  const { error } = await supabase.auth.updateUser({ password: data.next });
  if (error) return { error: error.message.includes("weak") ? "Mật khẩu quá yếu, hãy dùng chữ hoa, chữ thường và số" : error.message };

  // Đăng xuất MỌI thiết bị (kể cả máy này) → đăng nhập lại bằng mật khẩu mới.
  await supabase.auth.signOut({ scope: "global" });
  (await cookies()).delete(LAST_SEEN_COOKIE);
  redirect("/login?ly-do=doi-mat-khau");
}
