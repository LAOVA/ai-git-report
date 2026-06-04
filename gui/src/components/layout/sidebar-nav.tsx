import { FileText, Logs, Settings2 } from "lucide-react"

import { cn } from "@/lib/utils"
import type { AppTab } from "@/types/app"

const items: Array<{
  value: AppTab
  label: string
  icon: typeof FileText
}> = [
  { value: "report", label: "报告生成", icon: FileText },
  { value: "logs", label: "运行日志", icon: Logs },
  { value: "settings", label: "工作台设置", icon: Settings2 },
]

export function SidebarNav({
  activeTab,
  onTabChange,
}: {
  activeTab: AppTab
  onTabChange: (tab: AppTab) => void
}) {
  return (
    <aside className="flex h-full flex-col items-center rounded-[2rem] bg-slate-950 px-3 py-5 text-slate-50 shadow-soft">
      <button
        type="button"
        onClick={() => onTabChange("report")}
        className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-emerald-400 to-teal-500 text-slate-950 shadow-lg"
        title="GitDiary"
      >
        <FileText className="h-5 w-5" />
      </button>

      <nav className="flex flex-1 flex-col items-center gap-3">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.value === activeTab

          return (
            <button
              key={item.value}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => onTabChange(item.value)}
              className={cn(
                "relative inline-flex h-12 w-12 items-center justify-center rounded-2xl transition",
                isActive ? "bg-white/12 text-amber-300" : "text-slate-400 hover:bg-white/6 hover:text-white",
              )}
            >
              {isActive ? <span className="absolute -left-3 h-7 w-1 rounded-full bg-emerald-400" /> : null}
              <Icon className="h-5 w-5" />
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
