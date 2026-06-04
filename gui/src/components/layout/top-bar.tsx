import { FolderGit2, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { AppTab } from "@/types/app"

const tabMeta: Record<AppTab, { label: string; description: string }> = {
  report: {
    label: "报告生成",
    description: "在统一工作台里选择报告类型，扫描仓库并生成日报或周报。",
  },
  logs: {
    label: "运行日志",
    description: "查看本地日志文件与历史运行记录。",
  },
  settings: {
    label: "工作台设置",
    description: "集中配置模型、报告规则、输出目录与 Git 提取参数。",
  },
}

export function TopBar({
  activeTab,
  selectedPath,
  repoCount,
}: {
  activeTab: AppTab
  selectedPath: string
  repoCount: number
}) {
  const meta = tabMeta[activeTab]

  return (
    <div className="rounded-[2rem] border border-white/60 bg-white/70 p-6 shadow-panel backdrop-blur-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{meta.label}</Badge>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{meta.label}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{meta.description}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:w-[520px] xl:flex-none">
          <div className="rounded-2xl border border-border/70 bg-background/70 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <FolderGit2 className="h-3.5 w-3.5" />
              当前目录
            </div>
            <p className="mt-2 max-w-[260px] truncate text-sm font-medium">{selectedPath || "尚未选择目录"}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background/70 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5" />
              仓库状态
            </div>
            <p className="mt-2 text-sm font-medium">{repoCount > 0 ? `已发现 ${repoCount} 个仓库` : "等待扫描仓库"}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
