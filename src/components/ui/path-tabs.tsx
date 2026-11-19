"use client";

import { usePathname } from "next/navigation";
import { LinkTabs } from "./misc";

/** Tab theo đường dẫn: tab có tiền tố dài nhất khớp với URL hiện tại là tab đang chọn. */
export function PathTabs({ tabs }: { tabs: { href: string; label: string; match?: string[] }[] }) {
  const path = usePathname();
  let active = tabs[0]?.href ?? "";
  let best = -1;
  for (const t of tabs) {
    for (const prefix of [t.href, ...(t.match ?? [])]) {
      if ((path === prefix || path.startsWith(prefix + "/")) && prefix.length > best) {
        best = prefix.length;
        active = t.href;
      }
    }
  }
  return (
    <div className="bg-surface border border-line rounded-lg px-2 shadow-card">
      <LinkTabs tabs={tabs} active={active} />
    </div>
  );
}
