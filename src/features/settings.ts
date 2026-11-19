import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const BANK_KEYS = ["bank_bin", "bank_name", "bank_account_no", "bank_account_name"] as const;

/** Đọc cấu hình dạng chuỗi từ app_settings. */
export async function getSettings<K extends string>(keys: readonly K[]): Promise<Record<K, string>> {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value").in("key", [...keys]);
  const out = Object.fromEntries(keys.map((k) => [k, ""])) as Record<K, string>;
  for (const r of data ?? []) out[r.key as K] = r.value == null ? "" : typeof r.value === "string" ? r.value : String(r.value);
  return out;
}

/** Tài khoản nhận tiền đã cấu hình đủ để tạo VietQR chưa. */
export function bankReady(s: Record<(typeof BANK_KEYS)[number], string>) {
  return /^\d{6}$/.test(s.bank_bin) && !!s.bank_account_no;
}

/** Địa chỉ gốc của ứng dụng (dùng cho link trong mã QR in trên tem). */
export async function appOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
