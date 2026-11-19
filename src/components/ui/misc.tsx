import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

/** Tab điều hướng theo đường dẫn. */
export function LinkTabs({ tabs, active }: { tabs: { href: string; label: string; count?: number }[]; active: string }) {
  return (
    <nav className="flex gap-1 border-b border-line overflow-x-auto">
      {tabs.map((t) => {
        const on = t.href === active;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "px-4 h-10 inline-flex items-center gap-2 whitespace-nowrap border-b-2 -mb-px transition-colors",
              on ? "border-gold text-ink font-semibold" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("tnum text-[11px] px-1.5 rounded-sm", on ? "bg-gold/15 text-gold-ink" : "bg-canvas")}>{t.count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Thanh tìm kiếm + lọc dùng form GET (giữ trên URL, chia sẻ được). */
export function FilterBar({
  q,
  placeholder = "Tìm kiếm…",
  filters = [],
  children,
}: {
  q?: string;
  placeholder?: string;
  filters?: { name: string; value?: string; options: { value: string; label: string }[]; all: string }[];
  children?: React.ReactNode;
}) {
  return (
    <form className="flex flex-col md:flex-row gap-2 p-4 border-b border-line">
      <div className="relative flex-1">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px]" />
        <input
          key={q ?? ""}
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          className="w-full h-9 pl-9 pr-3 bg-surface border border-line rounded focus:outline-none focus:border-gold"
        />
      </div>
      {filters.map((f) => (
        <select
          key={`${f.name}:${f.value ?? ""}`}
          name={f.name}
          defaultValue={f.value ?? ""}
          className="h-9 px-3 bg-surface border border-line rounded focus:outline-none focus:border-gold"
        >
          <option value="">{f.all}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ))}
      {children}
      <button className="h-9 px-4 rounded border border-line bg-surface hover:border-gold hover:bg-canvas">Lọc</button>
    </form>
  );
}

/** Danh sách thông tin dạng nhãn - giá trị. */
export function InfoList({ items, cols = 2 }: { items: { label: string; value: React.ReactNode }[]; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-4", cols === 2 && "sm:grid-cols-2", cols === 3 && "sm:grid-cols-2 lg:grid-cols-3")}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">{i.label}</dt>
          <dd className="mt-1 text-ink break-words">
            {i.value !== null && i.value !== undefined && i.value !== "" && i.value !== false ? i.value : "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
      <Icon name="arrow_back" className="text-[16px]" />
      {children}
    </Link>
  );
}

/** Dải các bước pipeline. */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap gap-y-2">
      {steps.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <li key={s} className="flex items-center">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] whitespace-nowrap",
                done && "text-success-ink",
                on && "bg-gold/15 text-gold-ink font-semibold",
                !done && !on && "text-muted",
              )}
            >
              <span className={cn("grid place-items-center size-4 rounded-full text-[10px] font-bold",
                done ? "bg-success text-white" : on ? "bg-gold text-charcoal" : "bg-line text-muted")}>
                {done ? "✓" : i + 1}
              </span>
              {s}
            </span>
            {i < steps.length - 1 && <span className="w-3 h-px bg-line mx-0.5" />}
          </li>
        );
      })}
    </ol>
  );
}
