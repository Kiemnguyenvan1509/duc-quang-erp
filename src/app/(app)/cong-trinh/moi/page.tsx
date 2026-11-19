import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SubmitButton } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createProject } from "@/features/assets/actions";
import { ProjectFields } from "@/features/assets/project-fields";
import { getTechnicianOptions } from "@/features/common";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import type { SearchParams } from "@/lib/query";

export const metadata: Metadata = { title: "Tạo công trình" };

export default async function NewProjectPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("projects", "CREATE");
  const sp = await searchParams;
  const canAssign = can(user.permissions, "projects", "ASSIGN");
  const leads = canAssign ? await getTechnicianOptions() : undefined;

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/cong-trinh">Danh sách công trình</BackLink>
      <PageHeader title="Tạo công trình" description="Công trình từ hợp đồng lắp đặt được tạo tự động khi Sale bấm “Chuyển triển khai”." />
      <Card className="p-6">
        <ActionForm action={createProject} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…" defaultValue={sp.customer} className="md:col-span-2" />
            <ProjectFields leadOptions={leads} />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="save">Tạo công trình</SubmitButton>
            <Link href="/cong-trinh" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
