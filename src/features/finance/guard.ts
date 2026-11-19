import "server-only";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";

/** Trang tài chính nội bộ (phải trả, thu chi): chỉ người xem tài chính toàn công ty. */
export async function requireFinanceAll() {
  const user = await requirePermission("finance");
  if (user.permissions.finance?.VIEW !== "ALL") notFound();
  return user;
}
