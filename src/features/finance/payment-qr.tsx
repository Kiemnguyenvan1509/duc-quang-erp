import "server-only";
import { QrCode } from "@/components/qr-code";
import { BANK_KEYS, bankReady, getSettings } from "@/features/settings";
import { transferNote, vietQrPayload } from "@/lib/vietqr";
import { formatVnd } from "@/lib/utils";

/** Nội dung chuyển khoản chuẩn cho một khoản thu: mã khoản thu viết liền (vd CN2600012). */
export const receivableNote = (code: string) => transferNote(`TT ${code}`);

/** Mã VietQR chuyển khoản đúng số tiền còn nợ + nội dung là mã khoản thu. */
export async function PaymentQr({ code, amount, compact }: { code: string; amount: number; compact?: boolean }) {
  const bank = await getSettings(BANK_KEYS);
  if (!bankReady(bank)) return null;
  const note = receivableNote(code);
  const payload = vietQrPayload({ bin: bank.bank_bin, account: bank.bank_account_no, amount, note });
  return (
    <div className={compact ? "flex gap-4 items-center" : "flex flex-col sm:flex-row gap-5 items-center"}>
      <QrCode value={payload} label={`Mã VietQR chuyển khoản ${formatVnd(amount)}`} className={compact ? "w-32 shrink-0" : "w-44 shrink-0 border border-line rounded p-1"} />
      <dl className="text-[13px] space-y-1.5 min-w-0">
        <div><dt className="inline text-muted">Ngân hàng: </dt><dd className="inline font-medium">{bank.bank_name || `BIN ${bank.bank_bin}`}</dd></div>
        <div><dt className="inline text-muted">Số tài khoản: </dt><dd className="inline font-semibold tnum">{bank.bank_account_no}</dd></div>
        {bank.bank_account_name && <div><dt className="inline text-muted">Chủ tài khoản: </dt><dd className="inline font-medium">{bank.bank_account_name}</dd></div>}
        <div><dt className="inline text-muted">Số tiền: </dt><dd className="inline font-semibold tnum">{formatVnd(amount)}</dd></div>
        <div><dt className="inline text-muted">Nội dung: </dt><dd className="inline font-semibold tnum">{note}</dd></div>
      </dl>
    </div>
  );
}
