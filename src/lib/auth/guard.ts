import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "./current-user";
import { can, type AppAction, type AppModule } from "./types";

/** Chặn trang khi không có quyền. Trả về 404 để không lộ sự tồn tại của trang. */
export async function requirePermission(module: AppModule, action: AppAction = "VIEW") {
  const user = await requireUser();
  if (!can(user.permissions, module, action)) notFound();
  return user;
}
