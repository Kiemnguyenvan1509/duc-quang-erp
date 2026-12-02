"use client";

import { useActionState, useEffect } from "react";
import { login, type LoginState } from "../actions";
import { AuthNotice } from "../auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const redirecting = Boolean(state.redirectTo);

  // Đăng nhập thành công → tải hẳn trang đích (cookie phiên mới chắc chắn được gửi kèm).
  useEffect(() => {
    if (state.redirectTo) window.location.assign(state.redirectTo);
  }, [state.redirectTo]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="ten@ducquang.vn" />
      </div>
      <div>
        <Label htmlFor="password">Mật khẩu</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error && <AuthNotice tone="danger">{state.error}</AuthNotice>}
      <Button type="submit" className="w-full" disabled={pending || redirecting}>
        {pending || redirecting ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>
    </form>
  );
}
