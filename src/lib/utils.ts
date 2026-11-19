import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const vnd = new Intl.NumberFormat("vi-VN");
export function formatVnd(value: number | null | undefined): string {
  return value == null ? "—" : `${vnd.format(value)} đ`;
}

const VN = "Asia/Ho_Chi_Minh";

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function vnToday(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: VN }).format(d);
}
export const vnDayStart = (date = vnToday()) => new Date(`${date}T00:00:00+07:00`);
export const vnDayEnd = (date = vnToday()) => new Date(`${date}T23:59:59.999+07:00`);
/** Đầu tháng hiện tại theo giờ Việt Nam (YYYY-MM-01). */
export const vnMonthStart = () => `${vnToday().slice(0, 7)}-01`;

/** ISO → giá trị cho ô datetime-local (giờ Việt Nam). */
export function toVnInput(value: string | null | undefined): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: VN, dateStyle: "short", timeStyle: "short" }).format(new Date(value));
  return parts.replace(" ", "T");
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+07:00`) : new Date(value);
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: VN }).format(d);
}

/** Số tiền rút gọn: 1,5 tỷ / 250 tr */
export function formatMoneyShort(value: number | null | undefined): string {
  if (value == null) return "—";
  if (Math.abs(value) >= 1e9) return `${(value / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  if (Math.abs(value) >= 1e6) return `${(value / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
  return vnd.format(value);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}
