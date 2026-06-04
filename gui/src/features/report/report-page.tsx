import { CalendarDays, CalendarRange, FileText, FolderSearch, RefreshCw, Sparkles } from "lucide-react"

import { DirectoryPickerField } from "@/components/forms/directory-picker-field"
import { FieldGroup } from "@/components/forms/field-group"
import { EmptyState } from "@/components/shared/empty-state"
import { MarkdownPreview } from "@/components/shared/markdown-preview"
import { PageIntro } from "@/components/shared/page-intro"
import { PathDisplay } from "@/components/shared/path-display"
import { RepoList } from "@/components/shared/repo-list"
import { SectionHeading } from "@/components/shared/section-heading"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import type { RepoInfo, ReportKind, ReportOutputFormat } from "@/types/app"
import type { ScanProgress } from "@/services/tauri"

const REPORT_META: Record<
  ReportKind,
  {
    eyebrow: string
    title: string
    description: string
    panelBadge: string
    panelTitle: string
    panelDescription: string
    generateLabel: string
  }
> = {
  daily: {
    eyebrow: "Report Workspace",
    title: "在一个页面里生成日报、周报和后续更多报告",
    description: "先选择多个目录并扫描仓库，再按报告类型设置时间范围与仓库范围。最近一次结果会保留在右侧，方便反复查看和对比。",
    panelBadge: "Daily Snapshot",
    panelTitle: "日报模式",
    panelDescription: "按指定日期聚合提交，适合快速产出当日开发记录、质量概览和次日计划。",
    generateLabel: "生成日报",
  },
  weekly: {
    eyebrow: "Report Workspace",
    title: "在一个页面里生成日报、周报和后续更多报告",
    description: "先选择多个目录并扫描仓库，再按报告类型设置时间范围与仓库范围。最近一次结果会保留在右侧，方便反复查看和对比。",
    panelBadge: "Weekly Review",
    panelTitle: "周报模式",
    panelDescription: "按周聚合提交并汇总每日结论，适合回顾阶段进展并安排下周计划。",
    generateLabel: "生成周报",
  },
  monthly: {
    eyebrow: "Report Workspace",
    title: "在一个页面里生成日报、周报和后续更多报告",
    description: "月报入口先作为扩展位保留下来，方便后续继续补齐聚合规则、模板和输出逻辑。",
    panelBadge: "Monthly Placeholder",
    panelTitle: "月报模式",
    panelDescription: "月报能力还在规划中，这里先保留统一入口和参数位置，不触发实际生成。",
    generateLabel: "月报即将支持",
  },
}

export function ReportPage({
  reportKind,
  selectedPaths,
  date,
  weekOffset,
  monthOffset,
  repos,
  selectedRepoPaths,
  loading,
  outputPath,
  reportContent,
  outputFormat,
  scanProgress,
  refreshingRepos,
  onReportKindChange,
  onBrowse,
  onPathChange,
  onPathRemove,
  onPathAddEmpty,
  onDateChange,
  onWeekOffsetChange,
  onMonthOffsetChange,
  onScan,
  onRefresh,
  onGenerate,
  onToggleRepo,
  onSelectAllRepos,
  onClearRepoSelection,
}: {
  reportKind: ReportKind
  selectedPaths: string[]
  date: string
  weekOffset: number
  monthOffset: number
  repos: RepoInfo[]
  selectedRepoPaths: string[]
  loading: boolean
  outputPath: string
  reportContent: string
  outputFormat: ReportOutputFormat
  scanProgress: ScanProgress | null
  refreshingRepos: boolean
  onReportKindChange: (value: ReportKind) => void
  onBrowse: () => void
  onPathChange: (index: number, value: string) => void
  onPathRemove: (index: number) => void
  onPathAddEmpty: () => void
  onDateChange: (value: string) => void
  onWeekOffsetChange: (value: number) => void
  onMonthOffsetChange: (value: number) => void
  onScan: () => void
  onRefresh: () => void
  onGenerate: () => void
  onToggleRepo: (path: string) => void
  onSelectAllRepos: () => void
  onClearRepoSelection: () => void
}) {
  const meta = REPORT_META[reportKind]

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
      <section className="space-y-6">
        <PageIntro eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />

        <Card>
          <CardHeader>
            <SectionHeading title="输入与执行" description="统一选择报告类型、扫描目录、时间范围与仓库范围，再从同一个入口生成结果。" />
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldGroup>
              <div className="space-y-2">
                <Label htmlFor="report-kind">报告类型</Label>
                <Select
                  id="report-kind"
                  value={reportKind}
                  onChange={(event) => onReportKindChange(event.target.value as ReportKind)}
                >
                  <option value="daily">日报</option>
                  <option value="weekly">周报</option>
                  <option value="monthly">月报（即将支持）</option>
                </Select>
              </div>

              <DirectoryPickerField
                values={selectedPaths}
                onBrowse={onBrowse}
                onChange={onPathChange}
                onRemove={onPathRemove}
                onAddEmpty={onPathAddEmpty}
                title="项目目录"
                placeholder="填写或选择一个待扫描目录"
              />

              {reportKind === "daily" ? (
                <div className="space-y-2">
                  <Label htmlFor="report-date">目标日期</Label>
                  <Input id="report-date" type="date" value={date} onChange={(event) => onDateChange(event.target.value)} />
                </div>
              ) : null}

              {reportKind === "weekly" ? (
                <div className="space-y-2">
                  <Label htmlFor="report-week-offset">周偏移</Label>
                  <Select
                    id="report-week-offset"
                    value={String(weekOffset)}
                    onChange={(event) => onWeekOffsetChange(Number(event.target.value))}
                  >
                    <option value="0">本周</option>
                    <option value="-1">上周</option>
                    <option value="1">下周</option>
                  </Select>
                </div>
              ) : null}

              {reportKind === "monthly" ? (
                <div className="space-y-2">
                  <Label htmlFor="report-month-offset">月偏移（预留）</Label>
                  <Select
                    id="report-month-offset"
                    value={String(monthOffset)}
                    onChange={(event) => onMonthOffsetChange(Number(event.target.value))}
                    disabled
                  >
                    <option value="0">本月</option>
                    <option value="-1">上月</option>
                    <option value="1">下月</option>
                  </Select>
                  <p className="text-sm text-muted-foreground">月报入口已预留，当前版本暂不支持实际生成。</p>
                </div>
              ) : null}
            </FieldGroup>

            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={onScan} disabled={loading || selectedPaths.length === 0}>
                <FolderSearch className="h-4 w-4" />
                扫描仓库
              </Button>
              <Button
                variant="outline"
                onClick={onRefresh}
                disabled={loading || refreshingRepos || selectedPaths.length === 0}
              >
                <RefreshCw className={`h-4 w-4 ${refreshingRepos ? "animate-spin" : ""}`} />
                刷新
              </Button>
              <Button onClick={onGenerate} disabled={loading || selectedRepoPaths.length === 0 || reportKind === "monthly"}>
                <Sparkles className="h-4 w-4" />
                {loading ? "生成中..." : meta.generateLabel}
              </Button>
            </div>

            {scanProgress ? (
              <div className="space-y-2 rounded-lg border bg-card/50 p-3">
                <Progress
                  value={scanProgress.found}
                  max={Math.max(100, scanProgress.total_scanned)}
                  showLabel
                  size="md"
                />
                <p className="truncate text-xs text-muted-foreground">
                  正在扫描: {scanProgress.current_path}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {repos.length > 0 ? (
          <RepoList
            repos={repos}
            selectedPaths={selectedRepoPaths}
            onToggle={onToggleRepo}
            onSelectAll={onSelectAllRepos}
            onClearAll={onClearRepoSelection}
          />
        ) : (
          <EmptyState
            icon={FolderSearch}
            title="还没有扫描到仓库"
            description="选择一个或多个项目目录后点击“扫描仓库”，这里会展示本次可用于生成报告的仓库列表。"
          />
        )}
      </section>

      <section className="space-y-6">
        <Card
          className={
            reportKind === "weekly"
              ? "overflow-hidden border-0 bg-gradient-to-br from-amber-400 via-orange-300 to-emerald-300 text-slate-950 shadow-soft"
              : "overflow-hidden border-0 bg-slate-950 text-slate-50 shadow-soft"
          }
        >
          <CardContent className="p-6">
            <div className="space-y-4">
              <div
                className={
                  reportKind === "weekly"
                    ? "inline-flex rounded-full bg-black/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
                    : "inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200"
                }
              >
                {meta.panelBadge}
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-semibold">{meta.panelTitle}</h3>
                <p className={reportKind === "weekly" ? "text-sm leading-6 text-slate-800/80" : "text-sm leading-6 text-slate-300"}>
                  {meta.panelDescription}
                </p>
              </div>
              <div className="grid gap-3">
                <div className={reportKind === "weekly" ? "rounded-2xl bg-black/10 px-4 py-3" : "rounded-2xl bg-white/10 px-4 py-3"}>
                  <p className={reportKind === "weekly" ? "text-xs uppercase tracking-[0.2em] text-slate-700" : "text-xs uppercase tracking-[0.2em] text-slate-400"}>
                    当前范围
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                    {reportKind === "daily" ? <CalendarDays className="h-4 w-4 text-amber-300" /> : null}
                    {reportKind === "weekly" ? <CalendarRange className="h-4 w-4" /> : null}
                    {reportKind === "monthly" ? <FileText className="h-4 w-4" /> : null}
                    {reportKind === "daily" ? date : null}
                    {reportKind === "weekly" ? (weekOffset === 0 ? "本周" : weekOffset === -1 ? "上周" : "下周") : null}
                    {reportKind === "monthly" ? "月报能力预留中" : null}
                  </p>
                </div>
                <div className={reportKind === "weekly" ? "rounded-2xl bg-black/10 px-4 py-3" : "rounded-2xl bg-white/10 px-4 py-3"}>
                  <p className={reportKind === "weekly" ? "text-xs uppercase tracking-[0.2em] text-slate-700" : "text-xs uppercase tracking-[0.2em] text-slate-400"}>
                    仓库选择
                  </p>
                  <p className="mt-2 text-sm font-medium">
                    {repos.length > 0 ? `已选中 ${selectedRepoPaths.length} / ${repos.length} 个仓库` : "等待扫描仓库"}
                  </p>
                </div>
                <div className={reportKind === "weekly" ? "rounded-2xl bg-black/10 px-4 py-3" : "rounded-2xl bg-white/10 px-4 py-3"}>
                  <p className={reportKind === "weekly" ? "text-xs uppercase tracking-[0.2em] text-slate-700" : "text-xs uppercase tracking-[0.2em] text-slate-400"}>
                    输出格式
                  </p>
                  <p className="mt-2 text-sm font-medium">Markdown</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {outputPath ? <PathDisplay title="输出文件" path={outputPath} /> : null}

        {reportContent ? (
          <MarkdownPreview
            title="Markdown 预览"
            description="这里展示最近一次生成的 Markdown 报告，可以在渲染预览和源码之间切换。"
            content={reportContent}
            format={outputFormat}
          />
        ) : (
          <EmptyState
            icon={Sparkles}
            title="生成结果会显示在这里"
            description="成功生成报告后，这里会展示输出路径和最近一次报告内容预览。"
          />
        )}
      </section>
    </div>
  )
}
