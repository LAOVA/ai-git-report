import { AlertCircle, CheckCircle2, Info } from "lucide-react"

import { cn } from "@/lib/utils"
import type { NoticeState } from "@/types/app"

const toneMap = {
  error: {
    icon: AlertCircle,
    className: "border-destructive/20 bg-destructive/10 text-destructive",
  },
  success: {
    icon: CheckCircle2,
    className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700",
  },
  info: {
    icon: Info,
    className: "border-primary/20 bg-primary/10 text-primary",
  },
} as const

export function StatusBanner({ notice }: { notice: NoticeState | null }) {
  if (!notice) return null

  const Icon = toneMap[notice.tone].icon
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm", toneMap[notice.tone].className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{notice.message}</span>
    </div>
  )
}
