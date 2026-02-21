"use client";

type AmountInputProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
};

export function AmountInput({
  value,
  onChange,
  label,
  placeholder = "0.0",
  disabled,
}: AmountInputProps) {
  return (
    <div className="rounded-2xl border border-transparent bg-surface-card/60 p-4 transition-all hover:border-white/5 focus-within:border-accent-cyan/20">
      {label && (
        <label className="mb-2 block text-xs font-medium text-muted">
          {label}
        </label>
      )}
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const val = e.target.value;
          if (/^[0-9]*\.?[0-9]*$/.test(val)) {
            onChange(val);
          }
        }}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full bg-transparent text-4xl font-medium text-foreground outline-none placeholder:text-muted/40 disabled:opacity-50"
      />
    </div>
  );
}
