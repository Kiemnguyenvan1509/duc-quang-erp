import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SoftDeleteForm } from "@/components/soft-delete-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SubmitButton } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackLink, InfoList } from "@/components/ui/misc";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { updateProject } from "@/features/assets/actions";
import { ProjectFields } from "@/features/assets/project-fields";
import { getTechnicianOptions } from "@/features/common";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { ELEVATOR_STATUS, PROJECT_STATUS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Công trình" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePermission("projects");
  const p = user.permissions;
  const supabase = await createClient();

  const { data: pr } = await supabase
    .from("projects")
    .select("*, customer:customers(id, name, phone), contract:contracts(id, code, title), sale:profiles!projects_sale_owner_id_fkey(full_name), lead:profiles!projects_technical_lead_id_fkey(full_name)")
    .eq("id", id).is("deleted_at", null).maybeSingle();
  if (!pr) notFound();

  const canAssign = can(p, "projects", "ASSIGN");
  const [{ data: elevators }, leads] = await Promise.all([
    supabase.from("elevators").select("id, code, brand, model, capacity_kg, floors, status").eq("project_id", id).is("deleted_at", null).order("code"),
    canAssign ? getTechnicianOptions() : Promise.resolve([]),
  ]);
  const st = PROJECT_STATUS[pr.status];

  return (
    <div className="space-y-4">
      <BackLink href="/cong-trinh">Danh sách công trình</BackLink>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-surface border border-line p-4 lg:p-6 rounded-lg shadow-card">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="tnum text-[12px] text-muted">{pr.code}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <h1 className="text-[22px] lg:text-[28px] leading-9 font-semibold tracking-[-0.015em]">{pr.name}</h1>
          <p className="text-muted mt-1">
            <Link href={`/khach-hang/${pr.customer?.id}`} className="font-medium text-ink hover:underline">{pr.customer?.name}</Link>
            {pr.address && <> · {pr.address}</>}
          </p>
          <div className="flex items-center gap-3 mt-3 max-w-md">
            <div className="flex-1 h-2 bg-canvas rounded-sm overflow-hidden"><div className="h-full bg-gold" style={{ width: `${pr.progress}%` }} /></div>
            <span className="tnum font-semibold">{pr.progress}%</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(p, "elevators", "CREATE") && (
            <Link href={`/thang-may/moi?customer=${pr.customer_id}&project=${id}`} className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Thêm thang máy</Link>
          )}
          {can(p, "projects", "DELETE") && <SoftDeleteForm table="projects" id={id} redirectTo="/cong-trinh" />}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Thang máy của công trình" description={`${elevators?.length ?? 0}/${pr.elevator_count} thang đã có hồ sơ`} />
            <Table>
              <THead><Th>Mã thang</Th><Th>Thông số</Th><Th>Trạng thái</Th></THead>
              <tbody>
                {(elevators ?? []).map((e) => (
                  <Tr key={e.id}>
                    <Td><CellLink href={`/thang-may/${e.id}`} sub={[e.brand, e.model].filter(Boolean).join(" ")}>{e.code}</CellLink></Td>
                    <Td className="tnum">{[e.capacity_kg && `${e.capacity_kg} kg`, e.floors && `${e.floors} tầng`].filter(Boolean).join(" · ") || "—"}</Td>
                    <Td><Badge tone={ELEVATOR_STATUS[e.status].tone}>{ELEVATOR_STATUS[e.status].label}</Badge></Td>
                  </Tr>
                ))}
                {!elevators?.length && <EmptyRow colSpan={3}>Chưa có hồ sơ thang máy</EmptyRow>}
              </tbody>
            </Table>
          </Card>
          {can(p, "projects", "UPDATE") && (
            <Card>
              <CardHeader title="Cập nhật công trình" />
              <ActionForm action={updateProject} className="p-5 space-y-4">
                <input type="hidden" name="id" value={id} />
                <FormGrid><ProjectFields d={pr} leadOptions={canAssign ? leads : undefined} /></FormGrid>
                <SubmitButton icon="save">Lưu</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
        <Card className="self-start">
          <CardHeader title="Thông tin" />
          <div className="p-5">
            <InfoList cols={1} items={[
              { label: "Hợp đồng", value: pr.contract && (can(p, "sales", "VIEW")
                ? <Link className="hover:underline" href={`/kinh-doanh/hop-dong/${pr.contract.id}`}>{pr.contract.code} · {pr.contract.title}</Link>
                : `${pr.contract.code} · ${pr.contract.title}`) },
              { label: "Sale phụ trách", value: pr.sale?.full_name },
              { label: "Kỹ thuật phụ trách", value: pr.lead?.full_name ?? "Chưa giao" },
              { label: "Liên hệ khách", value: pr.customer?.phone },
              { label: "Khởi công", value: formatDate(pr.start_date) },
              { label: "Dự kiến bàn giao", value: formatDate(pr.expected_handover) },
              { label: "Bàn giao thực tế", value: formatDate(pr.handover_date) },
              { label: "Ghi chú", value: pr.note && <span className="whitespace-pre-line">{pr.note}</span> },
            ]} />
          </div>
        </Card>
      </div>
    </div>
  );
}
