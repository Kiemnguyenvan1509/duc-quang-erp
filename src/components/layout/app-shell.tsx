"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import type { NavItem } from "@/lib/navigation";
import { logout } from "@/app/(auth)/actions";
import { IdleLogout } from "./idle-logout";
import { NotificationBell, type NotificationItem } from "./notification-bell";

/** Mục "Hồ sơ cá nhân" — không thuộc phân hệ nào, ai đăng nhập cũng có. */
const PROFILE = { href: "/tai-khoan", label: "Hồ sơ cá nhân", icon: "account_circle", description: "Thông tin cá nhân và đổi mật khẩu" };

function NavLink({ href, icon, label, active }: { href: string; icon: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 px-2 py-2 rounded transition-colors border-l-2",
        active
          ? "bg-charcoal-2 text-gold font-semibold border-gold"
          : "text-nav-muted border-transparent hover:bg-charcoal-2 hover:text-white",
      )}
    >
      <Icon name={icon} className="text-[18px]" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

interface ShellUser {
  fullName: string;
  roleLabel: string;
  initials: string;
}

export function AppShell({
  nav,
  user,
  notifications,
  children,
}: {
  nav: NavItem[];
  user: ShellUser;
  notifications: { items: NotificationItem[]; unread: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const current = nav.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const onProfile = pathname === PROFILE.href || pathname.startsWith(`${PROFILE.href}/`);
  const pageLabel = current?.label ?? (
    onProfile ? PROFILE.label
    : pathname.startsWith("/tim-kiem") ? "Tìm kiếm"
    : undefined
  );
  const pageDesc = current?.description ?? (
    onProfile ? PROFILE.description
    : pathname.startsWith("/tim-kiem") ? "Tìm nhanh toàn hệ thống"
    : undefined
  );

  return (
    <div className="min-h-screen">
      <IdleLogout />
      {/* Lớp phủ khi mở menu trên mobile */}
      {open && (
        <button
          aria-label="Đóng menu"
          className="fixed inset-0 z-40 bg-charcoal/45 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-full w-[245px] bg-charcoal text-[#e5e7eb] flex flex-col select-none transition-transform",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="h-[68px] px-4 flex items-center gap-2 border-b border-charcoal-2">
          <span className="grid place-items-center size-8 rounded bg-gold text-charcoal text-[13px] font-bold">ĐQ</span>
          <div className="flex flex-col overflow-hidden">
            <span className="font-bold uppercase tracking-tight leading-none truncate text-white">Elevator ERP</span>
            <span className="text-[9px] uppercase tracking-wider text-nav-muted mt-1 truncate">Enterprise System</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-1 py-2 space-y-0.5">
          {nav.map((item) => (
            <NavLink key={item.href} href={item.href} icon={item.icon} label={item.label} active={current?.href === item.href} />
          ))}
          {/* Mọi vai trò đều có: thông tin cá nhân + đổi mật khẩu */}
          <div className="mx-2 my-2 border-t border-charcoal-2" />
          <NavLink href={PROFILE.href} icon={PROFILE.icon} label={PROFILE.label} active={onProfile} />
        </nav>

        <div className="p-2 border-t border-charcoal-2 bg-charcoal-3 flex items-center justify-between gap-1">
          <Link href={PROFILE.href} title="Hồ sơ cá nhân · đổi mật khẩu" onClick={() => setOpen(false)}
            className="flex items-center gap-2 min-w-0 rounded p-1 -m-1 hover:bg-charcoal-2">
            <span className="grid place-items-center size-8 shrink-0 rounded-full bg-charcoal-2 text-gold text-[12px] font-semibold">
              {user.initials}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-medium text-white truncate">{user.fullName}</span>
              <span className="text-[10px] uppercase text-gold truncate">{user.roleLabel}</span>
            </div>
          </Link>
          <form action={logout}>
            <button
              type="submit"
              title="Đăng xuất"
              className="p-1 rounded text-nav-muted hover:text-[#ffdad6] hover:bg-charcoal-2 transition-colors"
            >
              <Icon name="logout" />
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-[245px] min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 h-[68px] bg-surface border-b border-line px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 -ml-2 rounded hover:bg-canvas"
              aria-label="Mở menu"
              onClick={() => setOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                <span>Đức Quang ERP</span>
                {pageLabel && (
                  <>
                    <Icon name="chevron_right" className="text-[12px]" />
                    <span className="text-gold-ink truncate">{pageLabel}</span>
                  </>
                )}
              </div>
              {pageDesc && <span className="font-semibold tracking-tight text-ink truncate">{pageDesc}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <form action="/tim-kiem" role="search" className="relative w-80 hidden md:block">
              <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]" />
              <input
                type="search"
                name="q"
                aria-label="Tìm kiếm"
                placeholder="Tìm mã hợp đồng, khách hàng, mã thang máy..."
                className="w-full h-9 pl-9 pr-4 bg-surface-low rounded border border-line text-[12px] placeholder:text-muted focus:outline-none focus:border-gold focus:bg-surface"
              />
            </form>
            <Link href="/tim-kiem" aria-label="Tìm kiếm" className="md:hidden p-2 rounded hover:bg-canvas"><Icon name="search" /></Link>
            <NotificationBell items={notifications.items} unread={notifications.unread} />
          </div>
        </header>

        <main className="flex-1 w-full">
          <div className="w-full p-4 lg:p-6 max-w-[1920px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
