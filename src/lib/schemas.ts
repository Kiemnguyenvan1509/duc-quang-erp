import { z } from "zod";

/** Các kiểu trường dùng chung cho form (giá trị đến từ FormData dạng chuỗi). */
export const req = (msg = "Bắt buộc nhập") => z.string({ error: msg }).min(1, msg);
export const opt = z.string().optional();
export const optUuid = z.uuid().optional();
function parseMoney(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const stripped = v.replace(/[.,\s]/g, "");
  return stripped === "" ? Number.NaN : Number(stripped);
}

function parseDecimal(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const normalized = v.trim().replace(",", ".");
  return normalized === "" ? Number.NaN : Number(normalized);
}

function parseDateTime(v: string) {
  return new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(v) ? v : `${v.slice(0, 16)}:00+07:00`);
}

export const money = (msg = "Số tiền không hợp lệ") =>
  z.preprocess(parseMoney, z.number({ error: msg }).int(msg).min(0, msg));

export const optMoney = z.preprocess(
  (v) => (v === undefined || v === "" ? undefined : parseMoney(v)),
  z.number({ error: "Số tiền không hợp lệ" }).int("Số tiền phải là số nguyên").min(0, "Số tiền không được âm").optional(),
);

export const posQty = (msg = "Số lượng không hợp lệ") =>
  z.preprocess(parseDecimal, z.number({ error: msg }).finite(msg).positive(msg));

export const nonNegQty = (msg = "Số lượng không hợp lệ") =>
  z.preprocess(parseDecimal, z.number({ error: msg }).finite(msg).min(0, msg));

export const optNonNegQty = z.preprocess(
  (v) => (v === undefined || v === "" ? undefined : parseDecimal(v)),
  z.number({ error: "Số lượng không hợp lệ" }).finite("Số lượng không hợp lệ").min(0, "Số lượng không được âm").optional(),
);

export const optInt = z.preprocess(
  (v) => (v === undefined || v === "" ? undefined : Number(v)),
  z.number({ error: "Phải là số" }).int("Phải là số nguyên").optional(),
);
export const optNumber = z.preprocess(
  (v) => (v === undefined || v === "" ? undefined : Number(String(v).replace(",", "."))),
  z.number({ error: "Phải là số" }).optional(),
);
export const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ").optional();
/** Ô datetime-local không có múi giờ → hiểu là giờ Việt Nam (UTC+7), bất kể server chạy ở đâu. */
export const optDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "Thời gian không hợp lệ")
  .refine((v) => !Number.isNaN(parseDateTime(v).getTime()), "Thời gian không hợp lệ")
  .optional()
  .transform((v) => (v ? parseDateTime(v).toISOString() : undefined));

/** Giá trị rỗng gửi lên DB là null (để xóa được trường đã nhập). */
type Nullified<T> = { [K in keyof T]-?: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K] };

/**
 * undefined → null. Truyền `shape` (schema.shape) khi CẬP NHẬT để các trường bị
 * xóa trắng (zod có thể bỏ hẳn key) cũng được ghi null.
 */
export function nullify<T extends Record<string, unknown>>(obj: T, shape?: Record<string, unknown>): Nullified<T> {
  const out = {} as Record<string, unknown>;
  for (const k of new Set([...Object.keys(shape ?? {}), ...Object.keys(obj)])) {
    const v = obj[k];
    out[k] = v === undefined ? null : v;
  }
  return out as Nullified<T>;
}
