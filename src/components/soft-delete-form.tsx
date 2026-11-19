import { ActionForm, ConfirmButton } from "@/components/ui/form";
import { softDeleteAction } from "@/features/common-actions";
import type { SoftDeleteTable } from "@/features/soft-delete-tables";

/** Nút xóa mềm (chỉ hiển thị khi người dùng có quyền DELETE). */
export function SoftDeleteForm({
  table,
  id,
  redirectTo,
  label = "Xóa",
}: {
  table: SoftDeleteTable;
  id: string;
  redirectTo: string;
  label?: string;
}) {
  return (
    <ActionForm action={softDeleteAction}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <ConfirmButton variant="ghost" icon="delete" confirm="Xóa bản ghi này? Dữ liệu được lưu vết và có thể khôi phục.">
        {label}
      </ConfirmButton>
    </ActionForm>
  );
}
