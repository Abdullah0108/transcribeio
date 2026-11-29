import type { InputHTMLAttributes } from "react";

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  description?: string;
  compactDescription?: boolean;
  compactLabel?: boolean;
}

export function Switch({
  label,
  description,
  compactDescription = false,
  compactLabel = false,
  checked,
  onChange,
  disabled,
  ...props
}: SwitchProps) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span className={`block text-sm font-medium ${compactLabel ? "lg:text-xs" : ""}`}>
          {label}
        </span>
        {description && (
          <span className={`muted mt-0.5 block text-xs ${compactDescription ? "lg:hidden" : ""}`}>
            {description}
          </span>
        )}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          {...props}
          checked={checked}
          className="peer sr-only"
          disabled={disabled}
          onChange={onChange}
          role="switch"
          type="checkbox"
        />
        <span className="h-6 w-11 rounded-full bg-[var(--border)] transition-colors peer-checked:bg-[var(--accent)] peer-disabled:opacity-40" />
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 peer-checked:bg-[#30291f]" />
      </span>
    </label>
  );
}
