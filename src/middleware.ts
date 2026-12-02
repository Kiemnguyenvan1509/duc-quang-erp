import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
