import type { AppModule } from "@/lib/auth/types";

export interface NavItem {
  module: AppModule;
  label: string;
  href: string;
  icon: string; // Material Symbols
  description: string;
}

/** 10 nhóm menu theo đặc tả hệ thống. */
export const NAV_ITEMS: NavItem[] = [
  { module: "dashboard",   label: "Tổng quan",          href: "/tong-quan",  icon: "grid_view",    description: "Dashboard và cảnh báo" },
  { module: "customers",   label: "Khách hàng",         href: "/khach-hang", icon: "groups",       description: "CRM, Lead, lịch sử chăm sóc" },
  { module: "sales",       label: "Kinh doanh",         href: "/kinh-doanh", icon: "handshake",    description: "Sale, báo giá, hợp đồng" },
  { module: "projects",    label: "Công trình",         href: "/cong-trinh", icon: "apartment",    description: "Dự án lắp đặt và bàn giao" },
  { module: "elevators",   label: "Thang máy",          href: "/thang-may",  icon: "elevator",     description: "Hồ sơ và lịch sử thiết bị" },
  { module: "maintenance", label: "Bảo trì & Sửa chữa", href: "/bao-tri",    icon: "build_circle", description: "Lịch, phiếu việc, sự cố" },
  { module: "dispatch",    label: "Điều phối kỹ thuật", href: "/dieu-phoi",  icon: "engineering",  description: "Nhân viên, lịch làm việc" },
  { module: "finance",     label: "Công nợ & Thu chi",  href: "/cong-no",    icon: "payments",     description: "Phải thu, phải trả, thanh toán" },
  { module: "warehouse",   label: "Kho vật tư",         href: "/kho",        icon: "inventory_2",  description: "Nhập, xuất, tồn, linh kiện" },
  { module: "system",      label: "Báo cáo & Hệ thống", href: "/he-thong",   icon: "tune",         description: "KPI, phân quyền, cấu hình" },
];

export function navItemFor(module: AppModule): NavItem {
  return NAV_ITEMS.find((i) => i.module === module)!;
}
