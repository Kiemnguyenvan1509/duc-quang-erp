"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LAST_SEEN_COOKIE } from "@/lib/auth/idle";
import { appOrigin } from "@/features/settings";
import { isInternalPath } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
  next: z.string().optional(),
});

/** `redirectTo`: đăng nhập thành công → trình duyệt tự tải trang này (xem login-form.tsx). */
export type LoginState = { error?: string; redirectTo?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.user) return { error: "Email hoặc mật khẩu không đúng" };

  const { data: profile } = await supabase.from("profiles").select("status").eq("id", data.user.id).single();
  if (profile?.status === "locked") {
    await supabase.auth.signOut();
    return { error: "Tài khoản đang bị tạm khóa. Liên hệ quản trị hệ thống." };
  }

  // Không redirect() ngay trong server action: cookie phiên vừa tạo + chuỗi chuyển hướng (/ → /tong-quan)
  // làm Next trả phản hồi trình duyệt không đọc được ("An unexpected response was received from the server").
  // Trả đích về cho form, trình duyệt tải hẳn trang mới với cookie đã lưu. Chỉ cho phép đường dẫn nội bộ.
  // Mốc hoạt động mới cho phiên vừa đăng nhập (middleware cập nhật tiếp ở mỗi yêu cầu).
  (await cookies()).delete(LAST_SEEN_COOKIE);
  const next = parsed.data.next;
  return { redirectTo: isInternalPath(next) && next !== "/" ? next : "/tong-quan" };
}

export type ResetState = { ok?: boolean; error?: string };

/**
 * Gửi email đặt lại mật khẩu. Luôn trả cùng một thông báo (không tiết lộ email có tồn tại hay không).
 * Liên kết trong email mở /auth/confirm → tạo phiên khôi phục → /dat-lai-mat-khau.
 */
export async function requestPasswordReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return { error: "Email không hợp lệ" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${await appOrigin()}/auth/confirm?next=/dat-lai-mat-khau`,
  });
  if (error?.status === 429) return { error: "Bạn vừa yêu cầu gửi email. Vui lòng đợi vài phút rồi thử lại." };
  return { ok: true };
}

/** Đặt mật khẩu mới trong phiên khôi phục (mở từ liên kết email). */
export async function setNewPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = z.object({
    password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
    confirm: z.string(),
  }).refine((d) => d.password === d.confirm, { message: "Mật khẩu nhập lại không khớp" }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Liên kết đã hết hạn. Vui lòng yêu cầu gửi lại email." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Mật khẩu mới phải khác mật khẩu cũ" : error.message };
  // Đăng xuất phiên khôi phục, người dùng đăng nhập lại bằng mật khẩu mới
  await supabase.auth.signOut();
  redirect("/login?reset=1");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(LAST_SEEN_COOKIE);
  redirect("/login");
}

/** Hết thời gian không thao tác: chỉ đăng xuất thiết bị này (các thiết bị khác giữ nguyên). */
export async function idleLogout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(LAST_SEEN_COOKIE);
  redirect("/login?ly-do=het-phien");
}
