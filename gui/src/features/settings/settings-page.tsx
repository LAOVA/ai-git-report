import { FileUp, LoaderCircle, Pencil, Plus, RotateCcw, Sparkles, Trash2, Undo2, X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { SectionHeading } from "@/components/shared/section-heading"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { Config, LlmProfile } from "@/types/app"

type EditorMode = "create" | "edit" | null

interface ProfileDraft {
  vendor: string
  model: string
  baseUrl: string
  apiKey: string
  temperature: number
}

function getActiveProfile(config: Config) {
  const profiles = config.llm_profiles || []
  return profiles.find((profile) => profile.id === config.active_llm_profile_id) || profiles[0] || null
}

function getVendorNames(profiles: LlmProfile[]) {
  return Array.from(new Set(profiles.map((profile) => profile.provider.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b),
  )
}

function getVendorBaseUrl(profiles: LlmProfile[], vendor: string, excludeProfileId?: string) {
  const match = profiles.find((profile) => profile.provider.trim() === vendor && profile.id !== excludeProfileId)
  return match?.base_url || ""
}

function buildCreateDraft(activeProfile: LlmProfile | null): ProfileDraft {
  return {
    vendor: activeProfile?.provider || "",
    model: "",
    baseUrl: activeProfile?.base_url || "",
    apiKey: activeProfile?.api_key || "",
    temperature: activeProfile?.temperature ?? 0.3,
  }
}

function buildEditDraft(profile: LlmProfile): ProfileDraft {
  return {
    vendor: profile.provider,
    model: profile.model,
    baseUrl: profile.base_url || "",
    apiKey: profile.api_key || "",
    temperature: profile.temperature,
  }
}

function createProfileId() {
  return `llm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function SettingsPage({
  config,
  testingConnection,
  connectionStatus,
  connectionMessage,
  inferringPrompt,
  promptExamplePath,
  showUndoDailyPrompt,
  showUndoWeeklyPrompt,
  onConfigChange,
  onSelectLlmProfile,
  onRemoveLlmProfile,
  onRestoreDailyPrompt,
  onUndoRestoreDailyPrompt,
  onRestoreWeeklyPrompt,
  onUndoRestoreWeeklyPrompt,
  onTestConnection,
  onSave,
  onBrowseOutput,
  onInferPromptFromExample,
}: {
  config: Config | null
  testingConnection: boolean
  connectionStatus: "idle" | "success" | "error"
  connectionMessage: string
  inferringPrompt: boolean
  promptExamplePath: string
  showUndoDailyPrompt: boolean
  showUndoWeeklyPrompt: boolean
  onConfigChange: (config: Config) => void
  onSelectLlmProfile: (profileId: string) => void
  onRemoveLlmProfile: (profileId: string) => void
  onRestoreDailyPrompt: () => void
  onUndoRestoreDailyPrompt: () => void
  onRestoreWeeklyPrompt: () => void
  onUndoRestoreWeeklyPrompt: () => void
  onTestConnection: () => void
  onSave: () => void
  onBrowseOutput: () => void
  onInferPromptFromExample: () => void
}) {
  const [editorMode, setEditorMode] = useState<EditorMode>(null)
  const [draft, setDraft] = useState<ProfileDraft | null>(null)
  const [editorError, setEditorError] = useState("")

  if (!config) {
    return (
      <Card>
        <CardContent className="flex min-h-[240px] items-center justify-center gap-3 text-muted-foreground">
          <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
          正在加载配置...
        </CardContent>
      </Card>
    )
  }

  const sharedIncludeDiff = config.report.daily.include_diff || config.report.weekly.include_diff
  const profiles = config.llm_profiles || []
  const activeProfile = getActiveProfile(config)
  const vendorNames = getVendorNames(profiles)
  const groupedProfiles = profiles.reduce<Record<string, LlmProfile[]>>((groups, profile) => {
    const vendorName = profile.provider.trim() || "未命名厂商"
    groups[vendorName] = groups[vendorName] || []
    groups[vendorName].push(profile)
    return groups
  }, {})

  useEffect(() => {
    if (!activeProfile || editorMode !== "edit") return
    setDraft(buildEditDraft(activeProfile))
  }, [activeProfile?.id])

  const trimmedVendor = draft?.vendor.trim() || ""
  const trimmedModel = draft?.model.trim() || ""
  const otherVendorNames = useMemo(() => {
    if (!activeProfile || editorMode !== "edit") return vendorNames
    return vendorNames.filter((vendor) => vendor !== activeProfile.provider)
  }, [activeProfile, editorMode, vendorNames])
  const vendorExists = editorMode === "edit" ? otherVendorNames.includes(trimmedVendor) || trimmedVendor === activeProfile?.provider : vendorNames.includes(trimmedVendor)
  const isNewVendor =
    Boolean(trimmedVendor) &&
    (editorMode === "create"
      ? !vendorNames.includes(trimmedVendor)
      : trimmedVendor !== (activeProfile?.provider || "") && !otherVendorNames.includes(trimmedVendor))
  const inheritedBaseUrl = trimmedVendor
    ? getVendorBaseUrl(profiles, trimmedVendor, editorMode === "edit" ? activeProfile?.id : undefined)
    : ""
  const effectiveBaseUrl = isNewVendor ? draft?.baseUrl || "" : inheritedBaseUrl || activeProfile?.base_url || ""

  const openCreateEditor = () => {
    setEditorMode("create")
    setDraft(buildCreateDraft(activeProfile))
    setEditorError("")
  }

  const openEditEditor = () => {
    if (!activeProfile) return
    setEditorMode("edit")
    setDraft(buildEditDraft(activeProfile))
    setEditorError("")
  }

  const closeEditor = () => {
    setEditorMode(null)
    setDraft(null)
    setEditorError("")
  }

  const handleDraftChange = (changes: Partial<ProfileDraft>) => {
    setDraft((current) => (current ? { ...current, ...changes } : current))
    setEditorError("")
  }

  const handleSaveDraft = () => {
    if (!draft) return

    if (!trimmedVendor) {
      setEditorError("请先填写或选择厂商名称。")
      return
    }

    if (!trimmedModel) {
      setEditorError("请填写模型名称。")
      return
    }

    const normalizedBaseUrl = effectiveBaseUrl.trim() || undefined
    const normalizedApiKey = draft.apiKey.trim() || undefined

    if (editorMode === "create") {
      const nextProfile: LlmProfile = {
        id: createProfileId(),
        name: trimmedModel,
        group: trimmedVendor,
        provider: trimmedVendor,
        model: trimmedModel,
        base_url: normalizedBaseUrl,
        api_key: normalizedApiKey,
        temperature: draft.temperature,
      }

      onConfigChange({
        ...config,
        llm_profiles: [...profiles, nextProfile],
        active_llm_profile_id: nextProfile.id,
        llm: {
          provider: nextProfile.provider,
          model: nextProfile.model,
          base_url: nextProfile.base_url,
          api_key: nextProfile.api_key,
          temperature: nextProfile.temperature,
        },
      })
      closeEditor()
      return
    }

    if (!activeProfile) return

    let nextProfiles = [...profiles]

    if (trimmedVendor !== activeProfile.provider && !vendorNames.includes(trimmedVendor)) {
      nextProfiles = nextProfiles.map((profile) =>
        profile.provider === activeProfile.provider
          ? {
              ...profile,
              provider: trimmedVendor,
              group: trimmedVendor,
              base_url: normalizedBaseUrl,
            }
          : profile,
      )
    }

    nextProfiles = nextProfiles.map((profile) => {
      if (profile.id !== activeProfile.id) return profile

      return {
        ...profile,
        name: trimmedModel,
        group: trimmedVendor,
        provider: trimmedVendor,
        model: trimmedModel,
        base_url: normalizedBaseUrl,
        api_key: normalizedApiKey,
        temperature: draft.temperature,
      }
    })

    onConfigChange({
      ...config,
      llm_profiles: nextProfiles,
      active_llm_profile_id: activeProfile.id,
      llm: {
        provider: trimmedVendor,
        model: trimmedModel,
        base_url: normalizedBaseUrl,
        api_key: normalizedApiKey,
        temperature: draft.temperature,
      },
    })
    closeEditor()
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
      <section className="space-y-6">
        <Card>
          <CardHeader>
            <SectionHeading
              title="模型设置"
              description="默认只展示当前模型。点击新建或编辑后，再展开下方表单配置厂商、模型和密钥信息。"
            />
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="rounded-2xl bg-muted/60 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px] flex-1 space-y-2">
                  <Label htmlFor="active-llm-profile">当前模型</Label>
                  <Select
                    id="active-llm-profile"
                    value={activeProfile?.id || ""}
                    onChange={(event) => onSelectLlmProfile(event.target.value)}
                  >
                    {Object.entries(groupedProfiles).map(([vendorName, items]) => (
                      <optgroup key={vendorName} label={vendorName}>
                        {items.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.model}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                </div>
                <Button type="button" variant="secondary" onClick={openCreateEditor}>
                  <Plus className="h-4 w-4" />
                  新建
                </Button>
                <Button type="button" variant="secondary" onClick={openEditEditor} disabled={!activeProfile}>
                  <Pencil className="h-4 w-4" />
                  编辑
                </Button>
                {activeProfile ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onRemoveLlmProfile(activeProfile.id)}
                    disabled={profiles.length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                    删除当前模型
                  </Button>
                ) : null}
              </div>

              {activeProfile ? (
                <div className="mt-4 grid gap-3 text-sm text-muted-foreground md:grid-cols-3">
                  <div className="rounded-2xl bg-background/80 px-4 py-3">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground/80">厂商</div>
                    <div className="mt-1 font-medium text-foreground">{activeProfile.provider}</div>
                  </div>
                  <div className="rounded-2xl bg-background/80 px-4 py-3">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground/80">模型</div>
                    <div className="mt-1 font-medium text-foreground">{activeProfile.model}</div>
                  </div>
                  <div className="rounded-2xl bg-background/80 px-4 py-3">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground/80">Base URL</div>
                    <div className="mt-1 truncate font-medium text-foreground">{activeProfile.base_url || "未设置"}</div>
                  </div>
                </div>
              ) : null}
            </div>

            {editorMode && draft ? (
              <div className="space-y-4 rounded-[1.75rem] border border-border/70 bg-background/80 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{editorMode === "create" ? "新建模型配置" : "编辑模型配置"}</h3>
                    <p className="text-sm text-muted-foreground">
                      厂商名称支持输入或从已有厂商中选择。只有当厂商是全新名称时，才允许编辑 Base URL。
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={closeEditor}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="vendor-name">厂商名称</Label>
                    <Input
                      id="vendor-name"
                      list="vendor-suggestions"
                      value={draft.vendor}
                      placeholder="输入新厂商，或选择已有厂商"
                      onChange={(event) => handleDraftChange({ vendor: event.target.value })}
                    />
                    <datalist id="vendor-suggestions">
                      {vendorNames.map((vendor) => (
                        <option key={vendor} value={vendor} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="model-name">模型名称</Label>
                    <Input
                      id="model-name"
                      value={draft.model}
                      placeholder="如：gemma4:e4b / gpt-4o / deepseek-chat"
                      onChange={(event) => handleDraftChange({ model: event.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="base-url">Base URL</Label>
                  <Input
                    id="base-url"
                    value={effectiveBaseUrl}
                    disabled={!isNewVendor}
                    placeholder="仅新厂商可编辑 Base URL"
                    onChange={(event) => handleDraftChange({ baseUrl: event.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">
                    {isNewVendor
                      ? "当前是新厂商，可以自定义 Base URL。"
                      : vendorExists
                        ? "当前厂商已存在，Base URL 会复用该厂商已有配置。"
                        : "请输入厂商名称后继续。"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="api-key">API Key</Label>
                  <Input
                    id="api-key"
                    type="password"
                    value={draft.apiKey}
                    placeholder="可按模型单独维护 API Key"
                    onChange={(event) => handleDraftChange({ apiKey: event.target.value })}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="temperature">Temperature</Label>
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      {draft.temperature.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="temperature"
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={draft.temperature}
                    onChange={(event) => handleDraftChange({ temperature: Number(event.target.value) })}
                    className="w-full accent-[hsl(var(--primary))]"
                  />
                </div>

                {editorError ? <div className="text-sm font-medium text-destructive">{editorError}</div> : null}

                <div className="flex flex-wrap gap-3">
                  <Button type="button" onClick={handleSaveDraft}>
                    {editorMode === "create" ? "保存新建" : "保存编辑"}
                  </Button>
                  <Button type="button" variant="secondary" onClick={closeEditor}>
                    取消
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted/60 p-4">
              <Button type="button" variant="secondary" onClick={onTestConnection} disabled={testingConnection || !activeProfile}>
                {testingConnection ? "测试中..." : "测试当前模型连接"}
              </Button>
              {connectionStatus !== "idle" ? (
                <span
                  className={
                    connectionStatus === "success"
                      ? "text-sm font-medium text-emerald-700"
                      : "text-sm font-medium text-destructive"
                  }
                >
                  {connectionMessage}
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-200/70 bg-gradient-to-br from-white to-amber-50/60">
          <CardHeader>
            <SectionHeading
              title="Prompt 设置"
              description="直接按你的习惯编辑日报和周报 Prompt，不再区分额外的模板输出配置。"
            />
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={onInferPromptFromExample} disabled={inferringPrompt}>
                {inferringPrompt ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {inferringPrompt ? "分析示例中..." : "上传示例并生成日报/周报 Prompt"}
              </Button>
            </div>

            {promptExamplePath ? (
              <div className="rounded-2xl bg-background/80 px-4 py-3 text-sm text-muted-foreground">
                最近一次示例文件：
                <span className="font-medium text-foreground">{promptExamplePath}</span>
              </div>
            ) : null}

            <div className="rounded-2xl border border-border/70 bg-background/80 px-4 py-4 text-sm text-muted-foreground">
              Prompt 中可以直接写自然语言占位说明，例如：
              <div className="mt-2 font-medium text-foreground">
                {"{{日期}}"}、{"{{提交记录}}"}、{"{{周的日期范围}}"}、{"{{日报汇总}}"}
              </div>
            </div>

            <div className="grid gap-4">
              <PromptEditorCard
                title="日报 Prompt"
                description="生成日报时只会使用这一份模板。"
                value={config.report.daily_prompt}
                showUndo={showUndoDailyPrompt}
                onChange={(value) =>
                  onConfigChange({
                    ...config,
                    report: {
                      ...config.report,
                      daily_prompt: value,
                    },
                  })
                }
                onRestore={onRestoreDailyPrompt}
                onUndo={onUndoRestoreDailyPrompt}
                restoreLabel="恢复默认日报 Prompt"
              />

              <PromptEditorCard
                title="周报 Prompt"
                description="生成周报时只会使用这一份模板。"
                value={config.report.weekly_prompt}
                showUndo={showUndoWeeklyPrompt}
                onChange={(value) =>
                  onConfigChange({
                    ...config,
                    report: {
                      ...config.report,
                      weekly_prompt: value,
                    },
                  })
                }
                onRestore={onRestoreWeeklyPrompt}
                onUndo={onUndoRestoreWeeklyPrompt}
                restoreLabel="恢复默认周报 Prompt"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeading title="报告设置" description="控制报告细节；当前 GUI 固定输出 Markdown 报告。" />
          </CardHeader>
          <CardContent className="grid gap-4">
            <label className="flex items-center gap-3 rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={config.report.daily.include_stats}
                onChange={(event) =>
                  onConfigChange({
                    ...config,
                    report: {
                      ...config.report,
                      daily: {
                        ...config.report.daily,
                        include_stats: event.target.checked,
                      },
                    },
                  })
                }
              />
              包含统计数据
            </label>

            <label className="flex items-center gap-3 rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={sharedIncludeDiff}
                onChange={(event) =>
                  onConfigChange({
                    ...config,
                    report: {
                      ...config.report,
                      daily: {
                        ...config.report.daily,
                        include_diff: event.target.checked,
                      },
                      weekly: {
                        ...config.report.weekly,
                        include_diff: event.target.checked,
                      },
                    },
                  })
                }
              />
              包含代码变更 Diff
            </label>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-6">
        <Card>
          <CardHeader>
            <SectionHeading title="输出设置" description="定义生成文件的保存目录。" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="output-dir">输出目录</Label>
            <div className="flex gap-3">
              <Input
                id="output-dir"
                value={config.output.dir}
                onChange={(event) =>
                  onConfigChange({
                    ...config,
                    output: { ...config.output, dir: event.target.value },
                  })
                }
              />
              <Button type="button" variant="secondary" onClick={onBrowseOutput}>
                浏览
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeading title="Git 设置" description="调整扫描深度、提取上限和提交过滤规则。" />
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="max-depth">最大扫描深度</Label>
                <Input
                  id="max-depth"
                  type="number"
                  min="1"
                  max="20"
                  value={config.git.scan.max_depth}
                  onChange={(event) =>
                    onConfigChange({
                      ...config,
                      git: {
                        ...config.git,
                        scan: {
                          ...config.git.scan,
                          max_depth: Number(event.target.value),
                        },
                      },
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max-count">最大提取提交数</Label>
                <Input
                  id="max-count"
                  type="number"
                  min="1"
                  max="5000"
                  value={config.git.extract.max_count}
                  onChange={(event) =>
                    onConfigChange({
                      ...config,
                      git: {
                        ...config.git,
                        extract: {
                          ...config.git.extract,
                          max_count: Number(event.target.value),
                        },
                      },
                    })
                  }
                />
              </div>
            </div>

            <label className="flex items-center gap-3 rounded-2xl bg-background/70 p-4 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={config.git.extract.exclude_merges}
                onChange={(event) =>
                  onConfigChange({
                    ...config,
                    git: {
                      ...config.git,
                      extract: {
                        ...config.git.extract,
                        exclude_merges: event.target.checked,
                      },
                    },
                  })
                }
              />
              排除合并提交
            </label>
          </CardContent>
        </Card>

        <Card className="border-0 bg-slate-950 text-slate-50 shadow-soft">
          <CardContent className="space-y-4 p-6">
            <div className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200">
              Edit Flow
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-semibold">模型管理现在是显式的新建 / 编辑流程</h3>
              <p className="text-sm leading-6 text-slate-300">
                平时只显示当前模型信息。只有点击“新建”或“编辑”后，才展开下方输入区，避免设置页长期被表单占满。
              </p>
            </div>
            <div className="grid gap-3 text-sm text-slate-300">
              <div className="rounded-2xl bg-white/10 px-4 py-3">厂商名称支持输入和下拉复用已有厂商，相当于输入选择框。</div>
              <div className="rounded-2xl bg-white/10 px-4 py-3">已有厂商会复用该厂商的 Base URL；只有新厂商才允许编辑 Base URL。</div>
              <div className="rounded-2xl bg-white/10 px-4 py-3">编辑时支持重命名模型；如果把厂商改成新的名称，会把该厂商整组一起重命名。</div>
            </div>
            <Button size="lg" onClick={onSave}>
              <Sparkles className="h-4 w-4" />
              保存全部设置
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

function PromptEditorCard({
  title,
  description,
  value,
  restoreLabel,
  showUndo,
  onChange,
  onRestore,
  onUndo,
}: {
  title: string
  description: string
  value: string
  restoreLabel: string
  showUndo: boolean
  onChange: (value: string) => void
  onRestore: () => void
  onUndo: () => void
}) {
  return (
    <div className="space-y-4 rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {showUndo ? (
            <Button type="button" variant="outline" onClick={onUndo}>
              <Undo2 className="h-4 w-4" />
              撤回
            </Button>
          ) : null}
          <Button type="button" variant="secondary" onClick={onRestore}>
            <RotateCcw className="h-4 w-4" />
            {restoreLabel}
          </Button>
        </div>
      </div>

      <Textarea className="min-h-[320px]" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}
