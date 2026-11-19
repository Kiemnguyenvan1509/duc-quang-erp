"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, parseForm, type ActionState } from "@/lib/actions";
import { nullify, opt, optDateTime, optUuid, req } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

const customerSchema = z.object({
  name: req("Nhập tên khách hàng"),
  kind: z.enum(["company", "individual"]),
  source: z.enum(["new", "returning", "referral", "external"]),
  source_note: opt,
  phone: req("Nhập số điện thoại").regex(/^[+\d\s.\-()]{8,20}$/, "Số điện thoại không hợp lệ"),
  email: z.email("Email không hợp lệ").optional(),
  address: opt,
  tax_code: opt,
  contact_name: opt,
  contact_title: opt,
  need_note: opt,
  owner_id: optUuid,
});

export async function createCustomer(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(customerSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { owner_id, ...rest } = data;
  const { data: row, error } = await supabase
    .from("customers")
    .insert({ ...nullify(rest), ...(owner_id ? { owner_id } : {}) })
    .select("id")
    .single();
  if (error) return dbError(error);
  revalidatePath("/khach-hang");
  redirect(`/khach-hang/${row.id}`);
}

export async function updateCustomer(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsedId = z.uuid().safeParse(formData.get("id"));
  if (!parsedId.success) return { error: "Yêu cầu không hợp lệ" };
  const id = parsedId.data;
  const schema = customerSchema.omit({ owner_id: true });
  const { data, state } = parseForm(schema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("customers").update(nullify(data, schema.shape)).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/khach-hang");
  revalidatePath(`/khach-hang/${id}`);
  revalidatePath("/tong-quan");
  redirect(`/khach-hang/${id}`);
}

const activitySchema = z.object({
  customer_id: z.uuid(),
  opportunity_id: optUuid,
  type: z.enum(["call", "meeting", "survey", "email", "message", "note"]),
  content: req("Nhập nội dung chăm sóc"),
  next_follow_up_at: optDateTime,
});

export async function addActivity(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(activitySchema, formData);
  if (state) return state;
  const supabase = await createClient();
  const { error } = await supabase.from("care_activities").insert(nullify(data));
  if (error) return dbError(error);
  revalidatePath("/khach-hang");
  revalidatePath(`/khach-hang/${data.customer_id}`);
  revalidatePath("/tong-quan");
  return { ok: true, message: "Đã ghi nhận hoạt động chăm sóc" };
}

const assignSchema = z.object({
  customer_id: z.uuid(),
  to_user: optUuid,
  reason: opt,
  mode: z.enum(["manual", "auto"]),
});

export async function assignCustomer(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, state } = parseForm(assignSchema, formData);
  if (state) return state;
  const supabase = await createClient();
  if (data.mode === "auto") {
    const { error } = await supabase.rpc("auto_assign_customer", { p_customer: data.customer_id });
    if (error) return dbError(error);
  } else {
    if (!data.to_user) return { error: "Chọn nhân viên nhận khách", fieldErrors: { to_user: "Bắt buộc chọn" } };
    const { error } = await supabase.rpc("assign_customer", {
      p_customer: data.customer_id,
      p_to: data.to_user,
      p_reason: data.reason ?? undefined,
    });
    if (error) return dbError(error);
  }
  revalidatePath("/khach-hang");
  revalidatePath(`/khach-hang/${data.customer_id}`);
  revalidatePath("/tong-quan");
  return { ok: true, message: "Đã chuyển giao khách hàng" };
}
