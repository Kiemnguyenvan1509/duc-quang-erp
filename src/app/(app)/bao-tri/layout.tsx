import { PathTabs } from "@/components/ui/path-tabs";
import { requirePermission } from "@/lib/auth/guard";

export default async function MaintenanceLayout({ children }: { children: React.ReactNode }) {
  await requirePermission("maintenance");
  return (
    <div className="space-y-4">
      <PathTabs tabs={[
        { href: "/bao-tri", label: "Phiếu công việc" },
        { href: "/bao-tri/lich", label: "Lịch bảo trì" },
        { href: "/bao-tri/su-co", label: "Sự cố" },
      ]} />
      {children}
    </div>
  );
}
