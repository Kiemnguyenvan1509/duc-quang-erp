import { notFound } from "next/navigation";
import { PathTabs } from "@/components/ui/path-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can, canExportAny, canOpenSystemMenu } from "@/lib/auth/types";

export default async function SystemLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const p = user.permissions;
  if (!canOpenSystemMenu(p)) notFound();
  const tabs = [
    ...(canExportAny(p) ? [{ href: "/he-thong", label: "Báo cáo" }] : []),
    ...(can(p, "system", "MANAGE") ? [{ href: "/he-thong/tai-khoan", label: "Tài khoản" }] : []),
    ...(can(p, "system", "VIEW") || can(p, "system", "MANAGE") ? [{ href: "/he-thong/phan-quyen", label: "Phân quyền" }] : []),
    ...(p.system?.VIEW === "ALL" || can(p, "system", "MANAGE") ? [{ href: "/he-thong/nhat-ky", label: "Nhật ký thao tác" }] : []),
    ...(can(p, "system", "MANAGE") ? [{ href: "/he-thong/cau-hinh", label: "Cấu hình" }] : []),
  ];
  return (
    <div className="space-y-4">
      {tabs.length > 1 && <PathTabs tabs={tabs} />}
      {children}
    </div>
  );
}
