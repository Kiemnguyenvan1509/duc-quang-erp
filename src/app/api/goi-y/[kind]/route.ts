import { NextResponse, type NextRequest } from "next/server";
import { searchTerm } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

export type Suggestion = { value: string; label: string; sub?: string };
const LIMIT = 20;
const UUID = /^[0-9a-f-]{36}$/i;
const qty = (v: number | string) => Number(v).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/**
 * Gợi ý cho ô chọn có tìm kiếm: ?q=<từ khóa> hoặc ?id=<uuid> (lấy nhãn của giá trị đang chọn).
 * Chạy bằng phiên người dùng → RLS giới hạn đúng phạm vi dữ liệu.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const id = req.nextUrl.searchParams.get("id");
  const q = searchTerm(req.nextUrl.searchParams.get("q") ?? undefined);
  if (id && !UUID.test(id)) return NextResponse.json([]);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json([], { status: 401 });
  const like = `%${q ?? ""}%`;
  let out: Suggestion[] = [];

  if (kind === "customers") {
    let query = supabase.from("customers").select("id, code, name, phone, address").is("deleted_at", null);
    if (id) query = query.eq("id", id);
    else if (q) {
      const digits = q.replace(/\D/g, "").replace(/^84/, "0");
      query = query.or([`name.ilike.${like}`, `code.ilike.${like}`, ...(digits.length >= 4 ? [`phone_normalized.ilike.%${digits}%`] : [])].join(","));
    }
    const { data } = await query.order("name").limit(LIMIT);
    out = (data ?? []).map((c) => ({ value: c.id, label: `${c.name} (${c.code})`, sub: [c.phone, c.address].filter(Boolean).join(" · ") }));
  } else if (kind === "elevators") {
    let query = supabase.from("elevators").select("id, code, location, serial_no, customer:customers(name)").is("deleted_at", null);
    if (id) query = query.eq("id", id);
    else if (q) query = query.or(`code.ilike.${like},location.ilike.${like},serial_no.ilike.${like},brand.ilike.${like}`);
    const { data } = await query.order("code").limit(LIMIT);
    out = (data ?? []).map((e) => ({ value: e.id, label: `${e.code} · ${e.customer?.name ?? ""}`, sub: [e.location, e.serial_no && `Seri ${e.serial_no}`].filter(Boolean).join(" · ") }));
  } else if (kind === "items") {
    let query = supabase.from("items").select("id, code, name, spec, unit, on_hand").is("deleted_at", null);
    if (id) query = query.eq("id", id);
    else if (q) query = query.or(`name.ilike.${like},code.ilike.${like},spec.ilike.${like}`);
    const { data } = await query.order("name").limit(LIMIT);
    out = (data ?? []).map((i) => ({ value: i.id, label: `${i.name} (${i.code})`, sub: `Tồn ${qty(i.on_hand)} ${i.unit}${i.spec ? ` · ${i.spec}` : ""}` }));
  } else {
    return NextResponse.json([], { status: 404 });
  }
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
