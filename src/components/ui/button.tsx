import { cn } from "@/lib/utils";
import { Icon } from "./icon";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-gold text-charcoal font-semibold hover:bg-gold-dark hover:text-white active:bg-gold-deep",
  secondary: "bg-surface text-ink border border-line hover:bg-canvas hover:border-gold",
  danger: "bg-danger text-white font-semibold hover:bg-[#dc2626]",
  ghost: "text-muted hover:bg-canvas hover:text-charcoal",
};

const sizes: Record<Size, string> = {
  md: "h-[38px] px-4 gap-2",
  sm: "h-[30px] px-3 gap-1.5 text-[13px]",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: string;
}

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded transition-colors whitespace-nowrap",
    "focus-visible:outline-2 focus-visible:outline-gold focus-visible:outline-offset-1",
    "disabled:opacity-50 disabled:pointer-events-none",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ variant, size, icon, className, children, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...props}>
      {icon && <Icon name={icon} className="text-[18px]" />}
      {children}
    </button>
  );
}
