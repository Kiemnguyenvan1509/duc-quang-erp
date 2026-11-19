import { PathTabs } from "@/components/ui/path-tabs";
import { requirePermission } from "@/lib/auth/guard";

export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermission("warehouse");
  const all = user.permissions.warehouse?.VIEW === "ALL";
  const tabs = [
    { href: "/kho", label: "Tồn kho", match: ["/kho/vat-tu"] },
    { href: "/kho/phieu", label: all ? "Phiếu nhập / xuất / kiểm kê" : "Đề nghị xuất kho của tôi" },
    ...(all ? [{ href: "/kho/the-kho", label: "Thẻ kho" }] : []),
  ];
  return (
    <div className="space-y-4">
      <PathTabs tabs={tabs} />
      {children}
    </div>
  );
}
