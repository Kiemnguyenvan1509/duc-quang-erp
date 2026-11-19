import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { getStaff, staffOptions } from "@/features/common";
import { createReceivable } from "@/features/finance/actions";
import { requirePermission } from "@/lib/auth/guard";
import { vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Khoản phải thu khác" };

export default async function NewReceivablePage() {
  await requirePermission("finance", "CREATE");
  const staff = await getStaff(["SALES", "SALES_MANAGER", "ACCOUNTANT"]);
  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/cong-no/phai-thu">Khoản phải thu</BackLink>
      <PageHeader title="Khoản phải thu khác" description="Khoản thu từ hợp đồng và sửa chữa được hệ thống tự tạo; dùng mục này cho các khoản phát sinh ngoài." />
      <Card className="p-6">
        <ActionForm action={createReceivable} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…" className="md:col-span-2" />
            <TextField name="description" label="Nội dung" required className="md:col-span-2" />
            <TextField name="amount" label="Số tiền (đ)" required inputMode="numeric" />
            <TextField name="due_date" label="Hạn thanh toán" type="date" defaultValue={vnToday(7)} />
            <SelectField name="collector_id" label="Người phụ trách thu hồi" placeholder="— Chưa giao —" options={staffOptions(staff)} />
            <div />
            <TextAreaField name="note" label="Ghi chú" rows={2} className="md:col-span-2" />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="save">Tạo khoản phải thu</SubmitButton>
            <Link href="/cong-no/phai-thu" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
