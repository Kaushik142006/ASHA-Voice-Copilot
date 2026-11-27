import { cn } from "@/lib/utils";

interface KpiCardProps {
  variant: "blue" | "sky" | "red" | "mint";
  icon: React.ReactNode;
  value: string | number;
  label: string;
  delta?: string;
  deltaUp?: boolean;
  className?: string;
}

const variantStyles = {
  blue: { card: "bg-kpi-blue", icon: "bg-blue-100 text-kpi-blue-icon", delta: "text-blue-600" },
  sky:  { card: "bg-kpi-sky",  icon: "bg-sky-100 text-kpi-sky-icon",   delta: "text-sky-600" },
  red:  { card: "bg-kpi-red",  icon: "bg-rose-100 text-kpi-red-icon",  delta: "text-rose-600" },
  mint: { card: "bg-kpi-mint", icon: "bg-green-100 text-kpi-mint-icon",delta: "text-green-600" },
};

export function KpiCard({ variant, icon, value, label, delta, deltaUp, className }: KpiCardProps) {
  const styles = variantStyles[variant];
  return (
    <div className={cn("rounded-2xl shadow-card border border-white/60 p-5 flex items-center gap-4", styles.card, className)}>
      <div className={cn("rounded-xl p-3 flex-shrink-0", styles.icon)}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-bold text-gray-900 tabular-nums leading-tight">{value}</div>
        <div className="text-sm text-gray-500 mt-0.5">{label}</div>
        {delta && (
          <div className={cn("text-xs font-medium mt-1", styles.delta)}>
            {deltaUp !== false ? "↑" : "↓"} {delta}
          </div>
        )}
      </div>
    </div>
  );
}
