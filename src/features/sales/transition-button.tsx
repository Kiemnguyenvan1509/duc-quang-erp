import { ActionForm, ConfirmButton } from "@/components/ui/form";
import type { ButtonProps } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions";

/** Một nút đổi trạng thái chứng từ (gửi duyệt, gửi khách, hủy…). */
export function TransitionButton({
  action,
  id,
  status,
  label,
  confirm,
  variant = "secondary",
  icon,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  id: string;
  status: string;
  label: string;
  confirm?: string;
  variant?: ButtonProps["variant"];
  icon?: string;
}) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <ConfirmButton variant={variant} icon={icon} confirm={confirm}>{label}</ConfirmButton>
    </ActionForm>
  );
}
