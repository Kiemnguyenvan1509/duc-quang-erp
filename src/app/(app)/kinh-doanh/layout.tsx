import { PathTabs } from "@/components/ui/path-tabs";
import { requirePermission } from "@/lib/auth/guard";

export default async function SalesLayout({ children }: { children: React.ReactNode }) {
  await requirePermission("sales");
  return (
    <div className="space-y-4">
      <PathTabs
        tabs={[
          { href: "/kinh-doanh", label: "Việc hôm nay" },
          { href: "/kinh-doanh/pipeline", label: "Pipeline", match: ["/kinh-doanh/co-hoi"] },
          { href: "/kinh-doanh/bao-gia", label: "Báo giá" },
          { href: "/kinh-doanh/hop-dong", label: "Hợp đồng" },
        ]}
      />
      {children}
    </div>
  );
}
