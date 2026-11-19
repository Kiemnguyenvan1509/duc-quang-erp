"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, formObject, parseForm, type ActionState } from "@/lib/actions";
import { money, nullify, opt, optDate, optUuid, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const METHODS = ["bank_transfer", "cash", "other"] as const;
const done = (msg?: string): ActionState => {
  revalidatePath("/cong-no", "layout");
  revalidatePath("/tong-quan");
  return { ok: true, message: msg };
};

export async function createReceivable(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    customer_id: z.uuid({ error: "Chọn khách hàng" }),
    description: req("Nhập nội dung khoản thu"),
    amount: money("Nhập số tiền"),
    due_date: optDate,
    collector_id: optUuid,
    note: opt,
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("receivables").insert({ ...nullify(data), source: "other" }).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/cong-no", "layout");
  redirect(`/cong-no/phai-thu/${row.id}`);
}

export async function updateReceivable(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ id: z.uuid(), due_date: optDate, collector_id: optUuid, note: opt });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const { id, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("receivables").update(nullify(rest, schema.omit({ id: true }).shape)).eq("id", id);
  if (error) return dbError(error);
  return done("Đã cập nhật khoản phải thu");
}

export async function cancelDebt(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), table: z.enum(["receivables", "payables"]) }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, table } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from(table).update({ status: "cancelled" }).eq("id", id);
  if (error) return dbError(error);
  return done("Đã hủy khoản nợ");
}

export async function createReceivableFromTerm(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ term_id: z.uuid(), contract_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { term_id, contract_id } = parsed.data;
  const supabase = await createClient();
  const { data: n, error } = await supabase.rpc("create_receivable_from_term", { p_term: term_id });
  if (error) return dbError(error);
  revalidatePath(`/kinh-doanh/hop-dong/${contract_id}`);
  return done(n ? "Đã tạo khoản phải thu" : "Đợt này đã có khoản phải thu");
}

const receiptSchema = z.object({
  receivable_id: z.uuid(),
  amount: money("Nhập số tiền thu").refine((v) => v > 0, "Số tiền phải lớn hơn 0"),
  method: z.enum(METHODS),
  received_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày thu"),
  payer_name: opt,
  reference: opt,
  note: opt,
  confirm_now: opt,
});

export async function createReceipt(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(receiptSchema, formData);
  if (state) return state;
  const { confirm_now, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("receipts").insert({ ...nullify(rest), status: confirm_now ? "confirmed" : "draft" });
  if (error) return dbError(error);
  revalidatePath(`/cong-no/phai-thu/${data.receivable_id}`);
  return done(confirm_now ? "Đã lập và xác nhận phiếu thu" : "Đã lập phiếu thu nháp");
}

const paymentSchema = z.object({
  payable_id: optUuid,
  supplier_id: optUuid,
  payee_name: opt,
  category: z.enum(["supplier", "materials", "salary", "operating", "other"]),
  amount: money("Nhập số tiền chi").refine((v) => v > 0, "Số tiền phải lớn hơn 0"),
  method: z.enum(METHODS),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày chi"),
  reference: opt,
  note: opt,
  confirm_now: opt,
});

export async function createPayment(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(paymentSchema, formData);
  if (state) return state;
  if (!data.payable_id && !data.supplier_id && !data.payee_name) {
    return { error: "Nhập người nhận tiền", fieldErrors: { payee_name: "Bắt buộc khi không chọn nhà cung cấp" } };
  }
  const { confirm_now, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({ ...nullify(rest), status: confirm_now ? "confirmed" : "draft" });
  if (error) return dbError(error);
  if (data.payable_id) revalidatePath(`/cong-no/phai-tra/${data.payable_id}`);
  return done(confirm_now ? "Đã lập và xác nhận phiếu chi" : "Đã lập phiếu chi nháp");
}

export async function voucherAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const p = z.object({
    table: z.enum(["receipts", "payments"]),
    id: z.uuid(),
    op: z.enum(["confirm", "cancel", "reconcile", "unreconcile"]),
    cancel_reason: opt,
  }).safeParse(formObject(formData));
  if (!p.success) return { error: "Yêu cầu không hợp lệ" };
  const { table, id, op, cancel_reason } = p.data;
  if (op === "cancel" && !cancel_reason) return { error: "Nhập lý do hủy phiếu", fieldErrors: { cancel_reason: "Bắt buộc" } };
  const patch =
    op === "confirm" ? { status: "confirmed" as const }
    : op === "cancel" ? { status: "cancelled" as const, cancel_reason }
    : { reconciled_at: op === "reconcile" ? new Date().toISOString() : null };
  const supabase = await createClient();
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  if (error) return dbError(error);
  const msg = { confirm: "Đã xác nhận", cancel: "Đã hủy phiếu", reconcile: "Đã đối soát", unreconcile: "Đã bỏ đối soát" }[op];
  return done(msg);
}

export async function createSupplier(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ name: req("Nhập tên nhà cung cấp"), phone: opt, email: opt, tax_code: opt, address: opt, bank_info: opt, note: opt });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("suppliers").insert(nullify(data));
  if (error) return dbError(error);
  return done("Đã thêm nhà cung cấp");
}

export async function createPayable(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    supplier_id: z.uuid({ error: "Chọn nhà cung cấp" }),
    description: req("Nhập nội dung"),
    invoice_no: opt,
    amount: money("Nhập số tiền"),
    due_date: optDate,
    note: opt,
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("payables").insert(nullify(data)).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/cong-no", "layout");
  redirect(`/cong-no/phai-tra/${row.id}`);
}
