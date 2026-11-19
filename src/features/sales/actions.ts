"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, formObject, parseForm, type ActionState } from "@/lib/actions";
import { money, nullify, opt, optDate, optDateTime, optInt, optMoney, optNumber, optUuid, posQty, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const STAGES = ["received", "consulting", "need_recorded", "survey_scheduled", "quoted", "negotiating", "won", "handed_over", "lost"] as const;

const oppSchema = z.object({
  customer_id: z.uuid({ error: "Chọn khách hàng" }),
  title: req("Nhập tên cơ hội"),
  expected_value: optMoney,
  elevator_count: optInt,
  next_action_at: optDateTime,
  next_action_note: opt,
});

export async function createOpportunity(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(oppSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("opportunities").insert(nullify({
    ...data, expected_value: data.expected_value ?? 0, elevator_count: data.elevator_count ?? 1,
  })).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/tong-quan");
  redirect(`/kinh-doanh/co-hoi/${row.id}`);
}

const oppUpdateSchema = oppSchema.omit({ customer_id: true }).extend({
  id: z.uuid(),
  stage: z.enum(STAGES),
  lost_reason: opt,
});

export async function updateOpportunity(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(oppUpdateSchema, formData);
  if (state) return state;
  if (data.stage === "lost" && !data.lost_reason) return { error: "Nhập lý do thất bại", fieldErrors: { lost_reason: "Bắt buộc khi thất bại" } };
  const { id, ...rest } = data;
  const supabase = await createClient();
  const closed = rest.stage === "won" || rest.stage === "lost" || rest.stage === "handed_over";
  const { data: existing } = closed
    ? await supabase.from("opportunities").select("closed_at").eq("id", id).maybeSingle()
    : { data: null };
  const { error } = await supabase.from("opportunities").update({
    ...nullify(rest, oppUpdateSchema.omit({ id: true }).shape),
    expected_value: rest.expected_value ?? 0,
    elevator_count: rest.elevator_count ?? 1,
    closed_at: closed ? (existing?.closed_at ?? new Date().toISOString()) : null,
  }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/tong-quan");
  return { ok: true, message: "Đã cập nhật cơ hội" };
}

export async function moveStage(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), stage: z.enum(STAGES) }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, stage } = parsed.data;
  if (stage === "lost") redirect(`/kinh-doanh/co-hoi/${id}?lost=1`);
  const supabase = await createClient();
  const isClosed = stage === "won" || stage === "handed_over";
  let patch: { stage: typeof stage; closed_at: string | null; lost_reason?: null };
  if (isClosed) {
    const { data: existing } = await supabase.from("opportunities").select("closed_at").eq("id", id).maybeSingle();
    patch = { stage, closed_at: existing?.closed_at ?? new Date().toISOString() };
  } else {
    patch = { stage, closed_at: null, lost_reason: null };
  }
  const { error } = await supabase.from("opportunities").update(patch).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/tong-quan");
  return { ok: true };
}

const quoteHeader = z.object({
  title: req("Nhập tiêu đề báo giá"),
  discount: optMoney,
  vat_rate: optNumber,
  valid_until: optDate,
  note: opt,
});

export async function createQuotation(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = quoteHeader.extend({ customer_id: z.uuid({ error: "Chọn khách hàng" }), opportunity_id: optUuid });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("quotations").insert(nullify({
    ...data, discount: data.discount ?? 0, vat_rate: data.vat_rate ?? 8,
  })).select("id").single();
  if (error) return dbError(error);
  if (data.opportunity_id) {
    await supabase.from("opportunities").update({ stage: "quoted" }).eq("id", data.opportunity_id)
      .in("stage", ["received", "consulting", "need_recorded", "survey_scheduled"]);
  }
  revalidatePath("/kinh-doanh", "layout");
  redirect(`/kinh-doanh/bao-gia/${row.id}`);
}

export async function updateQuotation(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = quoteHeader.extend({ id: z.uuid() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const { id, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("quotations").update({
    ...nullify(rest, quoteHeader.shape), discount: rest.discount ?? 0, vat_rate: rest.vat_rate ?? 8,
  }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/bao-gia/${id}`);
  return { ok: true, message: "Đã lưu" };
}

const itemSchema = z.object({
  quotation_id: z.uuid(),
  description: req("Nhập hạng mục"),
  unit: opt,
  quantity: posQty("Số lượng phải > 0"),
  unit_price: money("Đơn giá không hợp lệ"),
});

export async function addQuotationItem(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(itemSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { count } = await supabase.from("quotation_items").select("id", { count: "exact", head: true }).eq("quotation_id", data.quotation_id);
  const { error } = await supabase.from("quotation_items").insert({ ...data, unit: data.unit ?? "bộ", sort_order: (count ?? 0) + 1 });
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/bao-gia/${data.quotation_id}`);
  return { ok: true };
}

export async function deleteQuotationItem(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), quotation_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, quotation_id } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("quotation_items").delete().eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/bao-gia/${quotation_id}`);
  return { ok: true };
}

const QUOTE_TARGETS = ["draft", "pending_approval", "sent", "accepted", "declined", "cancelled"] as const;

export async function quotationTransition(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), status: z.enum(QUOTE_TARGETS) }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, status } = parsed.data;
  const supabase = await createClient();
  if (status === "pending_approval") {
    const { count } = await supabase.from("quotation_items").select("id", { count: "exact", head: true }).eq("quotation_id", id);
    if (!count) return { error: "Báo giá chưa có hạng mục nào" };
  }
  const { data: q, error } = await supabase.from("quotations").update({ status }).eq("id", id).select("opportunity_id").single();
  if (error) return dbError(error);
  if (q.opportunity_id && (status === "sent" || status === "accepted")) {
    await supabase.from("opportunities").update({ stage: status === "sent" ? "quoted" : "negotiating" })
      .eq("id", q.opportunity_id).in("stage", ["received", "consulting", "need_recorded", "survey_scheduled", "quoted"]);
  }
  revalidatePath("/kinh-doanh", "layout");
  return { ok: true };
}

export async function approveQuotation(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), decision: z.enum(["approve", "reject"]), note: opt }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const d = parsed.data;
  if (d.decision === "reject" && !d.note) return { error: "Nhập lý do từ chối", fieldErrors: { note: "Bắt buộc khi từ chối" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_quotation", { p_id: d.id, p_approve: d.decision === "approve", p_note: d.note });
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  return { ok: true, message: d.decision === "approve" ? "Đã duyệt báo giá" : "Đã từ chối báo giá" };
}

const contractHeader = z.object({
  title: req("Nhập tên hợp đồng"),
  contract_type: z.enum(["installation", "maintenance", "repair", "parts"]),
  value: money("Nhập giá trị hợp đồng"),
  vat_rate: optNumber,
  start_date: optDate,
  end_date: optDate,
  maintenance_interval_months: optInt.refine((v) => v === undefined || (v >= 1 && v <= 12), "Chu kỳ bảo trì từ 1 đến 12 tháng"),
  note: opt,
});

function validateContract(d: z.infer<typeof contractHeader>): ActionState | undefined {
  if (d.contract_type === "maintenance" && !d.maintenance_interval_months) {
    return { error: "Hợp đồng bảo trì cần chu kỳ bảo trì", fieldErrors: { maintenance_interval_months: "Bắt buộc với HĐ bảo trì" } };
  }
  if (d.start_date && d.end_date && d.end_date < d.start_date) {
    return { error: "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu", fieldErrors: { end_date: "Không hợp lệ" } };
  }
}

export async function createContract(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = contractHeader.extend({ customer_id: z.uuid({ error: "Chọn khách hàng" }), quotation_id: optUuid, opportunity_id: optUuid });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const bad = validateContract(data);
  if (bad) return bad;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("contracts").insert(nullify({ ...data, vat_rate: data.vat_rate ?? 8 }))
    .select("id").single();
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  redirect(`/kinh-doanh/hop-dong/${row.id}`);
}

export async function updateContract(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = contractHeader.extend({ id: z.uuid() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const bad = validateContract(data);
  if (bad) return bad;
  const { id, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("contracts").update({ ...nullify(rest, contractHeader.shape), vat_rate: rest.vat_rate ?? 8 }).eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/hop-dong/${id}`);
  return { ok: true, message: "Đã lưu" };
}

const termSchema = z.object({
  contract_id: z.uuid(),
  name: req("Nhập tên đợt"),
  percent: optNumber,
  amount: money("Nhập số tiền"),
  due_date: optDate,
  condition_note: opt,
});

export async function addPaymentTerm(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(termSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: last } = await supabase.from("contract_payment_terms").select("seq").eq("contract_id", data.contract_id)
    .order("seq", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("contract_payment_terms").insert({ ...nullify(data), seq: (last?.seq ?? 0) + 1 });
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/hop-dong/${data.contract_id}`);
  return { ok: true };
}

export async function deletePaymentTerm(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), contract_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, contract_id } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("contract_payment_terms").delete().eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/hop-dong/${contract_id}`);
  return { ok: true };
}

const CONTRACT_TARGETS = ["draft", "pending_approval", "active", "completed", "cancelled"] as const;

export async function contractTransition(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), status: z.enum(CONTRACT_TARGETS), signed_date: optDate }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, status, signed_date } = parsed.data;
  if (status === "active" && !signed_date) return { error: "Nhập ngày ký hợp đồng", fieldErrors: { signed_date: "Bắt buộc" } };
  const supabase = await createClient();
  if (status === "pending_approval") {
    const [{ data: c }, { data: terms }] = await Promise.all([
      supabase.from("contracts").select("value").eq("id", id).single(),
      supabase.from("contract_payment_terms").select("amount").eq("contract_id", id),
    ]);
    const sum = (terms ?? []).reduce((s, t) => s + Number(t.amount), 0);
    if (!terms?.length) return { error: "Hợp đồng chưa có đợt thanh toán" };
    if (c && sum !== Number(c.value)) {
      return { error: `Tổng các đợt thanh toán (${sum.toLocaleString("vi-VN")} đ) chưa khớp giá trị hợp đồng (${Number(c.value).toLocaleString("vi-VN")} đ)` };
    }
  }
  const { data: row, error } = await supabase.from("contracts")
    .update(status === "active" ? { status, signed_date } : { status }).eq("id", id).select("opportunity_id").single();
  if (error) return dbError(error);
  if (status === "active" && row.opportunity_id) {
    await supabase.from("opportunities").update({ stage: "won", closed_at: new Date().toISOString() })
      .eq("id", row.opportunity_id).neq("stage", "handed_over");
  }
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/tong-quan");
  return { ok: true };
}

export async function approveContract(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), decision: z.enum(["approve", "reject"]), note: opt }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const d = parsed.data;
  if (d.decision === "reject" && !d.note) return { error: "Nhập lý do từ chối", fieldErrors: { note: "Bắt buộc khi từ chối" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_contract", { p_id: d.id, p_approve: d.decision === "approve", p_note: d.note });
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  return { ok: true, message: d.decision === "approve" ? "Đã duyệt hợp đồng" : "Đã từ chối hợp đồng" };
}

export async function handoverContract(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.uuid().safeParse(formData.get("id"));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const supabase = await createClient();
  const { data: projectId, error } = await supabase.rpc("handover_contract", { p_id: parsed.data });
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/cong-trinh");
  if (projectId) redirect(`/cong-trinh/${projectId}`);
  return { ok: true, message: "Đã chuyển bộ phận triển khai" };
}

export async function setSalesTarget(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ user_id: z.uuid({ error: "Chọn nhân viên" }), month: z.string().regex(/^\d{4}-\d{2}$/, "Chọn tháng"), target_amount: money() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("sales_targets").upsert({ user_id: data.user_id, month: `${data.month}-01`, target_amount: data.target_amount });
  if (error) return dbError(error);
  revalidatePath("/kinh-doanh", "layout");
  revalidatePath("/tong-quan");
  return { ok: true, message: "Đã lưu chỉ tiêu" };
}
