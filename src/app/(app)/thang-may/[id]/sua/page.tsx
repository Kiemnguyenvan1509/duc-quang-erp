import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { updateElevator } from "@/features/assets/actions";
import { ElevatorForm } from "@/features/assets/elevator-form";
import { getElevatorFormOptions } from "@/features/assets/elevator-options";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sửa hồ sơ thang máy" };

export default async function EditElevatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("elevators", "UPDATE");
  const supabase = await createClient();
  const [{ data: e }, opts] = await Promise.all([
    supabase.from("elevators").select("*").eq("id", id).is("deleted_at", null).maybeSingle(),
    getElevatorFormOptions(),
  ]);
  if (!e) notFound();
  return (
    <div className="space-y-4 max-w-4xl">
      <BackLink href={`/thang-may/${id}`}>{e.code}</BackLink>
      <PageHeader title={`Sửa hồ sơ thang ${e.code}`} />
      <Card className="p-6">
        <ElevatorForm action={updateElevator} d={e} {...opts} cancelHref={`/thang-may/${id}`} />
      </Card>
    </div>
  );
}
