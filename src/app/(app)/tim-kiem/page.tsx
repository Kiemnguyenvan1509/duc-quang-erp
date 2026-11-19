import type { Metadata } from "next";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/auth/types";
import { CONTRACT_STATUS, DEBT_STATUS, ELEVATOR_STATUS, QUOTATION_STATUS, WORK_ORDER_STATUS } from "@/lib/labels";
import { searchTerm, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tìm kiếm" };

type Hit = { href: string; title: string; sub?: string | null; badge?: { label: string; tone: BadgeTone } };
const LIMIT = 8;

/** Tìm kiếm toàn hệ thống. Mỗi người chỉ thấy kết quả trong phạm vi quyền của mình (RLS). */
export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const p = user.permissions;
  const sp = await searchParams;
  const q = searchTerm(sp.q);
  const supabase = await createClient();
  const like = `%${q}%`;
  const digits = (q ?? "").replace(/\D/g, "").replace(/^84/, "0");

  const groups: { key: string; title: string; icon: string; hits: Promise<Hit[]> }[] = [];
  if (q && q.length >= 2) {
    if (can(p, "customers")) groups.push({ key: "kh", title: "Khách hàng", icon: "groups", hits: (async () => {
      const or = [`name.ilike.${like}`, `code.ilike.${like}`, `contact_name.ilike.${like}`, ...(digits.length >= 4 ? [`phone_normalized.ilike.%${digits}%`] : [])].join(",");
      const { data } = await supabase.from("customers").select("id, code, name, phone, address").is("deleted_at", null).or(or).order("name").limit(LIMIT);
      return (data ?? []).map((c) => ({ href: `/khach-hang/${c.id}`, title: c.name, sub: [c.code, c.phone, c.address].filter(Boolean).join(" · ") }));
    })() });
    if (can(p, "elevators")) groups.push({ key: "tm", title: "Thang máy", icon: "elevator", hits: (async () => {
      const { data } = await supabase.from("elevators").select("id, code, location, serial_no, status, customer:customers(name)").is("deleted_at", null)
        .or(`code.ilike.${like},location.ilike.${like},serial_no.ilike.${like},brand.ilike.${like}`).order("code").limit(LIMIT);
      return (data ?? []).map((e) => ({ href: `/thang-may/${e.id}`, title: e.code, sub: [e.customer?.name, e.location, e.serial_no && `Seri ${e.serial_no}`].filter(Boolean).join(" · "), badge: ELEVATOR_STATUS[e.status] }));
    })() });
    if (can(p, "sales")) {
      groups.push({ key: "hd", title: "Hợp đồng", icon: "contract", hits: (async () => {
        const { data } = await supabase.from("contracts").select("id, code, title, status, customer:customers(name)").is("deleted_at", null)
          .or(`code.ilike.${like},title.ilike.${like}`).order("created_at", { ascending: false }).limit(LIMIT);
        return (data ?? []).map((c) => ({ href: `/kinh-doanh/hop-dong/${c.id}`, title: c.title, sub: `${c.code} · ${c.customer?.name ?? ""}`, badge: CONTRACT_STATUS[c.status] }));
      })() });
      groups.push({ key: "bg", title: "Báo giá", icon: "request_quote", hits: (async () => {
        const { data } = await supabase.from("quotations").select("id, code, title, status, customer:customers(name)").is("deleted_at", null)
          .or(`code.ilike.${like},title.ilike.${like}`).order("created_at", { ascending: false }).limit(LIMIT);
        return (data ?? []).map((x) => ({ href: `/kinh-doanh/bao-gia/${x.id}`, title: x.title, sub: `${x.code} · ${x.customer?.name ?? ""}`, badge: QUOTATION_STATUS[x.status] }));
      })() });
    }
    if (can(p, "maintenance")) groups.push({ key: "pv", title: "Phiếu công việc", icon: "build_circle", hits: (async () => {
      const { data } = await supabase.from("work_orders").select("id, code, title, status, elevator:elevators(code), customer:customers(name)").is("deleted_at", null)
        .or(`code.ilike.${like},title.ilike.${like}`).order("planned_date", { ascending: false }).limit(LIMIT);
      return (data ?? []).map((w) => ({ href: `/bao-tri/${w.id}`, title: w.title, sub: [w.code, w.elevator?.code, w.customer?.name].filter(Boolean).join(" · "), badge: WORK_ORDER_STATUS[w.status] }));
    })() });
    if (can(p, "finance")) groups.push({ key: "cn", title: "Khoản phải thu", icon: "payments", hits: (async () => {
      const { data } = await supabase.from("receivables").select("id, code, description, status, customer:customers(name)").is("deleted_at", null)
        .or(`code.ilike.${like},description.ilike.${like}`).order("created_at", { ascending: false }).limit(LIMIT);
      return (data ?? []).map((r) => ({ href: `/cong-no/phai-thu/${r.id}`, title: r.description, sub: `${r.code} · ${r.customer?.name ?? ""}`, badge: DEBT_STATUS[r.status] }));
    })() });
    if (can(p, "warehouse")) groups.push({ key: "vt", title: "Vật tư", icon: "inventory_2", hits: (async () => {
      const { data } = await supabase.from("items").select("id, code, name, spec, on_hand, unit").is("deleted_at", null)
        .or(`code.ilike.${like},name.ilike.${like},spec.ilike.${like}`).order("name").limit(LIMIT);
      return (data ?? []).map((i) => ({ href: `/kho/vat-tu/${i.id}`, title: i.name, sub: `${i.code} · tồn ${Number(i.on_hand).toLocaleString("vi-VN")} ${i.unit}` }));
    })() });
  }
  const results = await Promise.all(groups.map(async (g) => ({ ...g, list: await g.hits })));
  const total = results.reduce((s, g) => s + g.list.length, 0);

  return (
    <div className="space-y-4 max-w-4xl">
      <form className="relative">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input name="q" type="search" defaultValue={sp.q} autoFocus placeholder="Tên khách, số điện thoại, mã HĐ, mã thang, số seri, mã phiếu…"
          className="w-full h-12 pl-10 pr-4 bg-surface border border-line rounded-lg focus:outline-none focus:border-gold text-[15px]" />
      </form>
      {!q || q.length < 2 ? (
        <p className="text-muted">Nhập ít nhất 2 ký tự.</p>
      ) : !total ? (
        <p className="text-muted">Không tìm thấy kết quả cho “{q}” trong phạm vi dữ liệu bạn được xem.</p>
      ) : results.filter((g) => g.list.length).map((g) => (
        <Card key={g.key}>
          <CardHeader title={`${g.title} (${g.list.length}${g.list.length === LIMIT ? "+" : ""})`} />
          <ul className="divide-y divide-line">
            {g.list.map((h) => (
              <li key={h.href}>
                <Link href={h.href} className="flex items-center gap-3 px-5 py-2.5 hover:bg-canvas">
                  <Icon name={g.icon} className="text-[18px] text-gold-dark" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium truncate">{h.title}</span>
                    {h.sub && <span className="block text-[12px] text-muted truncate">{h.sub}</span>}
                  </span>
                  {h.badge && <Badge tone={h.badge.tone}>{h.badge.label}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
