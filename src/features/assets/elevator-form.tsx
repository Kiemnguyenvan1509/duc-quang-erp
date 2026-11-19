import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import type { ActionState } from "@/lib/actions";
import { ELEVATOR_ORIGIN, ELEVATOR_STATUS, options } from "@/lib/labels";
import type { Database } from "@/types/database";

type Elevator = Database["public"]["Tables"]["elevators"]["Row"];
type Opt = { value: string; label: string };

export function ElevatorForm({
  action, d, projects, contracts, technicians, cancelHref, defaults,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  d?: Elevator;
  projects: Opt[];
  contracts: Opt[];
  technicians: Opt[];
  cancelHref: string;
  defaults?: { customer?: string; project?: string };
}) {
  return (
    <ActionForm action={action} className="space-y-6">
      {d && <input type="hidden" name="id" value={d.id} />}
      <Section title="Chủ sở hữu & nguồn thiết bị">
        <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…"
          defaultValue={d?.customer_id ?? defaults?.customer} className="md:col-span-2" />
        <SelectField name="project_id" label="Công trình" placeholder="— Không thuộc công trình —" options={projects} defaultValue={d?.project_id ?? defaults?.project} />
        <TextField name="code" label="Mã thang máy" defaultValue={d?.code ?? ""} hint={d ? undefined : "Để trống để hệ thống tự sinh (TM00001)"} />
        <SelectField name="origin" label="Phân loại" required options={options(ELEVATOR_ORIGIN)} defaultValue={d?.origin ?? "ducquang"} />
        <TextField name="original_installer" label="Đơn vị lắp đặt ban đầu" defaultValue={d?.original_installer ?? ""} hint="Bắt buộc nếu thang không do Đức Quang lắp" />
      </Section>
      <Section title="Thông số kỹ thuật">
        <TextField name="brand" label="Thương hiệu" defaultValue={d?.brand ?? ""} placeholder="Mitsubishi, Fuji, Otis…" />
        <TextField name="model" label="Model" defaultValue={d?.model ?? ""} />
        <TextField name="elevator_kind" label="Loại thang" defaultValue={d?.elevator_kind ?? ""} placeholder="Tải khách, tải hàng, gia đình, bệnh viện…" />
        <TextField name="serial_no" label="Số seri" defaultValue={d?.serial_no ?? ""} />
        <TextField name="capacity_kg" label="Tải trọng (kg)" type="number" min={1} defaultValue={d?.capacity_kg ?? ""} />
        <TextField name="floors" label="Số tầng / điểm dừng" type="number" min={1} defaultValue={d?.floors ?? ""} />
        <TextField name="speed_mps" label="Tốc độ (m/s)" inputMode="decimal" defaultValue={d?.speed_mps ?? ""} />
        <TextField name="location" label="Vị trí lắp đặt" defaultValue={d?.location ?? ""} placeholder="Tòa A, thang số 2…" />
      </Section>
      <Section title="Bàn giao, bảo hành & bảo trì">
        <TextField name="handover_date" label="Ngày bàn giao" type="date" defaultValue={d?.handover_date ?? ""} />
        <TextField name="warranty_until" label="Bảo hành đến" type="date" defaultValue={d?.warranty_until ?? ""} />
        <SelectField name="maintenance_contract_id" label="Hợp đồng bảo trì" placeholder="— Chưa có —" options={contracts} defaultValue={d?.maintenance_contract_id ?? ""} />
        <SelectField name="technician_id" label="Kỹ thuật viên phụ trách" placeholder="— Chưa giao —" options={technicians} defaultValue={d?.technician_id ?? ""} />
        <SelectField name="status" label="Tình trạng" options={options(ELEVATOR_STATUS)} defaultValue={d?.status ?? "operating"} />
        <div />
        <TextAreaField name="note" label="Ghi chú" rows={3} defaultValue={d?.note ?? ""} className="md:col-span-2" />
      </Section>
      <div className="flex gap-2">
        <SubmitButton icon="save">Lưu hồ sơ thang</SubmitButton>
        <Link href={cancelHref} className={buttonClass("secondary")}>Hủy</Link>
      </div>
    </ActionForm>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted mb-3">{title}</legend>
      <FormGrid>{children}</FormGrid>
    </fieldset>
  );
}
