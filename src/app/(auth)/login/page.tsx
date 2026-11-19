import type { Metadata } from "next";
import Link from "next/link";
import { AuthNotice, AuthShell } from "../auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; error?: string }> }) {
  const { next, reset, error } = await searchParams;
  return (
    <AuthShell title="Đăng nhập" description="Dùng tài khoản do quản trị hệ thống cấp.">
      {reset && <AuthNotice tone="success">Đã đặt mật khẩu mới. Đăng nhập bằng mật khẩu mới.</AuthNotice>}
      {error === "link" && <AuthNotice tone="danger">Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi lại.</AuthNotice>}
      <LoginForm next={next} />
      <div className="mt-4 text-center">
        <Link href="/quen-mat-khau" className="text-[13px] text-muted hover:text-ink hover:underline">Quên mật khẩu?</Link>
      </div>
    </AuthShell>
  );
}
