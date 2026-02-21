import { clsx } from "clsx";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center rounded-2xl font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50",
        {
          "bg-btn-gradient text-white shadow-neon border border-white/10 hover:scale-[1.02] active:scale-[0.98]":
            variant === "primary",
          "bg-surface-card border border-white/5 text-foreground hover:bg-surface-input hover:border-white/10":
            variant === "secondary",
          "text-slate-400 hover:text-white hover:bg-white/5":
            variant === "ghost",
        },
        {
          "h-9 px-4 text-sm": size === "sm",
          "h-11 px-5 text-sm": size === "md",
          "h-14 px-6 text-base font-bold": size === "lg",
        },
        className
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
