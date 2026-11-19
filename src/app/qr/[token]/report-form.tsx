"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { publicReportIncident } from "@/features/public/actions";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "trapped", label: "Có người bị kẹt trong thang", icon: "emergency", tone: "border-danger has-[:checked]:bg-danger/10" },
  { value: "urgent", label: "Thang dừng / hỏng / nguy hiểm", icon: "warning", tone: "border-warning has-[:checked]:bg-warning/10" },
  { value: "normal", label: "Bất thường nhẹ (tiếng kêu, đèn, nút bấm…)", icon: "info", tone: "border-line has-[:checked]:bg-gold/10" },
];

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="w-full h-12 rounded-lg bg-gold text-charcoal font-semibold text-[16px] disabled:opacity-60">
      {pending ? "Đang gửi…" : "Gửi báo sự cố"}
    </button>
  );
}

export function ReportForm({ token }: { token: string }) {
  const [state, action] = useActionState<ActionState, FormData>(publicReportIncident, {});
  if (state.ok) {
    return (
      <div role="status" className="rounded-lg border border-success/30 bg-success/8 text-success-ink p-4 flex gap-3">
        <Icon name="check_circle" className="text-[24px]" />
        <p>{state.message}</p>
      </div>
    );
  }
  const err = state.fieldErrors ?? {};
  const input = "w-full h-11 px-3 border border-line rounded-lg bg-white focus:outline-none focus:border-gold";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.error && <div role="alert" className="rounded-lg border border-danger/30 bg-danger/8 text-danger-ink px-3 py-2 text-[14px]">{state.error}</div>}
      <fieldset className="space-y-2">
        <legend className="font-semibold mb-2">Tình trạng thang</legend>
        {OPTIONS.map((o) => (
          <label key={o.value} className={cn("flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer", o.tone)}>
            <input type="radio" name="severity" value={o.value} required defaultChecked={o.value === "urgent"} className="size-5 accent-gold" />
            <Icon name={o.icon} />
            <span>{o.label}</span>
          </label>
        ))}
        {err.severity && <p className="text-[13px] text-danger-ink">{err.severity}</p>}
      </fieldset>
      <div>
        <label htmlFor="description" className="block font-semibold mb-2">Mô tả sự cố <span className="text-danger">*</span></label>
        <textarea id="description" name="description" required minLength={5} maxLength={1000} rows={3} className={cn(input, "h-auto py-2")}
          placeholder="Ví dụ: thang dừng giữa tầng 3 và 4, cửa không mở" />
        {err.description && <p className="text-[13px] text-danger-ink mt-1">{err.description}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="reporter_name" className="block text-[14px] font-medium mb-1">Tên người báo</label>
          <input id="reporter_name" name="reporter_name" maxLength={100} className={input} placeholder="Bảo vệ tòa A" />
        </div>
        <div>
          <label htmlFor="reporter_phone" className="block text-[14px] font-medium mb-1">Số điện thoại</label>
          <input id="reporter_phone" name="reporter_phone" type="tel" inputMode="tel" maxLength={20} className={input} placeholder="Để kỹ thuật gọi lại" />
        </div>
      </div>
      <Submit />
    </form>
  );
}
