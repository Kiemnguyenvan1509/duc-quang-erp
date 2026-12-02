import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LAST_SEEN_COOKIE, SERVER_IDLE_MS } from "@/lib/auth/idle";

// /qr/<mã>: trang báo sự cố công khai khi quét tem QR trên thang
// /quen-mat-khau, /auth/confirm: quên mật khẩu qua email (chưa đăng nhập)
const PUBLIC_PATHS = ["/login", "/qr/", "/manifest.webmanifest", "/quen-mat-khau", "/auth/confirm"];

/** Làm mới phiên đăng nhập và chặn truy cập khi chưa đăng nhập. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));

  // Treo máy quá IDLE_MINUTES (tắt trình duyệt, máy ngủ…) → đăng xuất thiết bị này, về trang đăng nhập.
  // Trình duyệt đang mở tự đăng xuất trước (components/layout/idle-logout.tsx); đây là lớp chặn phía server.
  if (user) {
    const seen = Number(request.cookies.get(LAST_SEEN_COOKIE)?.value);
    if (seen && Date.now() - seen > SERVER_IDLE_MS) {
      await supabase.auth.signOut({ scope: "local" });
      const url = redirectUrl(request, "/login");
      url.searchParams.set("ly-do", "het-phien");
      const res = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => res.cookies.set(c)); // cookie phiên đã xóa
      res.cookies.delete(LAST_SEEN_COOKIE);
      return res;
    }
    // Ghi mốc hoạt động. Không tính các lần Next tự tải trước trang (prefetch) — đó không phải thao tác của người dùng.
    if (!request.headers.has("next-router-prefetch") && request.headers.get("purpose") !== "prefetch") {
      response.cookies.set(LAST_SEEN_COOKIE, String(Date.now()), {
        httpOnly: true, sameSite: "lax", path: "/", maxAge: 7 * 24 * 3600,
        secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
      });
    }
  } else if (request.cookies.has(LAST_SEEN_COOKIE)) {
    // Phiên đã hết: bỏ mốc cũ để lần đăng nhập sau không bị coi là treo máy.
    response.cookies.delete(LAST_SEEN_COOKIE);
  }

  if (!user && !isPublic) {
    const url = redirectUrl(request, "/login");
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (user && path === "/login") {
    return NextResponse.redirect(redirectUrl(request, "/tong-quan"));
  }
  return response;
}

/**
 * URL chuyển hướng tuyệt đối. Chạy sau reverse proxy (nginx), `request.nextUrl` mang host nội bộ
 * (vd localhost:3200) → dùng NEXT_PUBLIC_APP_URL (tên miền thật) khi có.
 */
function redirectUrl(request: NextRequest, pathname: string): URL {
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (base) return new URL(pathname, base);
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return url;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
