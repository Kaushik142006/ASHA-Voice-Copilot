import { cn } from "@/lib/utils";
import { FileSearch, ServerCrash } from "lucide-react";

interface EmptyStateProps { title?: string; description?: string; className?: string; }
export function EmptyState({ title = "Nothing here yet", description = "Data will appear here once available.", className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 text-center", className)}>
      <FileSearch className="w-10 h-10 text-gray-300 mb-3" />
      <h4 className="font-semibold text-gray-500 text-sm">{title}</h4>
      <p className="text-gray-400 text-xs mt-1 max-w-xs">{description}</p>
    </div>
  );
}

interface ErrorStateProps { title?: string; description?: string; onRetry?: () => void; className?: string; }
export function ErrorState({ title = "Could not load data", description = "Something went wrong. Please try again.", onRetry, className }: ErrorStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 text-center", className)}>
      <ServerCrash className="w-10 h-10 text-red-300 mb-3" />
      <h4 className="font-semibold text-gray-500 text-sm">{title}</h4>
      <p className="text-gray-400 text-xs mt-1 max-w-xs">{description}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 text-xs font-medium text-teal-600 hover:text-teal-800 underline">
          Try again
        </button>
      )}
    </div>
  );
}
