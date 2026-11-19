"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { setNewPassword, type ResetState } from "../actions";
import { AuthNotice } from "../auth-shell";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="space-y-4">
      {state.error && <AuthNotice tone="danger">{state.error}</AuthNotice>}
      <div>
        <Label htmlFor="password">Mật khẩu mới</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
      </div>
      <div>
        <Label htmlFor="confirm">Nhập lại mật khẩu mới</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Đang lưu…" : "Lưu mật khẩu mới"}</Button>
    </form>
  );
}
