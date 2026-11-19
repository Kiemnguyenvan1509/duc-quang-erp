import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton } from "@/components/ui/form";
import { RemoteSelect } from "@/components/ui/remote-select";
import { BackLink } from "@/components/ui/misc";
import { PageHeader } from "@/components/ui/page-header";
import { createContract } from "@/features/sales/actions";
import { ContractFields } from "@/features/sales/contract-fields";
import { requirePermission } from "@/lib/auth/guard";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tạo hợp đồng" };

export default async function NewContractPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("sales", "CREATE");
  const sp = await searchParams;
  const supabase = await createClient();

  // Lấy sẵn dữ liệu từ báo giá (nhập liệu một lần)
  const { data: quote } = sp.quotation
    ? await supabase.from("quotations").select("id, code, title, total, vat_rate, customer_id, opportunity_id, note").eq("id", sp.quotation).is("deleted_at", null).maybeSingle()
    : { data: null };

  const [{ data: quotes }, { data: opps }] = await Promise.all([
    supabase.from("quotations").select("id, code, title").is("deleted_at", null).in("status", ["approved", "sent", "accepted"]).order("created_at", { ascending: false }).limit(300),
    supabase.from("opportunities").select("id, code, title").is("deleted_at", null).not("stage", "in", "(handed_over,lost)").order("created_at", { ascending: false }).limit(300),
  ]);

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/kinh-doanh/hop-dong">Danh sách hợp đồng</BackLink>
      <PageHeader title="Tạo hợp đồng" description={quote ? `Lấy dữ liệu từ báo giá ${quote.code}.` : "Hợp đồng tạo ở trạng thái nháp, gửi Giám đốc duyệt trước khi ký."} />
      <Card className="p-6">
        <ActionForm action={createContract} className="space-y-6">
          <FormGrid>
            <RemoteSelect kind="customers" name="customer_id" label="Khách hàng" required placeholder="Gõ tên, mã hoặc số điện thoại…"
              defaultValue={quote?.customer_id ?? sp.customer} className="md:col-span-2" />
            <SelectField name="quotation_id" label="Theo báo giá" placeholder="— Không —" defaultValue={quote?.id}
              options={(quotes ?? []).map((x) => ({ value: x.id, label: `${x.code} · ${x.title}` }))} />
            <SelectField name="opportunity_id" label="Cơ hội kinh doanh" placeholder="— Không —" defaultValue={quote?.opportunity_id ?? sp.opportunity}
              options={(opps ?? []).map((x) => ({ value: x.id, label: `${x.code} · ${x.title}` }))} />
            <ContractFields d={quote ? { title: quote.title.replace(/^Báo giá:\s*/i, "Hợp đồng: "), value: quote.total, vat_rate: quote.vat_rate, note: quote.note } : undefined} />
          </FormGrid>
          <div className="flex gap-2">
            <SubmitButton icon="arrow_forward">Tiếp tục: đợt thanh toán</SubmitButton>
            <Link href="/kinh-doanh/hop-dong" className={buttonClass("secondary")}>Hủy</Link>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
