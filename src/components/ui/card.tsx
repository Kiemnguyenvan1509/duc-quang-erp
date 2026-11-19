import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("bg-surface border border-line rounded-lg shadow-card", className)}>{children}</div>
  );
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line">
      <div className="min-w-0">
        <h2 className="text-[16px] leading-6 font-semibold text-ink">{title}</h2>
        {description && <p className="text-[12px] leading-4 text-muted mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/** Thẻ chỉ số KPI. accent = viền vàng trên cho chỉ số tài chính chính. */
export function KpiCard({
  label,
  value,
  unit,
  icon,
  hint,
  accent,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  icon?: string;
  hint?: React.ReactNode;
  accent?: boolean;
  tone?: "danger";
}) {
  return (
    <Card className={cn("p-4 lg:p-5", accent && "border-t-[3px] border-t-gold")}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">{label}</span>
        {icon && (
          <span className="grid place-items-center size-8 rounded bg-canvas text-gold-dark">
            <Icon name={icon} className="text-[18px]" />
          </span>
        )}
      </div>
      <div className={cn("mt-2 tnum text-[28px] leading-9 font-bold tracking-tight", tone === "danger" ? "text-danger-ink" : "text-charcoal")}>
        {value}
        {unit && <span className="ml-1 text-[14px] font-medium text-muted">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-[12px] leading-4 text-muted">{hint}</div>}
    </Card>
  );
}
