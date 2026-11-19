import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createQuotation } from "@/features/sales/actions";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Tạo báo giá" };

export default async function NewQuotationPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("sales", "CREATE");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: opps }] = await Promise.all([
    supabase.from("opportunities").select("id, code, title, customer_id").is("deleted_at", null)
      .not("stage", "in", "(won,handed_over,lost)").order("created_at", { ascending: false }).limit(300),
  ]);
  const opp = opps?.find((o) => o.id === sp.opportunity);

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/kinh-doanh/bao-gia">Danh sách báo giá</BackLink>
      <PageHeader title="Tạo báo giá" description="Tạo phần đầu báo giá, sau đó thêm các hạng mục ở bước tiếp theo." />
      <Card className="p-6">
        <ActionForm action={createQuotation} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…"
              defaultValue={sp.customer ?? opp?.customer_id} className="md:col-span-2" />
            <SelectField name="opportunity_id" label="Cơ hội kinh doanh" placeholder="— Không gắn cơ hội —" defaultValue={sp.opportunity}
              options={(opps ?? []).map((o) => ({ value: o.id, label: `${o.code} · ${o.title}` }))} className="md:col-span-2" />
            <TextField name="title" label="Tiêu đề báo giá" required defaultValue={opp ? `Báo giá: ${opp.title}` : ""} className="md:col-span-2" />
            <TextField name="valid_until" label="Hiệu lực đến" type="date" defaultValue={vnToday(30)} />
            <TextField name="vat_rate" label="Thuế VAT (%)" type="number" step="0.01" defaultValue={8} />
            <TextField name="discount" label="Chiết khấu (đ)" inputMode="numeric" defaultValue="0" />
            <TextAreaField name="note" label="Ghi chú / điều kiện" rows={3} className="md:col-span-2"
              placeholder="Thời gian giao hàng, bảo hành, điều kiện thanh toán…" />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="arrow_forward">Tiếp tục: thêm hạng mục</SubmitButton>
            <Link href="/kinh-doanh/bao-gia" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
