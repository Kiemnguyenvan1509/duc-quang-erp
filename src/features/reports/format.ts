import { formatDate, formatDateTime } from "@/lib/utils";
import type { Column, Row } from "./definitions";

export const NUMERIC_TYPES = new Set(["money", "qty", "int", "percent"]);

/** Giá trị ô hiển thị trên bản in. */
export function displayCell(c: Column, v: Row[string]): string {
  if (v == null || v === "") return "";
  switch (c.type) {
    case "money":
    case "int": return Number(v).toLocaleString("vi-VN");
    case "qty": return Number(v).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
    case "percent": return `${(Number(v) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
    case "date": return formatDate(String(v));
    case "datetime": return formatDateTime(String(v));
    default: return String(v);
  }
}
