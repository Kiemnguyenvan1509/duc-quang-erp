import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, KpiCard } from "@/components/ui/card";
import { ActionForm, FormGrid, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { FilterBar, LinkTabs } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { CellLink, EmptyRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { ExportButtons } from "@/features/reports/export-buttons";
import { createItem } from "@/features/warehouse/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { formatQty } from "@/lib/labels";
import { fetchAll } from "@/lib/fetch-all";
import { pageRange, searchTerm, type SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { formatMoneyShort, formatVnd } from "@/lib/utils";

export const metadata: Metadata = { title: "Tồn kho" };

export default async function StockPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("warehouse");
  const p = user.permissions;
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();

  // Cảnh báo dưới định mức so sánh 2 cột → lấy đủ danh mục (theo trang 1000 dòng) rồi lọc / tính tổng
  const items = await fetchAll((a, b) => supabase.from("items").select("id, code, name, category, spec, unit, on_hand, min_stock, unit_cost, location")
    .is("deleted_at", null).order("name").order("id").range(a, b));
  const low = items.filter((i) => Number(i.min_stock) > 0 && Number(i.on_hand) < Number(i.min_stock));
  const out = items.filter((i) => Number(i.on_hand) <= 0);
  const value = items.reduce((s, i) => s + Number(i.on_hand) * Number(i.unit_cost), 0);
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))] as string[];

  const view = sp.view ?? "all";
  const q = searchTerm(sp.q)?.toLowerCase();
  let rows = view === "low" ? low : view === "out" ? out : items;
  if (q) rows = rows.filter((i) => [i.code, i.name, i.spec, i.category].some((x) => x?.toLowerCase().includes(q)));
  if (sp.category) rows = rows.filter((i) => i.category === sp.category);
  const total = rows.length;
  rows = rows.slice(from, to + 1);

  const tabs = [["all", "Tất cả", items.length], ["low", "Dưới định mức", low.length], ["out", "Hết hàng", out.length]].map(([k, label, count]) => ({
    key: String(k), href: `/kho?view=${k}`, label: String(label), count: Number(count),
  }));
  const canCreate = p.warehouse?.CREATE === "ALL";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Mã vật tư" value={items.length} icon="inventory_2" />
        <KpiCard label="Dưới định mức" value={low.length} icon="warning" tone={low.length ? "danger" : undefined} hint="Cần lập phiếu nhập bổ sung" />
        <KpiCard label="Hết hàng" value={out.length} icon="remove_shopping_cart" tone={out.length ? "danger" : undefined} />
        <KpiCard accent label="Giá trị tồn" value={formatMoneyShort(value)} icon="account_balance_wallet" hint="Theo đơn giá nhập gần nhất" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
          <h1 className="text-[20px] leading-7 font-semibold">Tồn kho vật tư</h1>
          {can(p, "warehouse", "EXPORT") && <ExportButtons report="stock" />}
        </div>
        <div className="px-4 pt-2"><LinkTabs tabs={tabs} active={tabs.find((t) => t.key === view)?.href ?? tabs[0].href} /></div>
        <FilterBar q={sp.q} placeholder="Tìm mã, tên, quy cách…" filters={categories.length ? [
          { name: "category", value: sp.category, all: "Mọi nhóm", options: categories.map((c) => ({ value: c, label: c })) },
        ] : []}>
          <input type="hidden" name="view" value={view} />
        </FilterBar>
        <Table>
          <THead><Th>Vật tư</Th><Th>Nhóm</Th><Th>Vị trí</Th><Th className="text-right">Tồn</Th><Th className="text-right">Định mức</Th><Th className="text-right">Đơn giá</Th><Th className="text-right">Giá trị</Th></THead>
          <tbody>
            {rows.map((i) => {
              const isLow = Number(i.min_stock) > 0 && Number(i.on_hand) < Number(i.min_stock);
              return (
                <Tr key={i.id}>
                  <Td className="max-w-sm"><CellLink href={`/kho/vat-tu/${i.id}`} sub={[i.code, i.spec].filter(Boolean).join(" · ")}>{i.name}</CellLink></Td>
                  <Td className="text-muted">{i.category ?? "—"}</Td>
                  <Td className="text-muted">{i.location ?? "—"}</Td>
                  <Td className={`text-right tnum font-semibold whitespace-nowrap ${isLow || Number(i.on_hand) <= 0 ? "text-danger-ink" : ""}`}>
                    {formatQty(i.on_hand)} <span className="font-normal text-muted">{i.unit}</span>
                    {isLow && <div><Badge tone="danger">Dưới định mức</Badge></div>}
                  </Td>
                  <Td className="text-right tnum text-muted">{Number(i.min_stock) > 0 ? formatQty(i.min_stock) : "—"}</Td>
                  <Td className="text-right tnum">{formatVnd(Number(i.unit_cost))}</Td>
                  <Td className="text-right tnum">{formatVnd(Number(i.on_hand) * Number(i.unit_cost))}</Td>
                </Tr>
              );
            })}
            {!rows.length && <EmptyRow colSpan={7}>{items.length ? "Không có vật tư phù hợp" : "Chưa có vật tư trong danh mục"}</EmptyRow>}
          </tbody>
        </Table>
        <Pagination page={page} total={total} basePath="/kho" params={sp} />
      </Card>

      {canCreate && (
        <Card>
          <CardHeader title="Thêm vật tư vào danh mục" description="Tồn đầu kỳ (nếu có) được ghi bằng một phiếu nhập để có thẻ kho." />
          <ActionForm action={createItem} className="p-5 space-y-4">
            <FormGrid className="md:grid-cols-4">
              <TextField name="name" label="Tên vật tư, linh kiện" required className="md:col-span-2" />
              <TextField name="category" label="Nhóm" placeholder="Cáp, bo mạch, dầu…" list="item-categories" />
              <TextField name="unit" label="Đơn vị tính" required defaultValue="cái" />
              <TextField name="spec" label="Quy cách / mã hãng" className="md:col-span-2" />
              <TextField name="location" label="Vị trí kệ" />
              <TextField name="unit_cost" label="Đơn giá nhập (đ)" inputMode="numeric" />
              <TextField name="min_stock" label="Định mức tối thiểu" inputMode="decimal" hint="Dưới mức này hệ thống cảnh báo" />
              <TextField name="opening_qty" label="Tồn đầu kỳ" inputMode="decimal" />
              <TextAreaField name="note" label="Ghi chú" rows={1} className="md:col-span-2" />
            </FormGrid>
            <datalist id="item-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            <SubmitButton icon="add">Thêm vật tư</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
