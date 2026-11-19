"use client";

import { useActionState } from "react";
import { moveStage } from "./actions";
import { OPPORTUNITY_STAGES } from "@/lib/labels";

/** Chuyển bước pipeline ngay trên thẻ kanban. */
export function StageSelect({ id, stage }: { id: string; stage: string }) {
  const [state, action, pending] = useActionState(moveStage, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <select
        key={stage}
        name="stage"
        defaultValue={stage}
        disabled={pending}
        aria-label="Chuyển bước"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full h-7 px-2 text-[12px] bg-canvas border border-line rounded focus:outline-none focus:border-gold"
      >
        {OPPORTUNITY_STAGES.filter((s) => s.value !== "handed_over" || stage === "handed_over").map((s) => (
          <option key={s.value} value={s.value}>{s.step ? `${s.step}. ` : ""}{s.label}</option>
        ))}
      </select>
      {state.error && <p className="text-[11px] text-danger-ink mt-1">{state.error}</p>}
    </form>
  );
}
