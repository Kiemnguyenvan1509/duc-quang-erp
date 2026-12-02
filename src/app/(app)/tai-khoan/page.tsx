import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { InfoList } from "@/components/ui/misc";
import { changeOwnPassword } from "@/features/account/actions";
import { requireUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "Hồ sơ cá nhân" };

export default async function MyAccountPage() {
  const user = await requireUser();
  return (
    <div className="space-y-4 max-w-3xl">
      <Card>
        <CardHeader title="Hồ sơ cá nhân" description="Họ tên, phòng ban, vai trò do Quản trị hệ thống cập nhật." />
        <div className="p-5">
          <InfoList items={[
            { label: "Họ và tên", value: user.fullName },
            { label: "Email đăng nhập", value: user.email },
            { label: "Chức vụ", value: user.position },
            { label: "Phòng ban", value: user.departmentName },
            { label: "Vai trò", value: <span className="flex flex-wrap gap-1">{user.roles.map((r) => <Badge key={r.code} tone="gold">{r.name}</Badge>)}</span> },
          ]} />
        </div>
      </Card>
      <Card>
        <CardHeader title="Đổi mật khẩu" description="Nên đổi ngay mật khẩu tạm do Quản trị cấp. Tối thiểu 8 ký tự. Đổi xong, mọi thiết bị (kể cả máy này) sẽ được đăng xuất — đăng nhập lại bằng mật khẩu mới." />
        <ActionForm action={changeOwnPassword} resetOnSuccess className="p-5 space-y-4 max-w-md">
          <TextField name="current" label="Mật khẩu hiện tại" type="password" required autoComplete="current-password" />
          <TextField name="next" label="Mật khẩu mới" type="password" required minLength={8} autoComplete="new-password" />
          <TextField name="confirm" label="Nhập lại mật khẩu mới" type="password" required minLength={8} autoComplete="new-password" />
          <SubmitButton icon="key">Đổi mật khẩu</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
