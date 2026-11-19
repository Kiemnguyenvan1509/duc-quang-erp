import { ActionForm, ConfirmButton, SubmitButton } from "@/components/ui/form";
import { voucherAction } from "./actions";

/** Nút thao tác trên một phiếu thu/chi: xác nhận, đối soát, hủy (có lý do). */
export function VoucherRowActions({
  table, id, status, reconciled, canConfirm, canUpdate,
}: {
  table: "receipts" | "payments";
  id: string;
  status: "draft" | "confirmed" | "cancelled";
  reconciled: boolean;
  canConfirm: boolean;
  canUpdate: boolean;
}) {
  if (status === "cancelled") return null;
  const hidden = (op: string) => (
    <><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /></>
  );
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {status === "draft" && canConfirm && (
        <ActionForm action={voucherAction}>{hidden("confirm")}
          <ConfirmButton size="sm" icon="verified" confirm={table === "receipts" ? "Xác nhận đã nhận đủ số tiền này?" : "Xác nhận đã chi số tiền này?"}>Xác nhận</ConfirmButton>
        </ActionForm>
      )}
      {status === "confirmed" && canUpdate && (
        <ActionForm action={voucherAction}>{hidden(reconciled ? "unreconcile" : "reconcile")}
          <SubmitButton size="sm" variant={reconciled ? "ghost" : "secondary"} icon={reconciled ? "remove_done" : "fact_check"}>
            {reconciled ? "Bỏ đối soát" : "Đối soát"}
          </SubmitButton>
        </ActionForm>
      )}
      {(status === "draft" ? canUpdate : canConfirm) && (
        <details className="relative">
          <summary className="list-none cursor-pointer h-[30px] px-2 inline-flex items-center rounded text-[12px] text-muted hover:bg-canvas hover:text-danger-ink">Hủy…</summary>
          <ActionForm action={voucherAction} className="absolute right-0 z-10 mt-1 w-64 bg-surface border border-line rounded shadow-menu p-3 space-y-2">
            {hidden("cancel")}
            <input name="cancel_reason" required placeholder="Lý do hủy phiếu" className="w-full h-9 px-2 border border-line rounded text-[13px] focus:outline-none focus:border-gold" />
            <SubmitButton size="sm" variant="danger" className="w-full">Hủy phiếu</SubmitButton>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
