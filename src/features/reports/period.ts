import { vnToday } from "@/lib/utils";

export const PERIODS = [
  { value: "day", label: "Hôm nay" },
  { value: "week", label: "Tuần này" },
  { value: "month", label: "Tháng này" },
  { value: "quarter", label: "Quý này" },
  { value: "year", label: "Năm nay" },
] as const;
export type Period = (typeof PERIODS)[number]["value"];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12

/** Khoảng ngày (giờ Việt Nam) của một kỳ chứa ngày `today`. */
export function periodRange(period: Period, today = vnToday()): { from: string; to: string } {
  const [y, m, d] = today.split("-").map(Number);
  switch (period) {
    case "day":
      return { from: today, to: today };
    case "week": {
      const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Thứ Hai = 0
      const start = new Date(Date.UTC(y, m - 1, d - dow));
      const end = new Date(Date.UTC(y, m - 1, d - dow + 6));
      return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
    }
    case "quarter": {
      const q0 = Math.floor((m - 1) / 3) * 3 + 1;
      return { from: `${y}-${pad(q0)}-01`, to: `${y}-${pad(q0 + 2)}-${pad(lastDay(y, q0 + 2))}` };
    }
    case "year":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    default:
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay(y, m))}` };
  }
}

/** Đọc kỳ báo cáo từ URL: ?period=… hoặc ?from=&to=. Mặc định tháng này. */
export function readRange(sp: Record<string, string | undefined>, fallback: Period = "month") {
  if (sp.from && sp.to && ISO.test(sp.from) && ISO.test(sp.to)) {
    return sp.from <= sp.to ? { from: sp.from, to: sp.to, period: undefined } : { from: sp.to, to: sp.from, period: undefined };
  }
  const period = (PERIODS.find((p) => p.value === sp.period)?.value ?? fallback) as Period;
  return { ...periodRange(period), period };
}
