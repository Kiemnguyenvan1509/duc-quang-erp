"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, formObject, parseForm, type ActionState } from "@/lib/actions";
import { nonNegQty, nullify, opt, optDate, optMoney, optNonNegQty, optUuid, req } from "@/lib/schemas";
import { fetchAll } from "@/lib/fetch-all";
import { createClient } from "@/lib/supabase/server";

const refresh = () => {
  revalidatePath("/kho", "layout");
  revalidatePath("/tong-quan");
};

const itemSchema = z.object({
  name: req("Nhập tên vật tư"),
  category: opt,
  spec: opt,
  unit: req("Nhập đơn vị tính"),
  min_stock: optNonNegQty,
  unit_cost: optMoney,
  location: opt,
  note: opt,
});

export async function createItem(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(itemSchema.extend({ opening_qty: optNonNegQty }), formData);
  if (state) return state;
  const { opening_qty, ...item } = data;
  const supabase = await createClient();
  const { data: row, error } = await supabase.from("items")
    .insert({ ...nullify(item), min_stock: item.min_stock ?? 0, unit_cost: item.unit_cost ?? 0 }).select("id").single();
  if (error) return dbError(error);

  // Tồn đầu kỳ: ghi bằng phiếu nhập để có thẻ kho
  if (opening_qty && opening_qty > 0) {
    const { data: v, error: e1 } = await supabase.from("stock_vouchers").insert({ kind: "receipt", reason: "Tồn đầu kỳ" }).select("id").single();
    if (e1) return dbError(e1);
    const { error: e2 } = await supabase.from("stock_voucher_lines").insert({ voucher_id: v.id, item_id: row.id, quantity: opening_qty, unit_cost: item.unit_cost ?? null });
    if (e2) return dbError(e2);
    const { error: e3 } = await supabase.rpc("stock_voucher_action", { p_id: v.id, p_action: "post" });
    if (e3) return dbError(e3);
  }
  refresh();
  redirect(`/kho/vat-tu/${row.id}`);
}

export async function updateItem(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = itemSchema.extend({ id: z.uuid() });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const { id, ...rest } = data;
  const supabase = await createClient();
  const { error } = await supabase.from("items")
    .update({ ...nullify(rest, itemSchema.shape), min_stock: rest.min_stock ?? 0, unit_cost: rest.unit_cost ?? 0 }).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: "Đã lưu vật tư" };
}

export async function createStockVoucher(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    kind: z.enum(["receipt", "issue", "adjustment"]),
    voucher_date: optDate,
    supplier_id: optUuid,
    requested_by: optUuid,
    reason: opt,
    note: opt,
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  if (data.kind !== "receipt" && !data.reason) {
    return { error: "Nhập lý do", fieldErrors: { reason: data.kind === "issue" ? "Nhập lý do xuất / công trình sử dụng" : "Nhập lý do kiểm kê" } };
  }
  const supabase = await createClient();
  const { requested_by, voucher_date, ...rest } = data;
  const { data: row, error } = await supabase.from("stock_vouchers")
    .insert({ ...nullify(rest), ...(voucher_date ? { voucher_date } : {}), ...(requested_by ? { requested_by } : {}) })
    .select("id").single();
  if (error) return dbError(error);
  refresh();
  redirect(`/kho/phieu/${row.id}`);
}

export async function updateStockVoucher(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({ id: z.uuid(), voucher_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày"), supplier_id: optUuid, reason: opt, note: opt });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const { id, ...rest } = data;
  const supabase = await createClient();
  const { data: existing, error: e0 } = await supabase.from("stock_vouchers").select("kind").eq("id", id).is("deleted_at", null).maybeSingle();
  if (e0) return dbError(e0);
  if (!existing) return { error: "Không tìm thấy phiếu kho" };
  if (existing.kind !== "receipt" && !rest.reason) {
    return { error: "Nhập lý do", fieldErrors: { reason: existing.kind === "issue" ? "Nhập lý do xuất / công trình sử dụng" : "Nhập lý do kiểm kê" } };
  }
  const { error } = await supabase.from("stock_vouchers").update(nullify(rest, schema.omit({ id: true }).shape)).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: "Đã lưu phiếu" };
}

export async function addStockLine(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    voucher_id: z.uuid(),
    item_id: z.uuid({ error: "Chọn vật tư" }),
    quantity: nonNegQty("Nhập số lượng"),
    unit_cost: optMoney,
    note: opt,
  });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("stock_voucher_lines").insert(nullify(data));
  if (error) return dbError(error);
  revalidatePath(`/kho/phieu/${data.voucher_id}`);
  return { ok: true };
}

export async function deleteStockLine(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ id: z.uuid(), voucher_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, voucher_id } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("stock_voucher_lines").delete().eq("id", id);
  if (error) return dbError(error);
  revalidatePath(`/kho/phieu/${voucher_id}`);
  return { ok: true };
}

/** Kiểm kê: nạp toàn bộ vật tư với số đếm = tồn sổ sách, người kiểm sửa lại dòng lệch. */
export async function loadAllItemsForCount(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ voucher_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { voucher_id } = parsed.data;
  const supabase = await createClient();
  const [items, lines] = await Promise.all([
    fetchAll((a, b) => supabase.from("items").select("id, on_hand").is("deleted_at", null).order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("stock_voucher_lines").select("item_id").eq("voucher_id", voucher_id).order("id").range(a, b)),
  ]);
  const have = new Set(lines.map((l) => l.item_id));
  const rows = items.filter((i) => !have.has(i.id)).map((i) => ({ voucher_id, item_id: i.id, quantity: Number(i.on_hand) }));
  if (!rows.length) return { ok: true, message: "Phiếu đã có đủ vật tư" };
  const { error } = await supabase.from("stock_voucher_lines").insert(rows, { defaultToNull: false });
  if (error) return dbError(error);
  revalidatePath(`/kho/phieu/${voucher_id}`);
  return { ok: true, message: `Đã nạp ${rows.length} vật tư` };
}

export async function updateCountLine(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(z.object({ id: z.uuid(), voucher_id: z.uuid(), quantity: nonNegQty() }), formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("stock_voucher_lines").update({ quantity: data.quantity }).eq("id", data.id);
  if (error) return dbError(error);
  revalidatePath(`/kho/phieu/${data.voucher_id}`);
  return { ok: true };
}

export async function stockVoucherAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const p = z.object({
    id: z.uuid(),
    op: z.enum(["submit", "post", "approve", "reject", "cancel"]),
    note: opt,
  }).safeParse(formObject(formData));
  if (!p.success) return { error: "Yêu cầu không hợp lệ" };
  const { id, op, note } = p.data;
  if (op === "reject" && !note) return { error: "Nhập lý do từ chối", fieldErrors: { note: "Bắt buộc" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("stock_voucher_action", { p_id: id, p_action: op, p_note: note });
  if (error) return dbError(error);
  refresh();
  revalidatePath("/bao-tri", "layout");
  const msg = { submit: "Đã gửi Giám đốc duyệt", post: "Đã ghi sổ, tồn kho đã cập nhật", approve: "Đã duyệt, tồn kho đã cập nhật", reject: "Đã từ chối phiếu", cancel: "Đã hủy phiếu" }[op];
  return { ok: true, message: msg };
}

/** Từ phiếu công việc: đề nghị xuất kho các vật tư chọn từ danh mục. */
export async function requestIssueFromWorkOrder(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({ work_order_id: z.uuid() }).safeParse(formObject(formData));
  if (!parsed.success) return { error: "Yêu cầu không hợp lệ" };
  const { work_order_id } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_issue_from_work_order", { p_wo: work_order_id });
  if (error) return dbError(error);
  revalidatePath(`/bao-tri/${work_order_id}`);
  refresh();
  return { ok: true, message: "Đã gửi đề nghị xuất kho, chờ Giám đốc duyệt" };
}
