import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm, SubmitButton, TextAreaField } from "@/components/ui/form";
import type { ActionState } from "@/lib/actions";

/** Khung phê duyệt cho Giám đốc (duyệt / từ chối kèm ý kiến). */
export function ApprovalPanel({
  id,
  action,
  what,
}: {
  id: string;
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  what: string;
}) {
  return (
    <Card className="border-l-[3px] border-l-warning">
      <CardHeader title={`Phê duyệt ${what}`} description="Ý kiến được lưu cùng chứng từ. Từ chối bắt buộc nêu lý do." />
      <ActionForm action={action} className="p-5 space-y-3">
        <input type="hidden" name="id" value={id} />
        <TextAreaField name="note" label="Ý kiến phê duyệt" rows={2} />
        <div className="flex gap-2">
          <SubmitButton name="decision" value="approve" icon="check_circle">Duyệt</SubmitButton>
          <SubmitButton name="decision" value="reject" variant="danger" icon="cancel">Từ chối</SubmitButton>
        </div>
      </ActionForm>
    </Card>
  );
}
