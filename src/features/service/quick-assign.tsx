"use client";

import { useActionState } from "react";
import { assignWorkOrder } from "./actions";

/** Chọn kỹ thuật viên là giao việc ngay (bảng điều phối). */
export function QuickAssign({ id, technicians }: { id: string; technicians: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(assignWorkOrder, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <select
        name="technician_id"
        defaultValue=""
        disabled={pending}
        aria-label="Giao cho kỹ thuật viên"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-8 w-full px-2 text-[12px] bg-surface border border-line rounded focus:outline-none focus:border-gold"
      >
        <option value="">— Giao cho… —</option>
        {technicians.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      {state.error && <p className="text-[11px] text-danger-ink mt-1">{state.error}</p>}
    </form>
  );
}
