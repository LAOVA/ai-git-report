import * as React from "react"

import { cn } from "@/lib/utils"

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number
  max?: number
  showLabel?: boolean
  size?: "sm" | "md" | "lg"
}

const sizeVariants = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-3",
}

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, max = 100, showLabel = false, size = "md", ...props }, ref) => {
    const percentage = Math.min(100, Math.max(0, (value / max) * 100))

    return (
      <div className={cn("w-full space-y-1.5", className)} ref={ref} {...props}>
        {showLabel && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>扫描中...</span>
            <span>
              {value} / {max}
            </span>
          </div>
        )}
        <div className={cn("w-full overflow-hidden rounded-full bg-muted", sizeVariants[size])}>
          <div
            className={cn("h-full rounded-full bg-primary transition-all duration-300 ease-out", sizeVariants[size])}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    )
  },
)
Progress.displayName = "Progress"