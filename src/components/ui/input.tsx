import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full px-3 bg-surface border border-line rounded text-ink placeholder:text-muted",
        "focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold",
        "disabled:bg-canvas disabled:text-muted",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("block text-[13px] leading-[18px] font-medium text-ink mb-2", className)} {...props} />;
}
