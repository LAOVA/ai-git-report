import { useEffect, useMemo, useRef, useState } from "react"

import { listen } from "@tauri-apps/api/event"

import { AppShell } from "@/components/layout/app-shell"
import { LogsPage } from "@/features/logs/logs-page"
import { ReportPage } from "@/features/report/report-page"
import { SettingsPage } from "@/features/settings/settings-page"
import {
  fetchConfig,
  fetchDefaultReportPrompts,
  generateReport,
  getSelectedRepoPaths,
  inferPromptFromExample,
  persistConfig,
  readMarkdownFile,
  refreshRepositories,
  saveSelectedRepoPaths,
  scanRepositories,
  ScanProgress,
  selectDirectory,
  selectExampleFile,
  testLlmConnection,
} from "@/services/tauri"
import type {
  AppTab,
  Config,
  DefaultReportPrompts,
  GenerateReportRequest,
  LlmProfile,
  LogFileInfo,
  NoticeState,
  RepoInfo,
  ReportKind,
} from "@/types/app"

const CONFIG_PATH = "config/default.yaml"
const NOTICE_DURATION_MS = 10000

function normalizePaths(paths: string[]) {
  return Array.from(new Set(paths.map((path) => path.trim()).filter(Boolean)))
}

function buildConfigWithRoots(config: Config, roots: string[]) {
  return {
    ...config,
    git: {
      ...config.git,
      scan: {
        ...config.git.scan,
        roots,
      },
    },
  }
}

function createProfileId() {
  return `llm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function buildProfile(seed?: Partial<LlmProfile>): LlmProfile {
  const provider = seed?.provider?.trim() || "默认厂商"
  const model = seed?.model?.trim() || "默认模型"

  return {
    id: seed?.id || createProfileId(),
    name: seed?.name?.trim() || model,
    group: provider,
    provider,
    model,
    base_url: seed?.base_url?.trim() || undefined,
    api_key: seed?.api_key?.trim() || undefined,
    temperature: seed?.temperature ?? 0.3,
  }
}

function profileToLlm(profile: LlmProfile): Config["llm"] {
  return {
    provider: profile.provider,
    model: profile.model,
    base_url: profile.base_url,
    api_key: profile.api_key,
    temperature: profile.temperature,
  }
}

function ensureLlmProfiles(config: Config): Config {
  const profiles =
    config.llm_profiles && config.llm_profiles.length > 0
      ? config.llm_profiles.map((profile) => buildProfile(profile))
      : [
          buildProfile({
            id: config.active_llm_profile_id || "default",
            provider: config.llm.provider,
            model: config.llm.model,
            name: config.llm.model,
            base_url: config.llm.base_url,
            api_key: config.llm.api_key,
            temperature: config.llm.temperature,
          }),
        ]

  const activeId = config.active_llm_profile_id || profiles[0]?.id
  const activeProfile = profiles.find((profile) => profile.id === activeId) || profiles[0]

  return {
    ...config,
    llm_profiles: profiles,
    active_llm_profile_id: activeProfile?.id,
    llm: activeProfile ? profileToLlm(activeProfile) : config.llm,
  }
}

function setActiveProfile(config: Config, profileId: string): Config {
  return ensureLlmProfiles({
    ...config,
    active_llm_profile_id: profileId,
  })
}

function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("report")
  const [reportKind, setReportKind] = useState<ReportKind>("daily")
  const [selectedPaths, setSelectedPaths] = useState<string[]>([])
  const [repos, setRepos] = useState<RepoInfo[]>([])
  const [selectedRepoPaths, setSelectedRepoPaths] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<NoticeState | null>(null)
  const [outputPath, setOutputPath] = useState("")
  const [reportContent, setReportContent] = useState("")
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [weekOffset, setWeekOffset] = useState(0)
  const [monthOffset, setMonthOffset] = useState(0)
  const [config, setConfig] = useState<Config | null>(null)
  const [defaultPrompts, setDefaultPrompts] = useState<DefaultReportPrompts | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const [logFiles, setLogFiles] = useState<LogFileInfo[]>([])
  const [selectedLogDate, setSelectedLogDate] = useState("")
  const [testingConnection, setTestingConnection] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle")
  const [connectionMessage, setConnectionMessage] = useState("")
  const [inferringPrompt, setInferringPrompt] = useState(false)
  const [promptExamplePath, setPromptExamplePath] = useState("")
  const [dailyPromptUndo, setDailyPromptUndo] = useState<string | null>(null)
  const [weeklyPromptUndo, setWeeklyPromptUndo] = useState<string | null>(null)
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null)
  const [refreshingRepos, setRefreshingRepos] = useState(false)
  const hasHydratedRoots = useRef(false)
  const noticeIdRef = useRef(0)

  const normalizedSelectedPaths = useMemo(() => normalizePaths(selectedPaths), [selectedPaths])
  const selectedPathSummary = useMemo(() => {
    if (normalizedSelectedPaths.length === 0) return ""
    if (normalizedSelectedPaths.length === 1) return normalizedSelectedPaths[0]
    return `${normalizedSelectedPaths[0]} 等 ${normalizedSelectedPaths.length} 个目录`
  }, [normalizedSelectedPaths])

  const showNotice = (tone: NoticeState["tone"], message: string) => {
    noticeIdRef.current += 1
    setNotice({
      id: noticeIdRef.current,
      tone,
      message,
    })
  }

  const clearNotice = () => {
    setNotice(null)
  }

  useEffect(() => {
    if (!notice) return

    const currentNoticeId = notice.id
    const timer = window.setTimeout(() => {
      setNotice((current) => {
        if (!current || current.id !== currentNoticeId) return current
        return null
      })
    }, NOTICE_DURATION_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [notice])

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const [cfg, prompts, cachedSelections] = await Promise.all([
          fetchConfig(),
          fetchDefaultReportPrompts(),
          getSelectedRepoPaths(),
        ])
        if (!active) return

        setDefaultPrompts(prompts)
        setConfig(
          ensureLlmProfiles({
            ...cfg,
            output: {
              ...cfg.output,
              format: "markdown",
            },
          }),
        )
        const roots = cfg.git.scan.roots.filter(Boolean)
        setSelectedPaths(roots)
        hasHydratedRoots.current = true

        if (roots.length > 0) {
          const results = await Promise.all(roots.map((path) => scanRepositories(path, cfg, true)))
          const repoMap = new Map<string, RepoInfo>()

          for (const reposInPath of results) {
            for (const repo of reposInPath) {
              repoMap.set(repo.path, repo)
            }
          }

          const cachedRepos = Array.from(repoMap.values()).sort((left, right) =>
            left.name.localeCompare(right.name),
          )
          if (!active) return
          setRepos(cachedRepos)
          const allPaths = cachedRepos.map((repo) => repo.path)
          const validSelections = cachedSelections.filter((p) => allPaths.includes(p))
          setSelectedRepoPaths(validSelections.length > 0 ? validSelections : allPaths)
        }
      } catch (error) {
        console.error("Failed to load config:", error)
        if (active) {
          showNotice("error", `加载配置失败：${String(error)}`)
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!config || !hasHydratedRoots.current) return

    const currentRoots = normalizePaths(config.git.scan.roots)
    const nextRoots = normalizedSelectedPaths
    const unchanged =
      currentRoots.length === nextRoots.length && currentRoots.every((path, index) => path === nextRoots[index])

    if (unchanged) return

    const nextConfig = ensureLlmProfiles(buildConfigWithRoots(config, nextRoots))
    setConfig(nextConfig)
    void persistConfig(nextConfig, CONFIG_PATH).catch((error) => {
      showNotice("error", `保存目录选择失败：${String(error)}`)
    })
  }, [config, normalizedSelectedPaths])

  const handleConfigChange = (nextConfig: Config) => {
    setConfig(ensureLlmProfiles(nextConfig))
  }

  useEffect(() => {
    let unlisten: (() => void) | undefined

    const setupListener = async () => {
      unlisten = await listen<ScanProgress>("scan-progress", (event) => {
        setScanProgress(event.payload)
      })
    }

    void setupListener()

    return () => {
      unlisten?.()
    }
  }, [])

  const handleRefreshRepos = async () => {
    if (normalizedSelectedPaths.length === 0) {
      showNotice("error", "请先填写或选择至少一个扫描目录。")
      return
    }

    setRefreshingRepos(true)
    setLoading(true)
    clearNotice()

    try {
      const results = await Promise.all(
        normalizedSelectedPaths.map((path) => refreshRepositories(path, config)),
      )
      const repoMap = new Map<string, RepoInfo>()

      for (const reposInPath of results) {
        for (const repo of reposInPath) {
          repoMap.set(repo.path, repo)
        }
      }

      const nextRepos = Array.from(repoMap.values()).sort((left, right) => left.name.localeCompare(right.name))
      setRepos(nextRepos)
      setSelectedRepoPaths((current) => {
        const currentSet = new Set(current)
        const preserved = nextRepos.map((repo) => repo.path).filter((path) => currentSet.has(path))
        return preserved.length > 0 ? preserved : nextRepos.map((repo) => repo.path)
      })

      if (nextRepos.length === 0) {
        showNotice("error", "未找到 Git 仓库。")
      } else {
        showNotice("success", `已刷新 ${nextRepos.length} 个仓库。`)
      }
    } catch (error) {
      showNotice("error", String(error))
    } finally {
      setLoading(false)
      setRefreshingRepos(false)
      setScanProgress(null)
    }
  }

  const handleSelectProjectPath = async () => {
    try {
      const path = await selectDirectory("选择要扫描的目录")
      if (!path) return
      setSelectedPaths((current) => normalizePaths([...current, path]))
      clearNotice()
    } catch (error) {
      showNotice("error", String(error))
    }
  }

  const handleProjectPathChange = (index: number, value: string) => {
    setSelectedPaths((current) => current.map((path, pathIndex) => (pathIndex === index ? value : path)))
  }

  const handleAddEmptyProjectPath = () => {
    setSelectedPaths((current) => [...current, ""])
  }

  const handleRemoveProjectPath = (index: number) => {
    setSelectedPaths((current) => current.filter((_, pathIndex) => pathIndex !== index))
  }

  const handleSelectOutputPath = async () => {
    try {
      const path = await selectDirectory("选择输出目录")
      if (path && config) {
        handleConfigChange({
          ...config,
          output: { ...config.output, dir: path, format: "markdown" },
        })
      }
    } catch (error) {
      showNotice("error", `选择输出目录失败：${String(error)}`)
    }
  }

  const handleScan = async () => {
    if (normalizedSelectedPaths.length === 0) {
      showNotice("error", "请先填写或选择至少一个扫描目录。")
      return
    }

    setLoading(true)
    clearNotice()

    try {
      const results = await Promise.all(normalizedSelectedPaths.map((path) => scanRepositories(path, config)))
      const repoMap = new Map<string, RepoInfo>()

      for (const reposInPath of results) {
        for (const repo of reposInPath) {
          repoMap.set(repo.path, repo)
        }
      }

      const nextRepos = Array.from(repoMap.values()).sort((left, right) => left.name.localeCompare(right.name))
      setRepos(nextRepos)
      setSelectedRepoPaths((current) => {
        const currentSet = new Set(current)
        const preserved = nextRepos.map((repo) => repo.path).filter((path) => currentSet.has(path))
        return preserved.length > 0 ? preserved : nextRepos.map((repo) => repo.path)
      })

      if (nextRepos.length === 0) {
        showNotice("error", "未找到 Git 仓库。")
      } else {
        showNotice("success", `扫描完成，已发现 ${nextRepos.length} 个仓库。`)
      }
    } catch (error) {
      showNotice("error", String(error))
    } finally {
      setLoading(false)
      setScanProgress(null)
    }
  }

  const handleGenerateReport = async () => {
    if (reportKind === "monthly") {
      showNotice("info", "月报能力正在规划中，当前版本暂不支持生成。")
      return
    }

    const activeRepos = repos.filter((repo) => selectedRepoPaths.includes(repo.path))
    if (activeRepos.length === 0) {
      showNotice("error", "请至少选中一个仓库后再生成报告。")
      return
    }

    setLoading(true)
    clearNotice()

    try {
      const request: GenerateReportRequest = {
        kind: reportKind,
        paths: activeRepos.map((repo) => repo.path),
        date,
        weekOffset,
        monthOffset,
        config: config
          ? ensureLlmProfiles({
              ...config,
              output: {
                ...config.output,
                format: "markdown",
              },
            })
          : null,
      }

      const result = await generateReport(request)
      const content = await readMarkdownFile(result)
      setOutputPath(result)
      setReportContent(content)
      setActiveTab("report")
      showNotice(
        "success",
        reportKind === "daily" ? "日报生成成功，右侧已展示 Markdown 报告。" : "周报生成成功，右侧已展示 Markdown 报告。",
      )
    } catch (error) {
      showNotice("error", String(error))
    } finally {
      setLoading(false)
    }
  }

  const handleToggleRepo = (path: string) => {
    setSelectedRepoPaths((current) =>
      current.includes(path) ? current.filter((item) => item !== path) : [...current, path],
    )
  }

  const handleSelectAllRepos = () => {
    setSelectedRepoPaths(repos.map((repo) => repo.path))
  }

  const handleClearRepoSelection = () => {
    setSelectedRepoPaths([])
  }

  useEffect(() => {
    if (!hasHydratedRoots.current) return
    void saveSelectedRepoPaths(selectedRepoPaths)
  }, [selectedRepoPaths])

  const handleSelectLlmProfile = (profileId: string) => {
    if (!config) return
    setConfig(setActiveProfile(config, profileId))
  }

  const handleRemoveLlmProfile = (profileId: string) => {
    if (!config) return

    const normalized = ensureLlmProfiles(config)
    const profiles = normalized.llm_profiles || []
    if (profiles.length <= 1) return

    const nextProfiles = profiles.filter((profile) => profile.id !== profileId)
    const nextActiveId =
      normalized.active_llm_profile_id === profileId ? nextProfiles[0]?.id : normalized.active_llm_profile_id

    setConfig(
      ensureLlmProfiles({
        ...normalized,
        llm_profiles: nextProfiles,
        active_llm_profile_id: nextActiveId,
      }),
    )
  }

  const handleRestoreDailyPrompt = () => {
    if (!config || !defaultPrompts) return

    setDailyPromptUndo(config.report.daily_prompt)
    handleConfigChange({
      ...config,
      report: {
        ...config.report,
        daily_prompt: defaultPrompts.dailyPrompt,
      },
    })
  }

  const handleUndoRestoreDailyPrompt = () => {
    if (!config || dailyPromptUndo === null) return

    handleConfigChange({
      ...config,
      report: {
        ...config.report,
        daily_prompt: dailyPromptUndo,
      },
    })
    setDailyPromptUndo(null)
  }

  const handleRestoreWeeklyPrompt = () => {
    if (!config || !defaultPrompts) return

    setWeeklyPromptUndo(config.report.weekly_prompt)
    handleConfigChange({
      ...config,
      report: {
        ...config.report,
        weekly_prompt: defaultPrompts.weeklyPrompt,
      },
    })
  }

  const handleUndoRestoreWeeklyPrompt = () => {
    if (!config || weeklyPromptUndo === null) return

    handleConfigChange({
      ...config,
      report: {
        ...config.report,
        weekly_prompt: weeklyPromptUndo,
      },
    })
    setWeeklyPromptUndo(null)
  }

  const handleSaveConfig = async () => {
    if (!config) return

    try {
      await persistConfig(
        buildConfigWithRoots(
          ensureLlmProfiles({
            ...config,
            output: {
              ...config.output,
              format: "markdown",
            },
          }),
          normalizedSelectedPaths,
        ),
        CONFIG_PATH,
      )
      setDailyPromptUndo(null)
      setWeeklyPromptUndo(null)
      showNotice("success", "配置已保存。")
    } catch (error) {
      showNotice("error", `保存配置失败：${String(error)}`)
    }
  }

  const handleTestConnection = async () => {
    if (!config) return

    setTestingConnection(true)
    setConnectionStatus("idle")
    setConnectionMessage("")

    try {
      await testLlmConnection(
        config.llm.provider,
        config.llm.model,
        config.llm.base_url || "",
        config.llm.api_key || "",
      )
      setConnectionStatus("success")
      setConnectionMessage("连接成功。")
    } catch (error) {
      setConnectionStatus("error")
      setConnectionMessage(String(error))
    } finally {
      setTestingConnection(false)
    }
  }

  const handleInferPromptFromExample = async () => {
    if (!config) return

    try {
      const path = await selectExampleFile("选择报告示例文件")
      if (!path) return

      setInferringPrompt(true)
      setPromptExamplePath(path)
      const prompts = await inferPromptFromExample(path, config)
      handleConfigChange({
        ...config,
        report: {
          ...config.report,
          daily_prompt: prompts.dailyPrompt,
          weekly_prompt: prompts.weeklyPrompt,
        },
      })
      setDailyPromptUndo(null)
      setWeeklyPromptUndo(null)
      showNotice("success", "示例分析完成，已生成日报与周报 Prompt 草稿。")
      setActiveTab("settings")
    } catch (error) {
      showNotice("error", `生成 Prompt 失败：${String(error)}`)
    } finally {
      setInferringPrompt(false)
    }
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      selectedPath={selectedPathSummary}
      repoCount={repos.length}
      notice={notice}
      onNoticeDismiss={clearNotice}
    >
      {activeTab === "report" ? (
        <ReportPage
          reportKind={reportKind}
          selectedPaths={selectedPaths}
          date={date}
          weekOffset={weekOffset}
          monthOffset={monthOffset}
          repos={repos}
          selectedRepoPaths={selectedRepoPaths}
          loading={loading}
          outputPath={outputPath}
          reportContent={reportContent}
          outputFormat="markdown"
          scanProgress={scanProgress}
          refreshingRepos={refreshingRepos}
          onReportKindChange={setReportKind}
          onBrowse={handleSelectProjectPath}
          onPathChange={handleProjectPathChange}
          onPathRemove={handleRemoveProjectPath}
          onPathAddEmpty={handleAddEmptyProjectPath}
          onDateChange={setDate}
          onWeekOffsetChange={setWeekOffset}
          onMonthOffsetChange={setMonthOffset}
          onScan={handleScan}
          onRefresh={handleRefreshRepos}
          onGenerate={handleGenerateReport}
          onToggleRepo={handleToggleRepo}
          onSelectAllRepos={handleSelectAllRepos}
          onClearRepoSelection={handleClearRepoSelection}
        />
      ) : null}

      {activeTab === "logs" ? (
        <LogsPage
          logs={logs}
          logFiles={logFiles}
          selectedLogDate={selectedLogDate}
          onLogFilesChange={setLogFiles}
          onLogsChange={setLogs}
          onSelectedLogDateChange={setSelectedLogDate}
        />
      ) : null}

      {activeTab === "settings" ? (
        <SettingsPage
          config={config}
          testingConnection={testingConnection}
          connectionStatus={connectionStatus}
          connectionMessage={connectionMessage}
          inferringPrompt={inferringPrompt}
          promptExamplePath={promptExamplePath}
          showUndoDailyPrompt={dailyPromptUndo !== null}
          showUndoWeeklyPrompt={weeklyPromptUndo !== null}
          onConfigChange={handleConfigChange}
          onSelectLlmProfile={handleSelectLlmProfile}
          onRemoveLlmProfile={handleRemoveLlmProfile}
          onRestoreDailyPrompt={handleRestoreDailyPrompt}
          onUndoRestoreDailyPrompt={handleUndoRestoreDailyPrompt}
          onRestoreWeeklyPrompt={handleRestoreWeeklyPrompt}
          onUndoRestoreWeeklyPrompt={handleUndoRestoreWeeklyPrompt}
          onTestConnection={handleTestConnection}
          onSave={handleSaveConfig}
          onBrowseOutput={handleSelectOutputPath}
          onInferPromptFromExample={handleInferPromptFromExample}
        />
      ) : null}
    </AppShell>
  )
}

export default App
