import { PathTabs } from "@/components/ui/path-tabs";
import { requirePermission } from "@/lib/auth/guard";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePermission("finance");
  const all = user.permissions.finance?.VIEW === "ALL";
  const tabs = [
    { href: "/cong-no", label: "Tổng công nợ" },
    { href: "/cong-no/phai-thu", label: "Khoản phải thu" },
    { href: "/cong-no/khach-hang", label: "Công nợ khách hàng" },
    ...(all ? [
      { href: "/cong-no/nha-cung-cap", label: "Công nợ nhà cung cấp", match: ["/cong-no/phai-tra"] },
      { href: "/cong-no/thu-chi", label: "Thu chi" },
    ] : []),
  ];
  return (
    <div className="space-y-4">
      <PathTabs tabs={tabs} />
      {children}
    </div>
  );
}
