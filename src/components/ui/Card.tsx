import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  action?: React.ReactNode;
}

export function Card({ children, className, title, action }: CardProps) {
  return (
    <div className={cn("bg-white rounded-2xl shadow-card border border-gray-100 overflow-hidden", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
          {title && <h3 className="font-semibold text-teal-800 text-sm">{title}</h3>}
          {action && <div className="text-xs text-teal-600">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}
