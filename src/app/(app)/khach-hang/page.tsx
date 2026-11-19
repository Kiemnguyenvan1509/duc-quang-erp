import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar, LinkTabs } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CUSTOMER_SOURCE, options } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/features/settings";
import { formatDateTime, vnDayEnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Khách hàng" };

const VIEWS = [
  { key: "", label: "Tất cả" },
  { key: "uncontacted", label: "Chưa liên hệ" },
  { key: "followup", label: "Cần gọi lại hôm nay" },
  { key: "idle", label: "Lâu chưa chăm sóc" },
];

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("customers");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  const idleDays = sp.view === "idle" ? Number((await getSettings(["no_activity_days"])).no_activity_days || 14) : 14;

  let query = supabase
    .from("customers")
    .select("id, code, name, phone, source, contact_name, last_activity_at, next_follow_up_at, owner:profiles!customers_owner_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);

  const q = searchTerm(sp.q);
  if (q) {
    const digits = q.replace(/\D/g, "").replace(/^84/, "0");
    query = query.or(`name.ilike.%${q}%,code.ilike.%${q}%${digits.length >= 3 ? `,phone_normalized.ilike.%${digits}%` : ""}`);
  }
  if (sp.source) query = query.eq("source", sp.source as "new");
  if (sp.mine) query = query.eq("owner_id", user.id);

  const endOfToday = vnDayEnd();
  if (sp.view === "uncontacted") query = query.is("last_activity_at", null);
  if (sp.view === "followup") query = query.lte("next_follow_up_at", endOfToday.toISOString());
  if (sp.view === "idle") {
    query = query.lt("last_activity_at", new Date(Date.now() - idleDays * 86400000).toISOString());
  }

  const { data: rows, count } = await query
    .order(sp.view === "followup" ? "next_follow_up_at" : "created_at", { ascending: sp.view === "followup" })
    .range(from, to);

  const tabHref = (key: string) => {
    const p = new URLSearchParams();
    if (key) p.set("view", key);
    if (sp.mine) p.set("mine", "1");
    const s = p.toString();
    return s ? `/khach-hang?${s}` : "/khach-hang";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Khách hàng"
        description="Khách mới, khách cũ, khách giới thiệu và khách ngoài trên cùng một danh sách."
        actions={<>
          {can(user.permissions, "customers", "EXPORT") && <ExportButtons report="customers" />}
          {can(user.permissions, "customers", "CREATE") && (
            <Link href="/khach-hang/moi" className={buttonClass("primary")}>
              <Icon name="person_add" className="text-[18px]" /> Thêm khách hàng
            </Link>
          )}
        </>}
      />

      <Card>
        <div className="px-4 pt-2">
          <LinkTabs tabs={VIEWS.map((v) => ({ href: tabHref(v.key), label: v.label }))} active={tabHref(sp.view ?? "")} />
        </div>
        <FilterBar
          q={sp.q}
          placeholder="Tìm theo tên, mã KH, số điện thoại…"
          filters={[{ name: "source", value: sp.source, all: "Mọi nguồn khách", options: options(CUSTOMER_SOURCE) }]}
        >
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <label className="h-9 px-3 inline-flex items-center gap-2 border border-line rounded bg-surface cursor-pointer whitespace-nowrap">
            <input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} className="accent-gold" />
            Của tôi
          </label>
        </FilterBar>
        <Table>
          <THead>
            <Th>Khách hàng</Th>
            <Th>Điện thoại</Th>
            <Th>Nguồn</Th>
            <Th>Phụ trách</Th>
            <Th>Chăm sóc gần nhất</Th>
            <Th>Gọi lại</Th>
          </THead>
          <tbody>
            {(rows ?? []).map((c) => {
              const overdue = c.next_follow_up_at && new Date(c.next_follow_up_at) <= endOfToday;
              return (
                <Tr key={c.id}>
                  <Td><CellLink href={`/khach-hang/${c.id}`} sub={`${c.code}${c.contact_name ? ` · ${c.contact_name}` : ""}`}>{c.name}</CellLink></Td>
                  <Td className="tnum whitespace-nowrap">{c.phone}</Td>
                  <Td><Badge tone={CUSTOMER_SOURCE[c.source].tone}>{CUSTOMER_SOURCE[c.source].label}</Badge></Td>
                  <Td className="whitespace-nowrap">{c.owner?.full_name ?? <span className="text-muted">Chưa giao</span>}</Td>
                  <Td className="tnum whitespace-nowrap">
                    {c.last_activity_at ? formatDateTime(c.last_activity_at) : <Badge tone="danger">Chưa liên hệ</Badge>}
                  </Td>
                  <Td className={`tnum whitespace-nowrap ${overdue ? "text-danger-ink font-semibold" : ""}`}>
                    {formatDateTime(c.next_follow_up_at)}
                  </Td>
                </Tr>
              );
            })}
            {!rows?.length && <EmptyRow colSpan={6}>Không có khách hàng phù hợp</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={count ?? 0} basePath="/khach-hang" params={sp} />
      </Card>
    </div>
  );
}
