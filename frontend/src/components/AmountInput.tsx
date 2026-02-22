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
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950 p-4 transition-colors focus-within:border-zinc-700">
      {label && (
        <label className="mb-2 block text-xs font-medium text-zinc-500">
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
        className="w-full bg-transparent text-3xl font-medium text-white outline-none placeholder:text-zinc-700 disabled:opacity-50"
      />
    </div>
  );
}
