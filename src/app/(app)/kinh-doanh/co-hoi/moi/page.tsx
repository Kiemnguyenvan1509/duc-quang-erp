import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createOpportunity } from "@/features/sales/actions";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";

export const metadata: Metadata = { title: "Tạo cơ hội" };

export default async function NewOpportunityPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("sales", "CREATE");
  const sp = await searchParams;

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/kinh-doanh/pipeline">Pipeline</BackLink>
      <PageHeader title="Tạo cơ hội kinh doanh" description="Cơ hội bắt đầu ở bước 1 - Nhận khách hàng." />
      <Card className="p-6">
        <ActionForm action={createOpportunity} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…"
              defaultValue={sp.customer} className="md:col-span-2" hint="Chưa có khách? Thêm ở mục Khách hàng trước." />
            <TextField name="title" label="Tên cơ hội" required placeholder="VD: Lắp 2 thang tải khách tòa nhà A" className="md:col-span-2" />
            <TextField name="expected_value" label="Giá trị dự kiến (đ)" inputMode="numeric" placeholder="1.500.000.000" />
            <TextField name="elevator_count" label="Số thang" type="number" min={0} defaultValue={1} />
            <TextField name="next_action_at" label="Hẹn bước tiếp theo" type="datetime-local" />
            <TextAreaField name="next_action_note" label="Việc cần làm tiếp" rows={2} />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="save">Tạo cơ hội</SubmitButton>
            <Link href="/kinh-doanh/pipeline" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
