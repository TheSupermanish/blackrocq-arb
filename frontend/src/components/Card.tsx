import { clsx } from "clsx";

type CardProps = {
  children: React.ReactNode;
  className?: string;
  accent?: "cyan" | "magenta" | "purple";
};

export function Card({ children, className, accent }: CardProps) {
  return (
    <div
      className={clsx(
        "rounded-[2rem] border border-white/10 bg-surface-dark/80 p-6 shadow-card ring-1 ring-white/5 backdrop-blur-2xl",
        accent === "cyan" && "border-accent-cyan/20",
        accent === "magenta" && "border-accent-magenta/20",
        accent === "purple" && "border-accent-purple/20",
        className
      )}
    >
      {children}
    </div>
  );
}
