import { invoke } from "@tauri-apps/api/core"
import { open } from "@tauri-apps/plugin-dialog"

import type { Config, DefaultReportPrompts, GenerateReportRequest, LogFileInfo, RepoInfo } from "@/types/app"

export interface ScanProgress {
  found: number
  total_scanned: number
  current_path: string
}

export async function selectDirectory(title: string) {
  const selected = await open({
    directory: true,
    multiple: false,
    title,
  })

  return selected ? String(selected) : ""
}

export async function selectExampleFile(title: string) {
  const selected = await open({
    directory: false,
    multiple: false,
    title,
    filters: [
      {
        name: "Report Examples",
        extensions: ["md", "txt"],
      },
    ],
  })

  return selected ? String(selected) : ""
}

export async function scanRepositories(path: string, config?: Config | null, useCache?: boolean) {
  return invoke<RepoInfo[]>("scan_repositories", { path, config, useCache })
}

export async function refreshRepositories(path: string, config?: Config | null) {
  return invoke<RepoInfo[]>("refresh_repositories", { path, config })
}

export async function getSelectedRepoPaths() {
  return invoke<string[]>("get_selected_repo_paths")
}

export async function saveSelectedRepoPaths(paths: string[]) {
  return invoke("save_selected_repo_paths", { paths })
}

export async function generateReport(request: GenerateReportRequest) {
  return invoke<string>("generate_report_cmd", { request })
}

export async function fetchConfig() {
  return invoke<Config>("get_config")
}

export async function fetchDefaultReportPrompts() {
  return invoke<DefaultReportPrompts>("get_default_report_prompts")
}

export async function persistConfig(config: Config, path: string) {
  return invoke("save_config", { config, path })
}

export async function testLlmConnection(
  provider: string,
  model: string,
  baseUrl: string,
  apiKey: string,
) {
  return invoke<string>("test_llm_connection", {
    provider,
    model,
    baseUrl,
    apiKey,
  })
}

export async function fetchLogFiles() {
  return invoke<LogFileInfo[]>("list_log_files")
}

export async function fetchLogsByDate(date: string) {
  return invoke<string[]>("get_logs_by_date", { date })
}

export async function readMarkdownFile(path: string) {
  return invoke<string>("read_report_markdown", { path })
}

export async function inferPromptFromExample(path: string, config?: Config | null) {
  return invoke<DefaultReportPrompts>("infer_report_prompt_from_file", { path, config })
}
