import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { FilterBar } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { options, PROJECT_STATUS } from "@/lib/labels";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatDate, vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Công trình" };

export default async function ProjectsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("projects");
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  let query = supabase
    .from("projects")
    .select("id, code, name, status, progress, elevator_count, expected_handover, handover_date, customer:customers(name), lead:profiles!projects_technical_lead_id_fkey(full_name)", { count: "exact" })
    .is("deleted_at", null);
  const q = searchTerm(sp.q);
  if (q) query = query.or(`code.ilike.%${q}%,name.ilike.%${q}%,address.ilike.%${q}%`);
  if (sp.status) query = query.eq("status", sp.status as "planning");
  const { data, count } = await query.order("created_at", { ascending: false }).range(from, to);
  const today = vnToday();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Công trình"
        description="Dự án lắp đặt từ khi chuyển triển khai đến khi bàn giao."
        actions={can(user.permissions, "projects", "CREATE") && (
          <Link href="/cong-trinh/moi" className={buttonClass("primary")}><Icon name="add" className="text-[18px]" />Tạo công trình</Link>
        )}
      />
      <Card>
        <FilterBar q={sp.q} placeholder="Tìm mã, tên, địa chỉ công trình…"
          filters={[{ name: "status", value: sp.status, all: "Mọi trạng thái", options: options(PROJECT_STATUS) }]} />
        <Table>
          <THead><Th>Công trình</Th><Th>Khách hàng</Th><Th>Kỹ thuật phụ trách</Th><Th>Trạng thái</Th><Th>Tiến độ</Th><Th>Dự kiến bàn giao</Th></THead>
          <tbody>
            {(data ?? []).map((r) => {
              const late = r.expected_handover && r.expected_handover < today && !["handed_over", "cancelled"].includes(r.status);
              return (
                <Tr key={r.id}>
                  <Td><CellLink href={`/cong-trinh/${r.id}`} sub={`${r.code} · ${r.elevator_count} thang`}>{r.name}</CellLink></Td>
                  <Td>{r.customer?.name}</Td>
                  <Td className="whitespace-nowrap">{r.lead?.full_name ?? <span className="text-muted">Chưa giao</span>}</Td>
                  <Td><Badge tone={PROJECT_STATUS[r.status].tone}>{PROJECT_STATUS[r.status].label}</Badge></Td>
                  <Td className="min-w-32">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-canvas rounded-sm overflow-hidden"><div className="h-full bg-gold" style={{ width: `${r.progress}%` }} /></div>
                      <span className="tnum text-[12px] w-9 text-right">{r.progress}%</span>
                    </div>
                  </Td>
                  <Td className={`tnum ${late ? "text-danger-ink font-semibold" : ""}`}>{formatDate(r.handover_date ?? r.expected_handover)}</Td>
                </Tr>
              );
            })}
            {!data?.length && <EmptyRow colSpan={6}>Chưa có công trình</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={count ?? 0} basePath="/cong-trinh" params={sp} />
      </Card>
    </div>
  );
}
