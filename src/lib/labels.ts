import type { BadgeTone } from "@/components/ui/badge";
import type { Database } from "@/types/database";

type E = Database["public"]["Enums"];
type LabelMap<K extends string> = Record<K, { label: string; tone: BadgeTone }>;

export const CUSTOMER_SOURCE: LabelMap<E["customer_source"]> = {
  new: { label: "Khách mới", tone: "gold" },
  returning: { label: "Khách cũ", tone: "success" },
  referral: { label: "Khách giới thiệu", tone: "warning" },
  external: { label: "Khách ngoài", tone: "neutral" },
};

export const CUSTOMER_KIND: Record<E["customer_kind"], string> = {
  company: "Doanh nghiệp / Tổ chức",
  individual: "Cá nhân",
};

export const ACTIVITY_TYPE: Record<E["activity_type"], { label: string; icon: string }> = {
  call: { label: "Gọi điện", icon: "call" },
  meeting: { label: "Gặp mặt", icon: "groups" },
  survey: { label: "Khảo sát", icon: "straighten" },
  email: { label: "Email", icon: "mail" },
  message: { label: "Nhắn tin", icon: "chat" },
  note: { label: "Ghi chú", icon: "sticky_note_2" },
};

export const OPPORTUNITY_STAGES: { value: E["opportunity_stage"]; label: string; step?: number }[] = [
  { value: "received", label: "Nhận khách hàng", step: 1 },
  { value: "consulting", label: "Gọi điện tư vấn", step: 2 },
  { value: "need_recorded", label: "Ghi nhận nhu cầu", step: 3 },
  { value: "survey_scheduled", label: "Đặt lịch khảo sát", step: 4 },
  { value: "quoted", label: "Gửi báo giá", step: 5 },
  { value: "negotiating", label: "Theo dõi & đàm phán", step: 6 },
  { value: "won", label: "Ký hợp đồng", step: 7 },
  { value: "handed_over", label: "Chuyển triển khai", step: 8 },
  { value: "lost", label: "Thất bại" },
];
export const stageLabel = (s: E["opportunity_stage"]) => OPPORTUNITY_STAGES.find((x) => x.value === s)?.label ?? s;

export const QUOTATION_STATUS: LabelMap<E["quotation_status"]> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending_approval: { label: "Chờ duyệt", tone: "warning" },
  approved: { label: "Đã duyệt", tone: "success" },
  rejected: { label: "Bị từ chối", tone: "danger" },
  sent: { label: "Đã gửi khách", tone: "gold" },
  accepted: { label: "Khách đồng ý", tone: "success" },
  declined: { label: "Khách từ chối", tone: "danger" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const CONTRACT_STATUS: LabelMap<E["contract_status"]> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending_approval: { label: "Chờ duyệt", tone: "warning" },
  approved: { label: "Đã duyệt", tone: "gold" },
  rejected: { label: "Bị từ chối", tone: "danger" },
  active: { label: "Đang hiệu lực", tone: "success" },
  completed: { label: "Hoàn thành", tone: "neutral" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const CONTRACT_TYPE: Record<E["contract_type"], string> = {
  installation: "Lắp đặt",
  maintenance: "Bảo trì",
  repair: "Sửa chữa",
  parts: "Linh kiện",
};

export const PROJECT_STATUS: LabelMap<E["project_status"]> = {
  planning: { label: "Chuẩn bị", tone: "neutral" },
  installing: { label: "Đang lắp đặt", tone: "warning" },
  testing: { label: "Kiểm định", tone: "gold" },
  handed_over: { label: "Đã bàn giao", tone: "success" },
  on_hold: { label: "Tạm dừng", tone: "danger" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const ELEVATOR_ORIGIN: LabelMap<E["elevator_origin"]> = {
  ducquang: { label: "Đức Quang lắp đặt", tone: "gold" },
  takeover: { label: "Nhận bảo trì từ đơn vị khác", tone: "warning" },
  repair_only: { label: "Chỉ sửa chữa theo lần", tone: "neutral" },
};

export const ELEVATOR_STATUS: LabelMap<E["elevator_status"]> = {
  operating: { label: "Đang hoạt động", tone: "success" },
  faulty: { label: "Đang lỗi", tone: "danger" },
  stopped: { label: "Tạm dừng", tone: "warning" },
  decommissioned: { label: "Ngừng sử dụng", tone: "neutral" },
};

export const WORK_ORDER_TYPE: LabelMap<E["work_order_type"]> = {
  maintenance: { label: "Bảo trì định kỳ", tone: "neutral" },
  repair_in_contract: { label: "Sửa trong HĐ", tone: "gold" },
  repair_paid: { label: "Sửa tính phí", tone: "warning" },
  part_replacement: { label: "Thay linh kiện", tone: "warning" },
  emergency: { label: "Khẩn cấp", tone: "danger" },
};

export const WORK_ORDER_STATUS: LabelMap<E["work_order_status"]> = {
  new: { label: "Chưa giao", tone: "neutral" },
  assigned: { label: "Đã giao", tone: "gold" },
  in_progress: { label: "Đang thực hiện", tone: "warning" },
  completed: { label: "Chờ duyệt", tone: "warning" },
  approved: { label: "Đã nghiệm thu", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const PRIORITY: LabelMap<E["work_priority"]> = {
  low: { label: "Thấp", tone: "neutral" },
  normal: { label: "Bình thường", tone: "neutral" },
  high: { label: "Cao", tone: "warning" },
  urgent: { label: "Khẩn", tone: "danger" },
};

export const INCIDENT_SEVERITY: LabelMap<E["incident_severity"]> = {
  normal: { label: "Thông thường", tone: "neutral" },
  urgent: { label: "Khẩn", tone: "warning" },
  trapped: { label: "Kẹt người", tone: "danger" },
};

export const INCIDENT_STATUS: LabelMap<E["incident_status"]> = {
  open: { label: "Mới báo", tone: "danger" },
  in_progress: { label: "Đang xử lý", tone: "warning" },
  resolved: { label: "Đã xử lý", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const RECEIVABLE_SOURCE: Record<E["receivable_source"], string> = {
  installation_term: "Đợt thanh toán HĐ lắp đặt",
  maintenance_term: "Kỳ thanh toán bảo trì",
  repair_quotation: "Báo giá sửa chữa đã duyệt",
  parts_order: "Đơn hàng linh kiện",
  other: "Khác",
};

export const DEBT_STATUS: LabelMap<E["debt_status"]> = {
  unpaid: { label: "Chưa thanh toán", tone: "neutral" },
  partial: { label: "Thanh toán một phần", tone: "warning" },
  paid: { label: "Đã thanh toán", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const VOUCHER_STATUS: LabelMap<E["voucher_status"]> = {
  draft: { label: "Nháp", tone: "neutral" },
  confirmed: { label: "Đã xác nhận", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

export const PAYMENT_METHOD: Record<E["payment_method"], string> = {
  bank_transfer: "Chuyển khoản",
  cash: "Tiền mặt",
  other: "Khác",
};

export const EXPENSE_CATEGORY: Record<E["expense_category"], string> = {
  supplier: "Trả nhà cung cấp",
  materials: "Mua vật tư",
  salary: "Lương, thưởng",
  operating: "Chi phí vận hành",
  other: "Khác",
};

export const STOCK_VOUCHER_KIND: Record<E["stock_voucher_kind"], { label: string; short: string; icon: string }> = {
  receipt: { label: "Phiếu nhập kho", short: "Nhập", icon: "move_to_inbox" },
  issue: { label: "Phiếu xuất kho", short: "Xuất", icon: "outbox" },
  adjustment: { label: "Phiếu kiểm kê / điều chỉnh", short: "Kiểm kê", icon: "fact_check" },
};

export const STOCK_VOUCHER_STATUS: LabelMap<E["stock_voucher_status"]> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending_approval: { label: "Chờ Giám đốc duyệt", tone: "warning" },
  approved: { label: "Đã ghi sổ", tone: "success" },
  rejected: { label: "Bị từ chối", tone: "danger" },
  cancelled: { label: "Đã hủy", tone: "neutral" },
};

/** Số lượng kiểu Việt Nam (tối đa 2 chữ số thập phân). */
export const formatQty = (v: number | string | null | undefined) =>
  v == null ? "—" : Number(v).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** Khoản nợ quá hạn: còn nợ và đã qua ngày đến hạn. */
export function isOverdue(d: { status: string; due_date: string | null }, today: string) {
  return (d.status === "unpaid" || d.status === "partial") && !!d.due_date && d.due_date < today;
}

export function options<K extends string>(map: Record<K, string | { label: string }>) {
  return (Object.entries(map) as [K, string | { label: string }][]).map(([value, v]) => ({
    value,
    label: typeof v === "string" ? v : v.label,
  }));
}

export const AUDIT_TABLES: Record<string, string> = {
  customers: "Khách hàng", care_activities: "Chăm sóc KH", opportunities: "Cơ hội", quotations: "Báo giá", quotation_items: "Dòng báo giá",
  contracts: "Hợp đồng", contract_payment_terms: "Đợt thanh toán", projects: "Công trình", elevators: "Thang máy",
  work_orders: "Phiếu công việc", work_order_materials: "Vật tư phiếu việc", incidents: "Sự cố",
  receivables: "Phải thu", receipts: "Phiếu thu", suppliers: "Nhà cung cấp", payables: "Phải trả", payments: "Phiếu chi",
  items: "Vật tư kho", stock_vouchers: "Phiếu kho", stock_voucher_lines: "Dòng phiếu kho",
  profiles: "Hồ sơ nhân sự", user_roles: "Vai trò người dùng", role_permissions: "Phân quyền", app_settings: "Cấu hình", sales_targets: "Chỉ tiêu KPI",
};

export const AUDIT_OP = {
  INSERT: { label: "Tạo", tone: "success" },
  UPDATE: { label: "Sửa", tone: "gold" },
  DELETE: { label: "Xóa", tone: "danger" },
} as const;
