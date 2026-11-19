"use client";

import { createContext, useActionState, useContext, useEffect, useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "./button";
import { Icon } from "./icon";

const FieldErrors = createContext<Record<string, string> | undefined>(undefined);

/**
 * Form gọi server action, hiển thị lỗi chung và lỗi từng trường.
 * resetOnSuccess: xóa trắng form sau khi lưu (dùng cho form thêm nhanh).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      <FieldErrors.Provider value={state.fieldErrors}>
        {state.error && (
          <div role="alert" className="mb-4 flex gap-2 text-[13px] text-danger-ink bg-danger/8 border border-danger/20 rounded px-3 py-2">
            <Icon name="error" className="text-[18px]" />
            <span>{state.error}</span>
          </div>
        )}
        {state.ok && state.message && (
          <div role="status" className="mb-4 flex gap-2 text-[13px] text-success-ink bg-success/8 border border-success/20 rounded px-3 py-2">
            <Icon name="check_circle" className="text-[18px]" />
            <span>{state.message}</span>
          </div>
        )}
        {children}
      </FieldErrors.Provider>
    </form>
  );
}

export function SubmitButton({ children, pendingText = "Đang lưu…", ...props }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

export const control =
  "w-full px-3 bg-surface border border-line rounded text-ink placeholder:text-muted focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold disabled:bg-canvas disabled:text-muted";

interface FieldProps {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
}

export function FieldShell({
  name, htmlFor, label, required, hint, className, children,
}: FieldProps & { htmlFor?: string; children: React.ReactNode }) {
  const fallbackId = useId();
  const errors = useContext(FieldErrors);
  const err = errors?.[name];
  return (
    <div className={className}>
      <label htmlFor={htmlFor ?? fallbackId} className="block text-[13px] leading-[18px] font-medium text-ink mb-2">
        {label}
        {required && <span className="text-danger ml-0.5">*</span>}
      </label>
      {children}
      {err ? (
        <p className="mt-1 text-[12px] text-danger-ink">{err}</p>
      ) : (
        hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>
      )}
    </div>
  );
}

export function TextField({
  name, label, required, hint, className, id, ...props
}: FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell name={name} htmlFor={fieldId} label={label} required={required} hint={hint} className={className}>
      <input id={fieldId} name={name} required={required} className={cn(control, "h-10")} {...props} />
    </FieldShell>
  );
}

export function TextAreaField({
  name, label, required, hint, className, rows = 3, id, ...props
}: FieldProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell name={name} htmlFor={fieldId} label={label} required={required} hint={hint} className={className}>
      <textarea id={fieldId} name={name} required={required} rows={rows} className={cn(control, "py-2")} {...props} />
    </FieldShell>
  );
}

export function SelectField({
  name, label, required, hint, className, options, placeholder, id, ...props
}: FieldProps & {
  options: { value: string; label: string }[];
  placeholder?: string;
} & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell name={name} htmlFor={fieldId} label={label} required={required} hint={hint} className={className}>
      <select id={fieldId} name={name} required={required} className={cn(control, "h-10")} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function FormGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-1 md:grid-cols-2 gap-4", className)}>{children}</div>;
}

/** Nút gửi một action đơn (đổi trạng thái…) kèm hộp xác nhận. */
export function ConfirmButton({
  confirm,
  ...props
}: ButtonProps & { confirm?: string }) {
  return (
    <SubmitButton
      pendingText="Đang xử lý…"
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      {...props}
    />
  );
}
