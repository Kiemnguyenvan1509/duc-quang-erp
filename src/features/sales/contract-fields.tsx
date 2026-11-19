import { SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { CONTRACT_TYPE, options } from "@/lib/labels";

/** Các trường chung của hợp đồng (tạo mới & sửa khi còn nháp). */
export function ContractFields({
  d,
}: {
  d?: Partial<{
    title: string; contract_type: string; value: number | string; vat_rate: number | string;
    start_date: string | null; end_date: string | null; maintenance_interval_months: number | null; note: string | null;
  }>;
}) {
  return (
    <>
      <TextField name="title" label="Tên hợp đồng" required defaultValue={d?.title ?? ""} className="md:col-span-2" />
      <SelectField name="contract_type" label="Loại hợp đồng" required options={options(CONTRACT_TYPE)} defaultValue={d?.contract_type ?? "installation"} />
      <TextField name="value" label="Giá trị hợp đồng (đ, đã gồm VAT)" required inputMode="numeric" defaultValue={d?.value != null ? String(d.value) : ""} />
      <TextField name="vat_rate" label="VAT (%)" type="number" step="0.01" defaultValue={String(d?.vat_rate ?? 8)} />
      <TextField name="maintenance_interval_months" label="Chu kỳ bảo trì (tháng)" type="number" min={1} max={12}
        defaultValue={d?.maintenance_interval_months ?? ""} hint="Bắt buộc với HĐ bảo trì. Khi HĐ hiệu lực, hệ thống tự sinh lịch bảo trì theo chu kỳ này." />
      <TextField name="start_date" label="Ngày bắt đầu" type="date" defaultValue={d?.start_date ?? ""} />
      <TextField name="end_date" label="Ngày kết thúc" type="date" defaultValue={d?.end_date ?? ""} />
      <TextAreaField name="note" label="Ghi chú / điều khoản chính" rows={3} defaultValue={d?.note ?? ""} className="md:col-span-2" />
    </>
  );
}
