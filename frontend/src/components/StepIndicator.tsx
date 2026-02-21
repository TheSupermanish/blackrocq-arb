import { CheckCircle2 } from "lucide-react";

type StepStatus = "pending" | "active" | "done";

type StepIndicatorProps = {
  label: string;
  status: StepStatus;
};

export function StepIndicator({ label, status }: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      {status === "done" ? (
        <CheckCircle2 className="h-4 w-4 text-success" />
      ) : status === "active" ? (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      ) : (
        <div className="h-4 w-4 rounded-full border-2 border-white/10" />
      )}
      <span
        className={
          status === "done"
            ? "text-success"
            : status === "active"
              ? "text-foreground"
              : "text-muted"
        }
      >
        {label}
      </span>
    </div>
  );
}
