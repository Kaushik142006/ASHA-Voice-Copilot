import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";

const riskBadgeVariants = cva(
  "polish-risk-badge inline-flex items-center gap-1.5 font-semibold rounded-full border select-none",
  {
    variants: {
      level: {
        Normal: "bg-risk-normal-bg text-risk-normal border-green-200",
        Refer: "bg-risk-refer-bg text-risk-refer border-yellow-200",
        Urgent: "bg-risk-urgent-bg text-risk-urgent border-red-200",
      },
      size: {
        sm: "text-xs px-2 py-0.5",
        md: "text-sm px-3 py-1",
        lg: "text-base px-4 py-1.5",
      },
    },
    defaultVariants: { level: "Normal", size: "md" },
  },
);

const icons = {
  Normal: CheckCircle2,
  Refer: Clock,
  Urgent: AlertTriangle,
};

interface RiskBadgeProps extends VariantProps<typeof riskBadgeVariants> {
  level: "Normal" | "Refer" | "Urgent";
  label?: string;
  className?: string;
  incomplete?: boolean;
  ruleVersion?: string;
}

export function RiskBadge({
  level,
  size,
  label,
  className,
  incomplete,
  ruleVersion,
}: RiskBadgeProps) {
  const Icon = icons[level];
  const labels = { Normal: "No flag", Refer: "Refer", Urgent: "Urgent" };
  return (
    <span
      className={cn(
        riskBadgeVariants({ level, size }),
        incomplete &&
          level === "Normal" &&
          "bg-amber-50 text-amber-800 border-amber-200",
        className,
      )}
    >
      <Icon
        className={
          size === "lg" ? "w-5 h-5" : size === "sm" ? "w-3 h-3" : "w-4 h-4"
        }
      />
      {incomplete && level === "Normal"
        ? "Incomplete assessment"
        : (label ?? labels[level])}
      {ruleVersion && (
        <span className="font-normal opacity-75">v{ruleVersion}</span>
      )}
    </span>
  );
}
