import { type TokenInfo } from "@/config/contracts";

const sizeClasses = {
  sm: "h-5 w-5",
  md: "h-6 w-6",
  lg: "h-8 w-8",
} as const;

const textSizes = {
  sm: "text-[10px]",
  md: "text-xs",
  lg: "text-sm",
} as const;

// Map token color strings to concrete Tailwind classes so they aren't purged
const colorMap: Record<string, { bg: string; text: string }> = {
  "accent-blue": { bg: "bg-accent-blue/20", text: "text-accent-blue" },
  primary: { bg: "bg-primary/20", text: "text-primary" },
  "orange-500": { bg: "bg-orange-500/20", text: "text-orange-500" },
};

const fallbackColor = { bg: "bg-accent-blue/20", text: "text-accent-blue" };

type TokenIconProps = {
  token: TokenInfo;
  size?: keyof typeof sizeClasses;
};

export function TokenIcon({ token, size = "md" }: TokenIconProps) {
  const cls = sizeClasses[size];

  if (token.icon) {
    return (
      <img
        src={token.icon}
        alt={token.symbol}
        className={`${cls} rounded-full`}
      />
    );
  }

  const colors = colorMap[token.color ?? ""] ?? fallbackColor;

  return (
    <div
      className={`${cls} flex items-center justify-center rounded-full ${colors.bg} ${colors.text} ${textSizes[size]} font-bold`}
    >
      {token.symbol[0]}
    </div>
  );
}
