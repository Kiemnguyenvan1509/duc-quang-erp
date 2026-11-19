import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createWorkOrder } from "@/features/service/actions";
import { getTechnicianOptions } from "@/features/common";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { options, PRIORITY, WORK_ORDER_TYPE } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Tạo phiếu công việc" };

export default async function NewWorkOrderPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("maintenance", "CREATE");
  const sp = await searchParams;
  const supabase = await createClient();
  const canAssign = can(user.permissions, "maintenance", "ASSIGN") || can(user.permissions, "dispatch", "ASSIGN");

  const { data: incident } = sp.incident
    ? await supabase.from("incidents").select("id, code, elevator_id, severity, description").eq("id", sp.incident).is("deleted_at", null).maybeSingle()
    : { data: null };

  const [technicians, { data: contracts }, { data: quotes }] = await Promise.all([
    canAssign ? getTechnicianOptions() : Promise.resolve([]),
    supabase.from("contracts").select("id, code, title, customer:customers(name)").eq("status", "active").is("deleted_at", null).order("code").limit(500),
    supabase.from("quotations").select("id, code, title, customer:customers(name)").in("status", ["approved", "sent", "accepted"]).is("deleted_at", null).order("created_at", { ascending: false }).limit(500),
  ]);

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/bao-tri">Phiếu công việc</BackLink>
      <PageHeader title="Tạo phiếu công việc"
        description={incident ? `Xử lý sự cố ${incident.code}` : "Phiếu sửa chữa tính phí cần báo giá đã duyệt; khoản thu chỉ phát sinh sau khi nghiệm thu."} />
      <Card className="p-6">
        <ActionForm action={createWorkOrder} className="space-y-6">
          {incident && <input type="hidden" name="incident_id" value={incident.id} />}
          <FormGrid>
            <SelectField name="type" label="Loại phiếu" required options={options(WORK_ORDER_TYPE)}
              defaultValue={incident ? (incident.severity === "normal" ? "repair_in_contract" : "emergency") : (sp.type ?? "repair_in_contract")} />
            <SelectField name="priority" label="Mức ưu tiên" options={options(PRIORITY)}
              defaultValue={incident && incident.severity !== "normal" ? "urgent" : "normal"} />
            <RemoteSelect kind="elevators" name="elevator_id" label="Thang máy" required placeholder="Gõ mã thang, vị trí, số seri…"
              defaultValue={incident?.elevator_id ?? sp.elevator} className="md:col-span-2" />
            <TextField name="title" label="Nội dung công việc" required className="md:col-span-2"
              defaultValue={incident ? `Xử lý sự cố ${incident.code}` : ""} placeholder="Thay cáp tải, kiểm tra cửa tầng…" />
            <TextAreaField name="description" label="Mô tả chi tiết" rows={3} className="md:col-span-2" defaultValue={incident?.description ?? ""} />
            <TextField name="planned_date" label="Ngày thực hiện" type="date" required defaultValue={vnToday()} />
            {canAssign ? (
              <SelectField name="technician_id" label="Kỹ thuật viên" placeholder="— Chưa giao —" options={technicians} />
            ) : (
              <>
                <input type="hidden" name="technician_id" value={user.id} />
                <p className="text-[12px] text-muted self-end pb-2">Phiếu sẽ giao cho chính bạn.</p>
              </>
            )}
            <SelectField name="contract_id" label="Theo hợp đồng" placeholder="— Không —"
              options={(contracts ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.customer?.name ?? c.title}` }))} />
            <SelectField name="quotation_id" label="Báo giá (căn cứ thu tiền)" placeholder="— Không —"
              hint="Bắt buộc với sửa chữa tính phí"
              options={(quotes ?? []).map((q) => ({ value: q.id, label: `${q.code} · ${q.customer?.name ?? q.title}` }))} />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="save">Tạo phiếu</SubmitButton>
            <Link href="/bao-tri" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
