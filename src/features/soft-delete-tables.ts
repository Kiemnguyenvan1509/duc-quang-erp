/** Các bảng hỗ trợ xóa mềm qua RPC soft_delete (khớp danh sách trong database). */
export const SOFT_DELETE_TABLES = [
  "customers", "opportunities", "quotations", "contracts", "projects", "elevators",
  "work_orders", "incidents", "receivables", "payables", "suppliers", "items", "stock_vouchers",
] as const;

export type SoftDeleteTable = (typeof SOFT_DELETE_TABLES)[number];
