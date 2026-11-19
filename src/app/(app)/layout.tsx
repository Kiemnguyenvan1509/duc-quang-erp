import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/current-user";
import { can, canOpenSystemMenu } from "@/lib/auth/types";
import { NAV_ITEMS } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.at(-2)?.[0] ?? "") + (parts.at(-1)?.[0] ?? "")).toUpperCase() || "?";
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Chỉ hiện menu mà người dùng có quyền xem
  const nav = NAV_ITEMS.filter((item) =>
    item.module === "system" ? canOpenSystemMenu(user.permissions) : can(user.permissions, item.module, "VIEW"));

  const supabase = await createClient();
  const [{ data: items }, { count: unread }] = await Promise.all([
    supabase.from("notifications").select("id, kind, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(15),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);

  return (
    <AppShell
      nav={nav}
      user={{
        fullName: user.fullName,
        roleLabel: user.position ?? user.roles[0]?.name ?? "",
        initials: initials(user.fullName),
      }}
      notifications={{ items: items ?? [], unread: unread ?? 0 }}
    >
      {children}
    </AppShell>
  );
}
