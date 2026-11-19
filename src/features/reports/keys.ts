import type { AppModule, PermissionMap } from "@/lib/auth/types";

export interface ReportMeta {
  title: string;
  module: AppModule;
  description: string;
  /** Có lọc theo kỳ (từ ngày – đến ngày). */
  dated?: boolean;
  /** Chỉ người xem toàn công ty của phân hệ (vd. sổ thu chi, thẻ kho). */
  requireAll?: boolean;
}

/** Danh mục báo cáo (dùng chung client/server). */
export const REPORT_META = {
  customers: { title: "Danh sách khách hàng", module: "customers", description: "Khách hàng, nguồn, người phụ trách, lần chăm sóc gần nhất" },
  quotations: { title: "Báo giá", module: "sales", dated: true, description: "Báo giá lập trong kỳ và trạng thái duyệt" },
  contracts: { title: "Hợp đồng", module: "sales", dated: true, description: "Hợp đồng ký trong kỳ, giá trị, loại hợp đồng" },
  sales_by_staff: { title: "Doanh số theo nhân viên", module: "sales", dated: true, description: "Giá trị hợp đồng ký so với chỉ tiêu KPI" },
  elevators: { title: "Hồ sơ thang máy", module: "elevators", description: "Thang máy, khách hàng, hợp đồng bảo trì, KTV phụ trách" },
  work_orders: { title: "Phiếu bảo trì & sửa chữa", module: "maintenance", dated: true, description: "Phiếu công việc theo ngày thực hiện" },
  technician_performance: { title: "Năng suất kỹ thuật viên", module: "maintenance", dated: true, description: "Số phiếu hoàn thành, đang làm, quá hạn theo KTV" },
  incidents: { title: "Sự cố", module: "maintenance", dated: true, description: "Sự cố báo trong kỳ, mức độ, thời gian xử lý" },
  receivables: { title: "Công nợ phải thu", module: "finance", description: "Khoản phải thu còn nợ, đến hạn, quá hạn" },
  cashbook: { title: "Sổ thu chi", module: "finance", dated: true, requireAll: true, description: "Phiếu thu, phiếu chi trong kỳ" },
  stock: { title: "Tồn kho", module: "warehouse", description: "Tồn hiện tại, định mức, giá trị tồn" },
  stock_movements: { title: "Nhập – xuất kho", module: "warehouse", dated: true, requireAll: true, description: "Phát sinh nhập, xuất, điều chỉnh trong kỳ" },
} satisfies Record<string, ReportMeta>;

export type ReportKey = keyof typeof REPORT_META;

export function isReportKey(k: string): k is ReportKey {
  return k in REPORT_META;
}

export const reportMeta = (key: ReportKey): ReportMeta => REPORT_META[key];
export const REPORT_KEYS = Object.keys(REPORT_META) as ReportKey[];

export function canExport(perms: PermissionMap, key: ReportKey): boolean {
  const m = reportMeta(key);
  if (!perms[m.module]?.EXPORT) return false;
  return !m.requireAll || perms[m.module]?.VIEW === "ALL";
}
