import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Nhịp "đang hoạt động" từ trình duyệt (components/layout/idle-logout.tsx).
 * Middleware đã cập nhật mốc hoạt động khi yêu cầu đi qua; ở đây chỉ báo phiên còn hiệu lực không
 * (401 = phiên đã bị hủy, vd đổi mật khẩu hoặc bị khóa trên thiết bị khác).
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return new NextResponse(null, { status: user ? 204 : 401, headers: { "Cache-Control": "no-store" } });
}
