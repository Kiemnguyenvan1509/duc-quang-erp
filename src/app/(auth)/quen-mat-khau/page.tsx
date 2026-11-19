"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { requestPasswordReset, type ResetState } from "../actions";
import { AuthNotice, AuthShell } from "../auth-shell";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestPasswordReset, {});
  return (
    <AuthShell title="Quên mật khẩu" description="Nhập email đăng nhập, hệ thống gửi liên kết đặt lại mật khẩu.">
      {state.ok ? (
        <AuthNotice tone="success">
          Nếu email có trong hệ thống, bạn sẽ nhận được thư trong vài phút (kiểm tra cả mục Spam).
          Mở liên kết trong thư <strong>trên chính trình duyệt này</strong> để đặt mật khẩu mới.
        </AuthNotice>
      ) : (
        <form action={action} className="space-y-4">
          {state.error && <AuthNotice tone="danger">{state.error}</AuthNotice>}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required placeholder="ten@ducquang.vn" />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Đang gửi…" : "Gửi liên kết đặt lại"}</Button>
        </form>
      )}
      <div className="mt-4 text-center">
        <Link href="/login" className="text-[13px] text-muted hover:text-ink hover:underline">← Quay lại đăng nhập</Link>
      </div>
      <p className="mt-6 text-[12px] text-muted text-center">Không nhận được thư? Liên hệ Quản trị hệ thống để được đặt lại mật khẩu.</p>
    </AuthShell>
  );
}
