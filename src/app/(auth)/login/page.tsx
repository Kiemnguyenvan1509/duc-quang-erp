import type { Metadata } from "next";
import Link from "next/link";
import { LOGIN_REASONS, type LoginReason } from "@/lib/auth/idle";
import { AuthNotice, AuthShell } from "../auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; error?: string; "ly-do"?: string }> }) {
  const { next, reset, error, "ly-do": reason } = await searchParams;
  const reasonText = reason && reason in LOGIN_REASONS ? LOGIN_REASONS[reason as LoginReason] : undefined;
  return (
    <AuthShell title="Đăng nhập" description="Dùng tài khoản do quản trị hệ thống cấp.">
      {reasonText && <AuthNotice tone={reason === "doi-mat-khau" ? "success" : "warning"}>{reasonText}</AuthNotice>}
      {reset && <AuthNotice tone="success">Đã đặt mật khẩu mới. Đăng nhập bằng mật khẩu mới.</AuthNotice>}
      {error === "link" && <AuthNotice tone="danger">Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi lại.</AuthNotice>}
      <LoginForm next={next} />
      <div className="mt-4 text-center">
        <Link href="/quen-mat-khau" className="text-[13px] text-muted hover:text-ink hover:underline">Quên mật khẩu?</Link>
      </div>
    </AuthShell>
  );
}
