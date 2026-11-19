import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { CONTRACT_STATUS, CONTRACT_TYPE, options } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatVnd, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Hợp đồng" };

export default async function ContractsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("sales");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  const { data: settings } = await supabase.from("app_settings").select("value").eq("key", "contract_expiring_days").maybeSingle();
  const expiringDays = Number(settings?.value ?? 30);

  let query = supabase
    .from("contracts")
    .select("id, code, title, contract_type, status, value, signed_date, end_date, customer:customers(name), owner:profiles!contracts_owner_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,title.ilike.%${q}%`);
  if (sp.status) query = query.eq("status", sp.status as "draft");
  if (sp.type) query = query.eq("contract_type", sp.type as "installation");
  if (sp.expiring) query = query.eq("status", "active").gte("end_date", vnToday()).lte("end_date", vnToday(expiringDays));
  const { data, count } = await query.order("created_at", { ascending: false }).range(from, to);
  const soon = vnToday(expiringDays);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <h1 className="text-[20px] leading-7 font-semibold">Hợp đồng</h1>
        <div className="flex gap-2">
          <Link href={sp.expiring ? "/kinh-doanh/hop-dong" : "/kinh-doanh/hop-dong?expiring=1"} className={buttonClass(sp.expiring ? "primary" : "secondary")}>
            <Icon name="event_busy" className="text-[18px]" />Sắp hết hạn ({expiringDays} ngày)
          </Link>
          {can(user.permissions, "sales", "EXPORT") && <ExportButtons report="contracts" params={{ period: "year" }} />}
          {can(user.permissions, "sales", "CREATE") && (
            <Link href="/kinh-doanh/hop-dong/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Tạo hợp đồng</Link>
          )}
        </div>
      </div>
      <FilterBar q={sp.q} placeholder="Tìm mã, tên hợp đồng…" filters={[
        { name: "type", value: sp.type, all: "Mọi loại hợp đồng", options: options(CONTRACT_TYPE) },
        { name: "status", value: sp.status, all: "Mọi trạng thái", options: options(CONTRACT_STATUS) },
      ]}>
        {sp.expiring && <input type="hidden" name="expiring" value="1" />}
      </FilterBar>
      <Table>
        <THead><Th>Hợp đồng</Th><Th>Loại</Th><Th>Khách hàng</Th><Th>Trạng thái</Th><Th>Ngày ký</Th><Th>Hết hạn</Th><Th className="text-right">Giá trị</Th></THead>
        <tbody>
          {(data ?? []).map((r) => (
            <Tr key={r.id}>
              <Td><CellLink href={`/kinh-doanh/hop-dong/${r.id}`} sub={`${r.code} · ${r.owner?.full_name ?? ""}`}>{r.title}</CellLink></Td>
              <Td className="whitespace-nowrap">{CONTRACT_TYPE[r.contract_type]}</Td>
              <Td>{r.customer?.name}</Td>
              <Td><Badge tone={CONTRACT_STATUS[r.status].tone}>{CONTRACT_STATUS[r.status].label}</Badge></Td>
              <Td className="tnum">{formatDate(r.signed_date)}</Td>
              <Td className={`tnum ${r.status === "active" && r.end_date && r.end_date <= soon ? "text-danger-ink font-semibold" : ""}`}>{formatDate(r.end_date)}</Td>
              <Td className="text-right tnum font-medium">{formatVnd(r.value)}</Td>
            </Tr>
          ))}
          {!data?.length && <EmptyRow colSpan={7}>Chưa có hợp đồng</EmptyRow>}
        </tbody>
      </Table>
      <Pagination page={page} total={count ?? 0} basePath="/kinh-doanh/hop-dong" params={sp} />
    </Card>
  );
}
