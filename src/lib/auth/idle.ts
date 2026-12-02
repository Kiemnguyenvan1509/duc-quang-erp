/**
 * Tự đăng xuất khi không thao tác. Dùng chung cho trình duyệt (components/layout/idle-logout.tsx)
 * và middleware (chặn phía server khi trình duyệt đã tắt / máy ngủ quá thời gian).
 */
export const IDLE_MINUTES = 10;
/** Hiện cảnh báo trước khi đăng xuất. */
export const IDLE_WARNING_SECONDS = 60;
/** Cookie httpOnly ghi mốc lần cuối người dùng gửi yêu cầu lên server (ms). */
export const LAST_SEEN_COOKIE = "dq_last_seen";
/** Server chờ thêm chút so với trình duyệt để trình duyệt luôn là bên đăng xuất trước (có cảnh báo). */
export const SERVER_IDLE_MS = (IDLE_MINUTES + 1) * 60_000;

/** Lý do quay về trang đăng nhập (tham số ?ly-do=). */
export const LOGIN_REASONS = {
  "het-phien": "Bạn đã không thao tác 10 phút nên hệ thống tự đăng xuất. Vui lòng đăng nhập lại.",
  "doi-mat-khau": "Đã đổi mật khẩu và đăng xuất khỏi mọi thiết bị. Đăng nhập lại bằng mật khẩu mới.",
} as const;
export type LoginReason = keyof typeof LOGIN_REASONS;
