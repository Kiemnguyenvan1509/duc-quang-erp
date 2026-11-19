"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, parseForm, type ActionState } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth/current-user";
import { can } from "@/lib/auth/types";
import { nullify, opt, optDate, optInt, optNumber, optUuid, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const projectSchema = z.object({
  name: req("Nhập tên công trình"),
  address: opt,
  status: z.enum(["planning", "installing", "testing", "handed_over", "on_hold", "cancelled"]),
  elevator_count: optInt,
  start_date: optDate,
  expected_handover: optDate,
  handover_date: optDate,
  progress: z.preprocess((v) => (v === undefined ? 0 : Number(v)), z.number().int().min(0, "0–100").max(100, "0–100")),
  technical_lead_id: optUuid,
  note: opt,
});

export async function createProject(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = projectSchema.extend({ customer_id: z.uuid({ error: "Chọn khách hàng" }), contract_id: optUuid });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  if (data.status === "handed_over" && !data.handover_date) {
    return { error: "Nhập ngày bàn giao", fieldErrors: { handover_date: "Bắt buộc khi đã bàn giao" } };
  }
  const current = await getCurrentUser();
  const canAssign = current ? can(current.permissions, "projects", "ASSIGN") : false;
  const { technical_lead_id, ...rest } = data;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("projects")
    .insert({
      ...nullify(rest),
      elevator_count: rest.elevator_count ?? 1,
      progress: rest.status === "handed_over" ? 100 : rest.progress,
      sale_owner_id: current?.id,
      ...(canAssign && technical_lead_id ? { technical_lead_id } : {}),
    })
    .select("id").single();
  if (error) return dbError(error);
  revalidatePath("/cong-trinh");
  redirect(`/cong-trinh/${row.id}`);
}

export async function updateProject(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = projectSchema.extend({ id: z.uuid() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const { id, technical_lead_id, ...rest } = data;
  if (rest.status === "handed_over" && !rest.handover_date) {
    return { error: "Nhập ngày bàn giao", fieldErrors: { handover_date: "Bắt buộc khi đã bàn giao" } };
  }
  const current = await getCurrentUser();
  const canAssign = current ? can(current.permissions, "projects", "ASSIGN") : false;
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update({
    ...nullify(rest, projectSchema.omit({ technical_lead_id: true }).shape),
    elevator_count: rest.elevator_count ?? 1,
    progress: rest.status === "handed_over" ? 100 : rest.progress,
    ...(canAssign ? { technical_lead_id: technical_lead_id ?? null } : {}),
  }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/cong-trinh");
  revalidatePath(`/cong-trinh/${id}`);
  return { ok: true, message: "Đã cập nhật công trình" };
}

const elevatorSchema = z.object({
  customer_id: z.uuid({ error: "Chọn khách hàng" }),
  project_id: optUuid,
  code: opt,
  origin: z.enum(["ducquang", "takeover", "repair_only"]),
  original_installer: opt,
  brand: opt,
  model: opt,
  elevator_kind: opt,
  capacity_kg: optInt.refine((v) => v === undefined || v > 0, "Tải trọng phải > 0"),
  speed_mps: optNumber,
  floors: optInt.refine((v) => v === undefined || v > 0, "Số tầng phải > 0"),
  location: opt,
  serial_no: opt,
  handover_date: optDate,
  warranty_until: optDate,
  maintenance_contract_id: optUuid,
  technician_id: optUuid,
  status: z.enum(["operating", "faulty", "stopped", "decommissioned"]),
  note: opt,
});

function checkOrigin(d: z.infer<typeof elevatorSchema>): ActionState | undefined {
  if (d.origin !== "ducquang" && !d.original_installer) {
    return { error: "Thang không do Đức Quang lắp cần ghi đơn vị lắp đặt ban đầu", fieldErrors: { original_installer: "Bắt buộc" } };
  }
}

export async function createElevator(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(elevatorSchema, formData);
  if (state) return state;
  const bad = checkOrigin(data);
  if (bad) return bad;
  const { code, ...rest } = data;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("elevators")
    .insert({ ...nullify(rest), ...(code ? { code: code.toUpperCase() } : {}) }).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/thang-may");
  if (data.project_id) revalidatePath(`/cong-trinh/${data.project_id}`);
  redirect(`/thang-may/${row.id}`);
}

export async function updateElevator(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = elevatorSchema.extend({ id: z.uuid() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const bad = checkOrigin(data);
  if (bad) return bad;
  const { id, code, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("elevators").update({
    ...nullify(rest, elevatorSchema.omit({ code: true }).shape),
    ...(code ? { code: code.toUpperCase() } : {}),
  }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/thang-may");
  revalidatePath(`/thang-may/${id}`);
  if (data.project_id) revalidatePath(`/cong-trinh/${data.project_id}`);
  redirect(`/thang-may/${id}`);
}

export async function regenerateQr(_: ActionState, formData: FormData): Promise<ActionState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Yêu cầu không hợp lệ" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_elevator_qr", { p_id: id.data });
  if (error) return dbError(error);
  revalidatePath(`/thang-may/${id.data}`);
  return { ok: true, message: "Đã đổi mã QR. In và dán tem mới lên thang." };
}