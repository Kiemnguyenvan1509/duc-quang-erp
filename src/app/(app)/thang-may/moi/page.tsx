import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createElevator } from "@/features/assets/actions";
import { ElevatorForm } from "@/features/assets/elevator-form";
import { getElevatorFormOptions } from "@/features/assets/elevator-options";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";

export const metadata: Metadata = { title: "Thêm thang máy" };

export default async function NewElevatorPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("elevators", "CREATE");
  const sp = await searchParams;
  const opts = await getElevatorFormOptions();
  return (
    <div className="space-y-4 max-w-4xl">
      <BackLink href="/thang-may">Hồ sơ thang máy</BackLink>
      <PageHeader title="Thêm hồ sơ thang máy" />
      <Card className="p-6">
        <ElevatorForm action={createElevator} {...opts} defaults={{ customer: sp.customer, project: sp.project }}
          cancelHref={sp.project ? `/cong-trinh/${sp.project}` : "/thang-may"} />
      </Card>
    </div>
  );
}
