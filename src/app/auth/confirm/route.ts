import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isInternalPath } from "@/lib/query";
import { createClient } from "@/lib/supabase/server";

/**
 * Đích của liên kết trong email (đặt lại mật khẩu, mời tài khoản…).
 * Hỗ trợ cả 2 kiểu liên kết của Supabase:
 *  - ?code=…                       (mẫu email mặc định, PKCE — mở trên cùng trình duyệt đã yêu cầu)
 *  - ?token_hash=…&type=recovery   (mẫu email tùy chỉnh — mở trên thiết bị nào cũng được)
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const raw = url.searchParams.get("next");
  const next = isInternalPath(raw) ? raw : "/tong-quan";
  const supabase = await createClient();

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing") };

  return NextResponse.redirect(new URL(error ? "/login?error=link" : next, url.origin));
}
