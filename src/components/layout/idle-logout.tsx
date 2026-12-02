"use client";

/**
 * Tự đăng xuất khi không thao tác IDLE_MINUTES phút.
 * - Thao tác = di chuột, bấm, gõ phím, cuộn, chạm màn hình.
 * - Nhiều tab dùng chung mốc "thao tác cuối" (localStorage) → làm việc ở tab này không làm tab kia bị đăng xuất.
 * - Trước khi đăng xuất IDLE_WARNING_SECONDS giây hiện cảnh báo + nút "Tôi vẫn đang làm việc".
 * - Có thao tác thì ~1 phút gọi /api/hoat-dong một lần: làm mới mốc phía server (middleware) để người đang gõ
 *   một form dài không bị server coi là treo máy.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { idleLogout } from "@/app/(auth)/actions";
import { Icon } from "@/components/ui/icon";
import { IDLE_MINUTES, IDLE_WARNING_SECONDS } from "@/lib/auth/idle";

const KEY = "dq_last_activity";
const IDLE_MS = IDLE_MINUTES * 60_000;
const HEARTBEAT_MS = 60_000;

const readShared = () => {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
};
const writeShared = (t: number) => {
  try {
    localStorage.setItem(KEY, String(t));
  } catch {}
};

export function IdleLogout() {
  // Mốc thời gian gán trong useEffect (không gọi Date.now() lúc render).
  const lastActivity = useRef(0);
  const lastHeartbeat = useRef(0);
  const loggingOut = useRef(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const markActive = useCallback(() => {
    const now = Date.now();
    if (now - lastActivity.current < 1000) return; // gộp các sự kiện liên tục (di chuột)
    lastActivity.current = now;
    writeShared(now);
  }, []);

  const logout = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      await idleLogout(); // tự chuyển về trang đăng nhập (redirect)
    } catch {}
    window.location.assign("/login?ly-do=het-phien"); // phòng khi mất mạng
  }, []);

  useEffect(() => {
    lastActivity.current = lastHeartbeat.current = Date.now();
    writeShared(lastActivity.current);
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true, capture: true }));

    const tick = window.setInterval(() => {
      const last = Math.max(lastActivity.current, readShared());
      const left = Math.ceil((IDLE_MS - (Date.now() - last)) / 1000);
      if (left <= 0) return void logout();
      setSecondsLeft(left <= IDLE_WARNING_SECONDS ? left : null);

      // Có thao tác kể từ nhịp trước → báo server (middleware cập nhật mốc hoạt động).
      if (last > lastHeartbeat.current && Date.now() - lastHeartbeat.current >= HEARTBEAT_MS) {
        lastHeartbeat.current = Date.now();
        fetch("/api/hoat-dong", { cache: "no-store" })
          .then((r) => {
            // Phiên đã bị hủy (đổi mật khẩu / bị khóa ở nơi khác) → về trang đăng nhập.
            // (middleware chuyển yêu cầu chưa đăng nhập sang /login → fetch thấy redirected)
            if ((r.status === 401 || r.redirected) && !loggingOut.current) {
              loggingOut.current = true;
              window.location.assign("/login?ly-do=het-phien");
            }
          })
          .catch(() => {}); // mất mạng tạm thời — thử lại ở nhịp sau
      }
    }, 1000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive, { capture: true }));
      window.clearInterval(tick);
    };
  }, [markActive, logout]);

  if (secondsLeft === null) return null;
  return (
    <div role="alertdialog" aria-live="assertive" aria-labelledby="idle-title"
      className="fixed inset-x-3 bottom-3 z-[150] mx-auto max-w-md rounded-lg bg-charcoal p-4 text-white shadow-card sm:bottom-6">
      <div className="flex items-start gap-3">
        <Icon name="schedule" className="mt-0.5 text-gold" />
        <div className="flex flex-1 flex-col gap-3">
          <p id="idle-title" className="text-[14px]">
            Bạn không thao tác một lúc rồi. Tự đăng xuất sau <b className="tabular-nums">{secondsLeft}</b> giây để bảo vệ tài khoản.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" autoFocus
              onClick={() => {
                lastActivity.current = Date.now();
                writeShared(lastActivity.current);
                setSecondsLeft(null);
              }}
              className="h-9 px-4 rounded bg-gold text-charcoal text-[13px] font-semibold hover:brightness-95">
              Tôi vẫn đang làm việc
            </button>
            <button type="button" onClick={logout}
              className="h-9 px-4 rounded border border-white/30 text-[13px] hover:bg-white/10">
              Đăng xuất ngay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
