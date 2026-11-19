import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createIncident } from "@/features/service/actions";
import { requirePermission } from "@/lib/auth/guard";
import { INCIDENT_SEVERITY, options } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";

export const metadata: Metadata = { title: "Báo sự cố" };

export default async function NewIncidentPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("maintenance", "CREATE");
  const sp = await searchParams;
  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/bao-tri/su-co">Sự cố</BackLink>
      <PageHeader title="Báo sự cố" description="Sự cố khẩn / kẹt người được báo ngay cho Trưởng bộ phận kỹ thuật." />
      <Card className="p-6">
        <ActionForm action={createIncident} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="elevators" name="elevator_id" label="Thang máy" required placeholder="Gõ mã thang, vị trí, số seri…" defaultValue={sp.elevator} className="md:col-span-2" />
            <SelectField name="severity" label="Mức độ" options={options(INCIDENT_SEVERITY)} defaultValue="normal" />
            <div />
            <TextAreaField name="description" label="Mô tả sự cố" required rows={3} className="md:col-span-2" placeholder="Thang dừng giữa tầng, cửa không đóng, có tiếng kêu lạ…" />
            <TextField name="reporter_name" label="Người báo" placeholder="Bảo vệ tòa nhà, chị Lan…" />
            <TextField name="reporter_phone" label="SĐT người báo" type="tel" />
            <TextAreaField name="proposal" label="Đề xuất xử lý" rows={2} className="md:col-span-2" />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="campaign">Gửi báo sự cố</SubmitButton>
            <Link href="/bao-tri/su-co" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
