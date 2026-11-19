// Hàm dùng chung cho các script kiểm thử / dữ liệu mẫu (chạy với node --env-file=.env.local).
import { createClient } from "@supabase/supabase-js";

export const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const APP = process.env.APP_URL ?? "http://localhost:3000";
export const PASSWORD = process.env.DEMO_PASSWORD ?? "Demo@123456";
const REF = new globalThis.URL(URL).hostname.split(".")[0];

export const anonClient = () => createClient(URL, KEY, { auth: { persistSession: false } });

/** Đăng nhập bằng email/mật khẩu; trả về client kèm uid, session (không ném lỗi). */
export async function signIn(email, password = PASSWORD) {
  const sb = anonClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  sb.uid = data?.user?.id;
  sb.session = data?.session;
  return { sb, error };
}

/** Đăng nhập tài khoản demo <user>@ducquang.local. */
export async function as(user) {
  const { sb, error } = await signIn(`${user}@ducquang.local`);
  if (error) throw new Error(`Đăng nhập ${user} lỗi: ${error.message}`);
  return sb;
}

export const must = ({ data, error }, label) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};

/** Ngày theo giờ Việt Nam, lệch n ngày (YYYY-MM-DD). */
export const vnDate = (n = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() + n * 86400000));

let pass = 0, fail = 0;
export const check = (ok, label, extra = "") => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "  ✔" : "  ✘"} ${label}${!ok && extra ? `  →  ${extra}` : ""}`);
};
/** In tổng kết và thoát (mã 1 nếu có lỗi). */
export function finish() {
  console.log(`\n${pass} đạt, ${fail} lỗi\n`);
  process.exit(fail ? 1 : 0);
}

/** Cookie phiên theo định dạng @supabase/ssr (base64, chia khúc 3180 ký tự). */
export function cookieOf(session) {
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const name = `sb-${REF}-auth-token`;
  if (value.length <= 3180) return `${name}=${value}`;
  const parts = [];
  for (let i = 0; i * 3180 < value.length; i++) parts.push(`${name}.${i}=${value.slice(i * 3180, (i + 1) * 3180)}`);
  return parts.join("; ");
}

/** Mở một trang của app (đăng nhập bằng session nếu có). Thử lại khi mạng chập chờn; null nếu dev server không chạy. */
export async function page(path, sb) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(APP + path, { headers: sb?.session ? { cookie: cookieOf(sb.session) } : {}, redirect: "manual" });
      const binary = !/text|json/.test(res.headers.get("content-type") ?? "");
      return { status: res.status, headers: res.headers, text: res.status === 200 && !binary ? await res.text() : "", buf: binary ? Buffer.from(await res.arrayBuffer()) : null };
    } catch {
      if (i >= 2) return null;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}
