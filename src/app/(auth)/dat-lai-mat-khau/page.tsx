import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AuthNotice, AuthShell } from "../auth-shell";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Đặt mật khẩu mới" };

/** Mở từ liên kết trong email (đã có phiên khôi phục). */
export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <AuthShell title="Đặt mật khẩu mới" description={user?.email ? `Tài khoản ${user.email}` : "Liên kết đặt lại mật khẩu"}>
      {user ? <NewPasswordForm /> : (
        <>
          <AuthNotice tone="danger">Liên kết đã hết hạn hoặc không hợp lệ.</AuthNotice>
          <Link href="/quen-mat-khau" className="text-[13px] text-gold-dark hover:underline">Gửi lại email đặt lại mật khẩu</Link>
        </>
      )}
    </AuthShell>
  );
}
