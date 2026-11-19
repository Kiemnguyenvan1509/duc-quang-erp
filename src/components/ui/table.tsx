import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-left", className)}>{children}</table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="bg-canvas border-b border-line">
      <tr className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted">{children}</tr>
    </thead>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("px-4 h-10 whitespace-nowrap", className)}>{children}</th>;
}

export function Tr({ children, className }: { children: React.ReactNode; className?: string }) {
  return <tr className={cn("border-b border-line last:border-0 hover:bg-canvas", className)}>{children}</tr>;
}

export function Td({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) {
  return <td colSpan={colSpan} className={cn("px-4 py-2.5 align-middle", className)}>{children}</td>;
}

export function EmptyRow({ colSpan, children = "Chưa có dữ liệu" }: { colSpan: number; children?: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-muted">{children}</td>
    </tr>
  );
}

export function Empty({ icon = "inbox", children }: { icon?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-muted">
      <Icon name={icon} className="text-[32px] text-line" />
      <div>{children}</div>
    </div>
  );
}

/** Đường dẫn trong ô bảng: chữ đậm, gạch chân khi rê chuột. */
export function CellLink({ href, children, sub }: { href: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <Link href={href} className="font-medium text-ink hover:text-gold-dark hover:underline">
        {children}
      </Link>
      {sub && <div className="text-[12px] text-muted truncate">{sub}</div>}
    </div>
  );
}
