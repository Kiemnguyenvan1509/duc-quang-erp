import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { saveSettings } from "@/features/admin/settings-actions";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { vietQrPayload } from "@/lib/vietqr";

export const metadata: Metadata = { title: "Cấu hình" };

const LABELS: Record<string, string> = {
  company_hotline: "Hotline kỹ thuật", bank_bin: "Mã BIN ngân hàng", bank_name: "Tên ngân hàng",
  bank_account_no: "Số tài khoản", bank_account_name: "Chủ tài khoản",
};
const BANKS = [["970436", "Vietcombank"], ["970418", "BIDV"], ["970415", "VietinBank"], ["970405", "Agribank"], ["970407", "Techcombank"], ["970422", "MB Bank"], ["970416", "ACB"], ["970432", "VPBank"], ["970403", "Sacombank"], ["970423", "TPBank"]];

export default async function SettingsPage() {
  await requirePermission("system", "MANAGE");
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value, note").order("key");
  const rows = (data ?? []).map((r) => ({ ...r, text: typeof r.value === "string" ? r.value : String(r.value) }));
  const bank = rows.filter((r) => r.key.startsWith("bank_"));
  const val = (k: string) => rows.find((r) => r.key === k)?.text ?? "";
  const other = rows.filter((r) => !r.key.startsWith("bank_"));
  let preview: string | null = null;
  try { if (/^\d{6}$/.test(val("bank_bin")) && val("bank_account_no")) preview = vietQrPayload({ bin: val("bank_bin"), account: val("bank_account_no"), amount: 10000, note: "TT KIEM TRA" }); } catch { preview = null; }

  return (
    <div className="space-y-4 max-w-5xl">
      <Card>
        <CardHeader title="Tài khoản nhận tiền (VietQR)" description="Dùng để in mã QR chuyển khoản trên khoản phải thu và giấy báo thanh toán. Chỉ Giám đốc và Quản trị sửa được." />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
          <ActionForm action={saveSettings} className="md:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bank.map((r) => (
                <TextField key={r.key} name={`s.${r.key}`} label={LABELS[r.key] ?? r.key} defaultValue={r.text} hint={r.note ?? undefined}
                  list={r.key === "bank_bin" ? "bank-bins" : undefined} inputMode={r.key === "bank_bin" || r.key === "bank_account_no" ? "numeric" : undefined} />
              ))}
            </div>
            <datalist id="bank-bins">{BANKS.map(([b, n]) => <option key={b} value={b}>{n}</option>)}</datalist>
            <SubmitButton icon="save">Lưu tài khoản</SubmitButton>
          </ActionForm>
          <div className="text-center">
            {preview ? (
              <>
                <QrCode value={preview} label="Mã QR thử 10.000 đ" className="w-44 mx-auto border border-line rounded p-1" />
                <p className="text-[12px] text-muted mt-2">Quét thử bằng app ngân hàng: phải hiện đúng tên chủ tài khoản, số tiền 10.000 đ. Không cần chuyển.</p>
              </>
            ) : <p className="text-[13px] text-muted pt-6">Nhập mã BIN và số tài khoản để xem mã QR thử.</p>}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Thông số hệ thống" description="Mốc nhắc việc, cảnh báo, hotline. Thay đổi áp dụng ngay cho các tác vụ tự động." />
        <ActionForm action={saveSettings} className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {other.map((r) => (
              <TextField key={r.key} name={`s.${r.key}`} label={LABELS[r.key] ?? r.note ?? r.key} defaultValue={r.text}
                hint={LABELS[r.key] ? r.note ?? undefined : r.key} inputMode={typeof r.value === "number" ? "numeric" : undefined} />
            ))}
          </div>
          <SubmitButton icon="save">Lưu thông số</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
