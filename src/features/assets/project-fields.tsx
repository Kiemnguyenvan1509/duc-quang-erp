import { SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { options, PROJECT_STATUS } from "@/lib/labels";
import type { Database } from "@/types/database";

type Project = Database["public"]["Tables"]["projects"]["Row"];

export function ProjectFields({ d, leadOptions }: { d?: Partial<Project>; leadOptions?: { value: string; label: string }[] }) {
  return (
    <>
      <TextField name="name" label="Tên công trình" required defaultValue={d?.name ?? ""} className="md:col-span-2" />
      <TextField name="address" label="Địa chỉ công trình" defaultValue={d?.address ?? ""} className="md:col-span-2" />
      <SelectField name="status" label="Trạng thái" options={options(PROJECT_STATUS)} defaultValue={d?.status ?? "planning"} />
      <TextField name="progress" label="Tiến độ (%)" type="number" min={0} max={100} defaultValue={d?.progress ?? 0} />
      <TextField name="elevator_count" label="Số thang" type="number" min={0} defaultValue={d?.elevator_count ?? 1} />
      {leadOptions ? (
        <SelectField name="technical_lead_id" label="Kỹ thuật phụ trách" placeholder="— Chưa giao —" options={leadOptions} defaultValue={d?.technical_lead_id ?? ""} />
      ) : <div />}
      <TextField name="start_date" label="Ngày khởi công" type="date" defaultValue={d?.start_date ?? ""} />
      <TextField name="expected_handover" label="Dự kiến bàn giao" type="date" defaultValue={d?.expected_handover ?? ""} />
      <TextField name="handover_date" label="Ngày bàn giao thực tế" type="date" defaultValue={d?.handover_date ?? ""} />
      <div />
      <TextAreaField name="note" label="Ghi chú" rows={3} defaultValue={d?.note ?? ""} className="md:col-span-2" />
    </>
  );
}
