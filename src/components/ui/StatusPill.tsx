import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusPillVariants = cva("inline-flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-0.5 border", {
  variants: {
    status: {
      new:          "bg-blue-50 text-blue-700 border-blue-200",
      acknowledged: "bg-yellow-50 text-yellow-700 border-yellow-200",
      referred:     "bg-purple-50 text-purple-700 border-purple-200",
      closed:       "bg-gray-100 text-gray-500 border-gray-200",
    },
  },
  defaultVariants: { status: "new" },
});

interface StatusPillProps extends VariantProps<typeof statusPillVariants> {
  status: "new" | "acknowledged" | "referred" | "closed";
  label: string;
  className?: string;
}

export function StatusPill({ status, label, className }: StatusPillProps) {
  return (
    <span className={cn(statusPillVariants({ status }), className)}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}
