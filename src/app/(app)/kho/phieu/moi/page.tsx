import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, FormGrid, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { BackLink } from "@/components/ui/misc";
import { getStaff, staffOptions } from "@/features/common";
import { createStockVoucher } from "@/features/warehouse/actions";
import { requirePermission } from "@/lib/auth/guard";
import { can } from "@/lib/auth/types";
import { STOCK_VOUCHER_KIND } from "@/lib/labels";
import type { SearchParams } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";
import { vnToday } from "@/lib/utils";

export const metadata: Metadata = { title: "Lập phiếu kho" };

const HINT = {
  receipt: "Quản lý kho ghi sổ trực tiếp, tồn kho tăng ngay sau khi ghi sổ.",
  issue: "Sau khi gửi, Giám đốc duyệt thì tồn kho mới giảm.",
  adjustment: "Nhập số đếm thực tế. Giám đốc duyệt thì tồn kho được điều chỉnh theo số đếm.",
};

export default async function NewVoucherPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("warehouse", "CREATE");
  const sp = await searchParams;
  const kind = (["receipt", "issue", "adjustment"] as const).find((k) => k === sp.kind) ?? "issue";
  const isKeeper = can(user.permissions, "warehouse", "UPDATE");
  if (kind !== "issue" && !isKeeper) notFound();

  const supabase = await createClient();
  const [{ data: suppliers }, staff] = await Promise.all([
    kind === "receipt" ? supabase.from("suppliers").select("id, name").is("deleted_at", null).order("name") : Promise.resolve({ data: [] }),
    kind === "issue" && isKeeper ? getStaff(["TECHNICIAN", "TECHNICAL_MANAGER", "WAREHOUSE_MANAGER"]) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-4 max-w-3xl">
      <BackLink href="/kho/phieu">Phiếu kho</BackLink>
      <Card>
        <CardHeader title={isKeeper || kind !== "issue" ? STOCK_VOUCHER_KIND[kind].label : "Đề nghị xuất kho"} description={HINT[kind]} />
        <ActionForm action={createStockVoucher} className="p-5 space-y-4">
          <input type="hidden" name="kind" value={kind} />
          <FormGrid>
            <TextField name="voucher_date" label="Ngày phiếu" type="date" defaultValue={vnToday()} required />
            {kind === "receipt" && (
              <SelectField name="supplier_id" label="Nhà cung cấp" placeholder="— Không chọn —" options={(suppliers ?? []).map((s) => ({ value: s.id, label: s.name }))} />
            )}
            {kind === "issue" && isKeeper && (
              <SelectField name="requested_by" label="Người nhận vật tư" placeholder="— Chính tôi —" options={staffOptions(staff)} />
            )}
            <TextField name="reason" label={kind === "receipt" ? "Diễn giải" : kind === "issue" ? "Lý do xuất / nơi sử dụng" : "Lý do kiểm kê"}
              required={kind !== "receipt"} className="md:col-span-2"
              placeholder={kind === "receipt" ? "Nhập hàng theo hóa đơn số…" : kind === "issue" ? "Thay cáp tải thang TM00012…" : "Kiểm kê định kỳ cuối tháng"} />
            <TextAreaField name="note" label="Ghi chú" rows={2} className="md:col-span-2" />
          </FormGrid>
          <SubmitButton icon="arrow_forward">Tạo phiếu và nhập vật tư</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
