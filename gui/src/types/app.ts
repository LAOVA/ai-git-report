export interface RepoInfo {
  path: string
  name: string
  branches: string[]
  current_branch: string
}

export interface LogFileInfo {
  date: string
  path: string
}

export interface Config {
  projects: { name: string; path: string }[]
  git: {
    scan: {
      roots: string[]
      excludes: string[]
      max_depth: number
    }
    extract: {
      max_count: number
      exclude_merges: boolean
    }
  }
  llm: {
    provider: string
    model: string
    base_url?: string
    api_key?: string
    temperature: number
  }
  llm_profiles?: LlmProfile[]
  active_llm_profile_id?: string
  output: {
    dir: string
    format: ReportOutputFormat
  }
  report: {
    daily: {
      include_diff: boolean
      include_stats: boolean
    }
    weekly: {
      include_diff: boolean
    }
    daily_prompt: string
    weekly_prompt: string
  }
}

export type AppTab = "report" | "settings" | "logs"

export type ReportKind = "daily" | "weekly" | "monthly"

export type ReportOutputFormat = "markdown"

export interface DefaultReportPrompts {
  dailyPrompt: string
  weeklyPrompt: string
}

export interface GenerateReportRequest {
  kind: ReportKind
  paths: string[]
  date?: string
  weekOffset?: number
  monthOffset?: number
  config: Config | null
}

export type NoticeTone = "error" | "success" | "info"

export interface NoticeState {
  id: number
  tone: NoticeTone
  message: string
}

export interface LlmProviderOption {
  name: string
  baseUrl: string
  models: string[]
  requiresApiKey: boolean
}

export interface LlmProfile {
  id: string
  name: string
  group: string
  provider: string
  model: string
  base_url?: string
  api_key?: string
  temperature: number
}
