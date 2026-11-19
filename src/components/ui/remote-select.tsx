"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { control, FieldShell } from "./form";
import { Icon } from "./icon";

type Option = { value: string; label: string; sub?: string };
export type RemoteKind = "customers" | "elevators" | "items";

/**
 * Ô chọn có tìm kiếm cho danh mục lớn (khách hàng, thang máy, vật tư).
 * Gõ để tìm qua /api/goi-y/<kind> (đúng phạm vi quyền); giá trị gửi lên form qua input ẩn `name`.
 */
export function RemoteSelect({
  name, label, kind, required, defaultValue, placeholder = "Gõ để tìm…", hint, className,
}: {
  name: string; label: string; kind: RemoteKind; required?: boolean; defaultValue?: string | null;
  placeholder?: string; hint?: string; className?: string;
}) {
  const autoId = useId();
  const inputId = `${autoId}-input`;
  const listId = `${autoId}-list`;
  const box = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const [text, setText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [opts, setOpts] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);

  // Nhãn của giá trị mặc định
  useEffect(() => {
    if (!defaultValue) return;
    let cancel = false;
    fetch(`/api/goi-y/${kind}?id=${defaultValue}`).then((r) => r.json()).then((d: Option[]) => {
      if (!cancel && d[0]) {
        setText(d[0].label);
        setDirty(false);
      }
    }).catch(() => {});
    return () => { cancel = true; };
  }, [kind, defaultValue]);

  // Tìm khi gõ (chờ 250ms sau lần gõ cuối)
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      const q = dirty ? text : "";
      fetch(`/api/goi-y/${kind}?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json()).then((d: Option[]) => { setOpts(d); setActive(0); })
        .catch(() => {}).finally(() => setLoading(false));
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [kind, text, dirty, open]);

  // Form bị reset (lưu thành công) → xóa lựa chọn
  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    const onReset = () => { setValue(""); setText(""); setDirty(false); setOpts([]); };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  const pick = (o: Option) => {
    setValue(o.value);
    setText(o.label);
    setDirty(false);
    setOpen(false);
  };

  return (
    <FieldShell name={name} htmlFor={inputId} label={label} required={required} hint={hint} className={className}>
      <div ref={box} className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
        <input type="hidden" name={name} value={value} />
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[18px] pointer-events-none" />
        <input
          id={inputId}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          className={cn(control, "h-10 pl-9 pr-8")}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setText(e.target.value); setValue(""); setDirty(true); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.max(0, Math.min(a + 1, opts.length - 1))); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === "Enter" && open && opts[active]) { e.preventDefault(); pick(opts[active]); }
            else if (e.key === "Escape") setOpen(false);
          }}
        />
        {value && (
          <button type="button" aria-label="Bỏ chọn" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            onClick={() => { setValue(""); setText(""); setDirty(true); setOpen(true); }}>
            <Icon name="close" className="text-[18px]" />
          </button>
        )}
        {open && (
          <ul id={listId} role="listbox" className="absolute z-30 mt-1 w-full max-h-72 overflow-auto bg-surface border border-line rounded shadow-menu">
            {opts.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === value} tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setActive(i)}
                className={cn("px-3 py-2 cursor-pointer", i === active && "bg-canvas", o.value === value && "font-semibold")}>
                <div className="truncate">{o.label}</div>
                {o.sub && <div className="text-[12px] text-muted truncate">{o.sub}</div>}
              </li>
            ))}
            {!opts.length && <li className="px-3 py-2 text-muted text-[13px]">{loading ? "Đang tìm…" : dirty && text ? "Không tìm thấy" : "Gõ tên hoặc mã để tìm"}</li>}
          </ul>
        )}
      </div>
    </FieldShell>
  );
}
