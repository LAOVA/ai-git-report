import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { SectionHeading } from "@/components/shared/section-heading"
import type { RepoInfo } from "@/types/app"

export function RepoList({
  repos,
  selectedPaths,
  onToggle,
  onSelectAll,
  onClearAll,
}: {
  repos: RepoInfo[]
  selectedPaths: string[]
  onToggle: (path: string) => void
  onSelectAll: () => void
  onClearAll: () => void
}) {
  return (
    <Card className="bg-white/75">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionHeading
            title={`已发现 ${repos.length} 个仓库`}
            description={`当前选中 ${selectedPaths.length} 个仓库用于生成报告。`}
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onSelectAll}>
              全选
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
              清空
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {repos.map((repo) => {
          const checked = selectedPaths.includes(repo.path)

          return (
            <label
              key={repo.path}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border/70 bg-background/80 px-4 py-3"
            >
              <div className="flex min-w-0 items-start gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(repo.path)}
                  className="mt-1 h-4 w-4 rounded border-border text-primary"
                />
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-semibold text-foreground">{repo.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{repo.path}</p>
                </div>
              </div>
              <Badge variant="outline" className="shrink-0">
                {repo.current_branch}
              </Badge>
            </label>
          )
        })}
      </CardContent>
    </Card>
  )
}
