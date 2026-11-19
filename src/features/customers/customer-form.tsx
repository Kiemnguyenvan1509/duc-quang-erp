import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions";
import { CUSTOMER_KIND, CUSTOMER_SOURCE, options } from "@/lib/labels";
import type { Database } from "@/types/database";
import Link from "next/link";
import { PhoneField } from "./phone-field";

type Customer = Database["public"]["Tables"]["customers"]["Row"];

export function CustomerForm({
  action,
  customer,
  ownerOptions,
  cancelHref,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  customer?: Customer;
  ownerOptions?: { value: string; label: string }[];
  cancelHref: string;
}) {
  return (
    <ActionForm action={action} className="space-y-6">
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <FormGrid>
        <TextField name="name" label="Tên khách hàng" required defaultValue={customer?.name} className="md:col-span-2" />
        <PhoneField defaultValue={customer?.phone} excludeId={customer?.id} />
        <TextField name="email" label="Email" type="email" defaultValue={customer?.email ?? ""} />
        <SelectField name="kind" label="Loại khách" options={options(CUSTOMER_KIND)} defaultValue={customer?.kind ?? "company"} />
        <SelectField name="source" label="Phân loại nguồn" options={options(CUSTOMER_SOURCE)} defaultValue={customer?.source ?? "new"} />
        <TextField name="source_note" label="Ghi chú nguồn" hint="VD: người giới thiệu, kênh biết đến" defaultValue={customer?.source_note ?? ""} />
        <TextField name="tax_code" label="Mã số thuế" defaultValue={customer?.tax_code ?? ""} />
        <TextField name="contact_name" label="Người liên hệ" defaultValue={customer?.contact_name ?? ""} />
        <TextField name="contact_title" label="Chức vụ người liên hệ" defaultValue={customer?.contact_title ?? ""} />
        <TextField name="address" label="Địa chỉ" defaultValue={customer?.address ?? ""} className="md:col-span-2" />
        <TextAreaField name="need_note" label="Nhu cầu" defaultValue={customer?.need_note ?? ""} className="md:col-span-2"
          placeholder="Số thang, loại thang, công trình, thời gian dự kiến…" />
        {ownerOptions && (
          <SelectField name="owner_id" label="Nhân viên phụ trách" options={ownerOptions} placeholder="— Tôi phụ trách —" />
        )}
      </FormGrid>
      <div className="flex gap-2">
        <SubmitButton icon="save">Lưu khách hàng</SubmitButton>
        <Link href={cancelHref} className={buttonClass("secondary")}>Hủy</Link>
      </div>
    </ActionForm>
  );
}
