"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, formObject, parseForm, type ActionState } from "@/lib/actions";
import { nullify, opt, optUuid, posQty, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const WO_TYPES = ["maintenance", "repair_in_contract", "repair_paid", "part_replacement", "emergency"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const CONDITIONS = ["operating", "faulty", "stopped", "decommissioned"] as const;

const woSchema = z.object({
  type: z.enum(WO_TYPES),
  priority: z.enum(PRIORITIES),
  elevator_id: z.uuid({ error: "Chọn thang máy" }),
  title: req("Nhập nội dung công việc"),
  description: opt,
  planned_date: z.string({ error: "Chọn ngày thực hiện" }).regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ"),
  technician_id: optUuid,
  contract_id: optUuid,
  quotation_id: optUuid,
  incident_id: optUuid,
});

export async function createWorkOrder(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(woSchema, formData);
  if (state) return state;
  if ((data.type === "repair_paid") && !data.quotation_id) {
    return { error: "Sửa chữa tính phí cần báo giá làm căn cứ thu tiền", fieldErrors: { quotation_id: "Chọn báo giá" } };
  }
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("work_orders").insert(nullify(data)).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/bao-tri", "layout");
  revalidatePath("/dieu-phoi");
  redirect(`/bao-tri/${row.id}`);
}

export async function assignWorkOrder(_: ActionState, formData: FormData): Promise<ActionState> {
  const p = z.object({ id: z.uuid(), technician_id: optUuid, planned_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(formObject(formData));
  if (!p.success) return { error: "Yêu cầu không hợp lệ" };
  const supabase = await createClient();
  const patch: { technician_id: string | null; planned_date?: string } = { technician_id: p.data.technician_id ?? null };
  if (p.data.planned_date) patch.planned_date = p.data.planned_date;
  const { error } = await supabase.from("work_orders").update(patch).eq("id", p.data.id);
  if (error) return dbError(error);
  revalidatePath("/bao-tri", "layout");
  revalidatePath("/dieu-phoi");
  revalidatePath("/tong-quan");
  return { ok: true, message: p.data.technician_id ? "Đã phân công" : "Đã bỏ phân công" };
}

export async function workOrderTransition(_: ActionState, formData: FormData): Promise<ActionState> {
  const p = z.object({
    id: z.uuid(),
    status: z.enum(["in_progress", "completed", "approved", "cancelled", "return"]),
    result_note: opt,
    elevator_condition: z.enum(CONDITIONS).optional(),
    customer_signoff: opt,
    approval_note: opt,
  }).safeParse(formObject(formData));
  if (!p.success) return { error: "Yêu cầu không hợp lệ" };
  const d = p.data;
  if (d.status === "completed") {
    const fe: Record<string, string> = {};
    if (!d.result_note) fe.result_note = "Nhập kết quả thực hiện";
    if (!d.elevator_condition) fe.elevator_condition = "Chọn tình trạng thang";
    if (Object.keys(fe).length) return { error: "Biên bản còn thiếu thông tin", fieldErrors: fe };
  }
  if (d.status === "return" && !d.approval_note) return { error: "Nhập lý do trả lại", fieldErrors: { approval_note: "Bắt buộc" } };

  const supabase = await createClient();
  const patch =
    d.status === "completed" ? { status: "completed" as const, result_note: d.result_note, elevator_condition: d.elevator_condition, customer_signoff: d.customer_signoff ?? null }
    : d.status === "return" ? { status: "in_progress" as const, approval_note: d.approval_note }
    : d.status === "approved" ? { status: "approved" as const, approval_note: d.approval_note ?? null }
    : { status: d.status };
  const { error } = await supabase.from("work_orders").update(patch).eq("id", d.id);
  if (error) return dbError(error);
  revalidatePath("/bao-tri", "layout");
  revalidatePath("/dieu-phoi");
  revalidatePath("/tong-quan");
  const msg: Record<string, string> = {
    in_progress: "Đã bắt đầu thực hiện", completed: "Đã nộp biên bản, chờ duyệt", approved: "Đã nghiệm thu",
    cancelled: "Đã hủy phiếu", return: "Đã trả lại cho kỹ thuật viên",
  };
  return { ok: true, message: msg[d.status] };
}

const materialSchema = z.object({
  work_order_id: z.uuid(),
  item_id: optUuid,
  material_name: opt,
  unit: opt,
  quantity: posQty("Số lượng phải > 0"),
  note: opt,
});

export async function addMaterial(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(materialSchema, formData);
  if (state) return state;
  if (!data.item_id && !data.material_name) {
    return { error: "Chọn vật tư từ kho hoặc nhập tên vật tư ngoài danh mục", fieldErrors: { material_name: "Bắt buộc khi không chọn từ kho" } };
  }
  const supabase = await createClient();
  // Vật tư từ danh mục: tên, đơn vị do database điền theo danh mục
  const { error } = await supabase.from("work_order_materials").insert({ ...nullify(data), material_name: data.material_name ?? "", unit: data.unit ?? "cái" });
  if (error) return dbError(error);
  revalidatePath(`/bao-tri/${data.work_order_id}`);
  return { ok: true };
}

export async function deleteMaterial(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), work_order_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, work_order_id } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("work_order_materials").delete().eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/bao-tri/${work_order_id}`);
  return { ok: true };
}

export async function deletePhoto(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), work_order_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, work_order_id } = parsed.data;
  const supabase = await createClient();
  const { data: photo, error } = await supabase
    .from("work_order_photos")
    .delete()
    .eq("id", id)
    .eq("work_order_id", work_order_id)
    .select("storage_path")
    .maybeSingle();
  if (error) return dbError(error);
  if (!photo) return { error: "Không tìm thấy ảnh hoặc bạn không có quyền xóa" };
  await supabase.storage.from("work-order-photos").remove([photo.storage_path]);
  revalidatePath(`/bao-tri/${work_order_id}`);
  return { ok: true };
}

const incidentSchema = z.object({
  elevator_id: z.uuid({ error: "Chọn thang máy" }),
  severity: z.enum(["normal", "urgent", "trapped"]),
  description: req("Mô tả sự cố"),
  reporter_name: opt,
  reporter_phone: opt,
  proposal: opt,
});

export async function createIncident(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(incidentSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("incidents").insert(nullify(data)).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/bao-tri", "layout");
  redirect(`/bao-tri/su-co/${row.id}`);
}

export async function closeIncident(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), status: z.enum(["resolved", "cancelled"]) }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, status } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("incidents").update({ status }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/bao-tri", "layout");
  return { ok: true };
}

export async function markNotificationsRead(_: ActionState, formData: FormData): Promise<ActionState> {
  const id = formData.get("id");
  const supabase = await createClient();
  await supabase.rpc("mark_notifications_read", id ? { p_id: Number(id) } : {});
  revalidatePath("/", "layout");
  return { ok: true };
}
