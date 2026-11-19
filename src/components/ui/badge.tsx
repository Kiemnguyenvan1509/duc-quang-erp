import { cn } from "@/lib/utils";

export type BadgeTone = "success" | "warning" | "danger" | "neutral" | "gold";

const tones: Record<BadgeTone, string> = {
  success: "bg-success/8 text-success-ink border-success/20",
  warning: "bg-warning/8 text-warning-ink border-warning/20",
  danger: "bg-danger/8 text-danger-ink border-danger/20",
  neutral: "bg-neutral/8 text-neutral-ink border-neutral/20",
  gold: "bg-gold/12 text-gold-ink border-gold/30",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center h-[22px] px-1.5 rounded-[6px] border text-[11px] font-semibold uppercase tracking-[0.04em] whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
