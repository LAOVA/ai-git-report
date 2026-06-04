use crate::app_log;
use crate::prompt_templates::{render_daily_prompt, render_weekly_prompt};
use crate::types::{DailyGroup, DailyReport, DailyReportConfig, LLMConfig, WeeklyReport, WeeklyReportConfig};
use log;
use reqwest;
use serde_json::json;
use std::collections::{HashMap, HashSet};

fn normalize_base_url(base_url: &str) -> &str {
    base_url.trim().trim_end_matches('/')
}

fn log_multiline_block(title: &str, content: &str) {
    app_log::log_info(&format!("{} START", title), None);
    if content.is_empty() {
        app_log::log_info(&format!("{} | <empty>", title), None);
    } else {
        for line in content.lines() {
            app_log::log_info(&format!("{} | {}", title, line), None);
        }
    }
    app_log::log_info(&format!("{} END", title), None);
}

pub async fn test_llm(prompt: &str, config: &LLMConfig) -> Result<String, String> {
    call_llm(prompt, config).await
}

pub async fn generate_daily_report(
    daily_group: &DailyGroup,
    config: &LLMConfig,
    report_config: &DailyReportConfig,
    prompt_bundle: Option<&str>,
) -> Result<DailyReport, String> {
    let prompt = build_daily_prompt(daily_group, report_config, prompt_bundle);
    let response_text = call_llm(&prompt, config).await?;
    parse_daily_report(&response_text, daily_group, report_config)
}

pub async fn generate_weekly_report(
    daily_reports: &[DailyReport],
    week_start: &str,
    week_end: &str,
    week_number: u32,
    config: &LLMConfig,
    report_config: &WeeklyReportConfig,
    prompt_bundle: Option<&str>,
) -> Result<WeeklyReport, String> {
    let prompt = build_weekly_prompt(daily_reports, week_start, week_end, week_number, report_config, prompt_bundle);
    let response_text = call_llm(&prompt, config).await?;
    parse_weekly_report(&response_text, week_start, week_end, week_number, daily_reports, report_config)
}

pub async fn infer_prompt_rules_from_example(
    example_name: &str,
    example_content: &str,
    config: &LLMConfig,
) -> Result<(String, String), String> {
    let normalized_content = truncate_for_prompt(example_content, 20_000);
    let prompt = format!(
        r#"你是一名资深报告提示词设计师。用户会提供一份报告示例，请你基于这份示例直接生成两套完整可用的新 Prompt：
1. 一套“日报 Prompt”
2. 一套“周报 Prompt”

要求：
1. 输出必须是合法 JSON，对象结构固定为：
{{
  "dailyPrompt": "...",
  "weeklyPrompt": "..."
}}
2. `dailyPrompt` 和 `weeklyPrompt` 必须是完整 Prompt，不要输出“附加规则”、不要依赖已有默认模板、不要写“请将以下规则插入原 Prompt”之类说明。
3. 生成的 Prompt 要尽量继承示例的风格、结构、语气、章节组织、粒度和输出约束。
4. 日报 Prompt 必须使用这些占位符中的合适子集：{{日期}} {{统计信息}} {{提交记录}}
5. 周报 Prompt 必须使用这些占位符中的合适子集：{{周次}} {{周的日期范围}} {{日报汇总}}
6. 输出目标默认为 Markdown 报告，不要生成 HTML 模板，不要要求输出 HTML。
7. 如果示例信息不足，也要补齐成一套完整、专业、克制、适合工程团队同步的 Prompt。
8. 不要输出解释、注释、Markdown 代码块，只返回 JSON。

示例文件名：{example_name}

示例内容：
{example_content}"#,
        example_name = example_name,
        example_content = normalized_content
    );

    let response = call_llm(&prompt, config).await?;
    parse_inferred_prompts(&response)
}

fn parse_inferred_prompts(response: &str) -> Result<(String, String), String> {
    let trimmed = response.trim();
    let normalized = trimmed
        .strip_prefix("```json")
        .or_else(|| trimmed.strip_prefix("```"))
        .map(|value| value.trim())
        .and_then(|value| value.strip_suffix("```"))
        .map(str::trim)
        .unwrap_or(trimmed);

    let parsed: serde_json::Value =
        serde_json::from_str(normalized).map_err(|e| format!("Failed to parse inferred prompts JSON: {}", e))?;

    let daily_prompt = parsed
        .get("dailyPrompt")
        .and_then(|value| value.as_str())
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "Missing dailyPrompt in inferred prompt result".to_string())?;

    let weekly_prompt = parsed
        .get("weeklyPrompt")
        .and_then(|value| value.as_str())
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "Missing weeklyPrompt in inferred prompt result".to_string())?;

    Ok((daily_prompt.to_string(), weekly_prompt.to_string()))
}

async fn call_llm(prompt: &str, config: &LLMConfig) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    log::info!(
        "LLM Request | Provider: {}, Model: {}, BaseURL: {:?}, Temp: {}",
        config.provider,
        config.model,
        config.base_url,
        config.temperature
    );
    let request_meta = format!(
        "Provider: {}, Model: {}, BaseURL: {:?}, Temp: {}",
        config.provider, config.model, config.base_url, config.temperature
    );
    app_log::log_info("LLM Request Meta", Some(&request_meta));
    log_multiline_block("LLM Request", prompt);

    let response_text = match config.provider.as_str() {
        "ollama" => call_ollama(&client, prompt, config).await,
        _ => call_openai_compatible(&client, prompt, config).await,
    }?;

    log_multiline_block("LLM Response", &response_text);
    Ok(response_text)
}

async fn call_ollama(client: &reqwest::Client, prompt: &str, config: &LLMConfig) -> Result<String, String> {
    let base_url = normalize_base_url(config.base_url.as_deref().unwrap_or("http://localhost:11434"));
    let model = &config.model;

    let payload = json!({
        "model": model,
        "prompt": prompt,
        "stream": false,
        "options": {
            "temperature": config.temperature,
        }
    });

    let url = format!("{}/api/generate", base_url);
    log::info!("Calling Ollama: {} with model {}", url, model);

    let response = client
        .post(&url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| {
            log::error!("LLM request failed: {}", e);
            format!("LLM request failed: {}. Is Ollama running?", e)
        })?;

    if !response.status().is_success() {
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        log::error!("LLM returned error status {}: {}", status, text);
        return Err(format!("LLM error ({}): {}", status, text));
    }

    let result: serde_json::Value = response.json().await.map_err(|e| {
        log::error!("Failed to parse LLM response: {}", e);
        format!("Failed to parse LLM response: {}", e)
    })?;

    log::debug!("LLM response: {:?}", result);

    if let Some(text) = result.get("response").and_then(|v| v.as_str()) {
        if !text.is_empty() {
            return Ok(text.to_string());
        }
    }

    log::warn!("Unexpected LLM response format: {:?}", result);
    Err("No response from LLM".to_string())
}

async fn call_openai_compatible(client: &reqwest::Client, prompt: &str, config: &LLMConfig) -> Result<String, String> {
    let base_url = normalize_base_url(config.base_url.as_deref().unwrap_or("https://api.openai.com/v1"));
    let model = &config.model;

    let url = format!("{}/chat/completions", base_url);
    log::info!("Calling OpenAI compatible API: {} with model {}", url, model);

    let payload = json!({
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": prompt
            }
        ],
        "temperature": config.temperature,
    });

    let mut request = client.post(&url).json(&payload);

    if let Some(api_key) = &config.api_key {
        request = request.header("Authorization", format!("Bearer {}", api_key));
    }

    let response = request.send().await.map_err(|e| {
        log::error!("LLM request failed: {}", e);
        format!("LLM request failed: {}", e)
    })?;

    if !response.status().is_success() {
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        log::error!("LLM returned error status {}: {}", status, text);
        return Err(format!("LLM error ({}): {}", status, text));
    }

    let result: serde_json::Value = response.json().await.map_err(|e| {
        log::error!("Failed to parse LLM response: {}", e);
        format!("Failed to parse LLM response: {}", e)
    })?;

    log::debug!("LLM response: {:?}", result);

    if let Some(choices_val) = result.get("choices") {
        if let Some(choices) = choices_val.as_array() {
            if let Some(first) = choices.first() {
                if let Some(message) = first.get("message") {
                    if let Some(content) = message.get("content").and_then(|v| v.as_str()) {
                        if !content.is_empty() {
                            return Ok(content.to_string());
                        }
                    }
                }
            }
        }
    }

    log::warn!("Unexpected LLM response format: {:?}", result);
    Err("No response from LLM".to_string())
}

fn build_daily_prompt(
    group: &DailyGroup,
    report_config: &DailyReportConfig,
    prompt_bundle: Option<&str>,
) -> String {
    let commits_str = build_structured_daily_context(group, report_config);

    let stats_block = if report_config.include_stats {
        format!(
            "\n\n## 提交统计:\n- 总提交数: {}\n- 新增行数: {}\n- 删除行数: {}",
            group.commits.len(),
            group.total_insertions,
            group.total_deletions
        )
    } else {
        String::new()
    };

    let template = prompt_bundle
        .filter(|value| !value.trim().is_empty())
        .map(ToOwned::to_owned)
        .unwrap_or_else(crate::prompt_templates::default_daily_prompt_template);
    render_daily_prompt(&template, &group.date, &stats_block, &commits_str)
}

fn build_weekly_prompt(
    daily_reports: &[DailyReport],
    week_start: &str,
    week_end: &str,
    week_number: u32,
    report_config: &WeeklyReportConfig,
    prompt_bundle: Option<&str>,
) -> String {
    let daily_str = build_structured_weekly_context(daily_reports, report_config);

    let template = prompt_bundle
        .filter(|value| !value.trim().is_empty())
        .map(ToOwned::to_owned)
        .unwrap_or_else(crate::prompt_templates::default_weekly_prompt_template);
    render_weekly_prompt(&template, week_number, week_start, week_end, &daily_str)
}

fn build_structured_daily_context(group: &DailyGroup, report_config: &DailyReportConfig) -> String {
    let mut projects: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.repo_name.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    projects.sort();
    let mut branches: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.branch.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let mut branches: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.branch.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let mut branches: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.branch.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let mut project_groups = projects
        .iter()
        .map(|project| {
            let mut branch_groups = branches_for_project(&group.commits, project)
                .into_iter()
                .map(|branch| {
                    let commit_lines = group
                        .commits
                        .iter()
                        .filter(|commit| &commit.repo_name == project && commit.branch == branch)
                        .map(|commit| format_commit_context_line(commit, report_config))
                        .collect::<Vec<_>>()
                        .join("\n");

                    format!("### 分支: {}\n{}", branch, commit_lines)
                })
                .collect::<Vec<_>>();
            branch_groups.sort();

            format!("## 项目: {}\n{}", project, branch_groups.join("\n\n"))
        })
        .collect::<Vec<_>>();
    project_groups.sort();

    [
        format!("项目信息: {}", projects.join(", ")),
        format!("分支信息: {}", branches.join(", ")),
        "以下按“项目 -> 分支 -> 提交”组织 Git 上下文：".to_string(),
        project_groups.join("\n\n"),
    ]
    .into_iter()
    .filter(|value| !value.trim().is_empty())
    .collect::<Vec<_>>()
    .join("\n\n")
}

fn build_structured_weekly_context(daily_reports: &[DailyReport], report_config: &WeeklyReportConfig) -> String {
    let mut projects: Vec<String> = daily_reports
        .iter()
        .flat_map(|report| report.projects.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    projects.sort();

    let mut branches: Vec<String> = daily_reports
        .iter()
        .flat_map(|report| report.branches.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let daily_blocks = daily_reports
        .iter()
        .map(|report| {
            let project_blocks = report
                .projects
                .iter()
                .map(|project| {
                    let related_branches = if report.branches.is_empty() {
                        "未知分支".to_string()
                    } else {
                        report.branches.join(", ")
                    };
                    let diff_block = if report_config.include_diff && !report.diff_highlights.is_empty() {
                        format!("\n- 代码变更: {}", report.diff_highlights.join("；"))
                    } else {
                        String::new()
                    };

                    format!(
                        "### 项目: {}\n- 分支: {}\n- 当日总结: {}\n- 涉及模块: {}{}",
                        project,
                        related_branches,
                        report.summary,
                        report.modules.join(", "),
                        diff_block
                    )
                })
                .collect::<Vec<_>>()
                .join("\n\n");

            format!("## 日期: {}\n{}", report.date, project_blocks)
        })
        .collect::<Vec<_>>()
        .join("\n\n");

    [
        format!("本周涉及项目: {}", projects.join(", ")),
        format!("本周涉及分支: {}", branches.join(", ")),
        "以下按“日期 -> 项目 -> 分支 -> 摘要”组织周报上下文：".to_string(),
        daily_blocks,
    ]
    .into_iter()
    .filter(|value| !value.trim().is_empty())
    .collect::<Vec<_>>()
    .join("\n\n")
}

fn branches_for_project(commits: &[crate::types::Commit], project: &str) -> Vec<String> {
    let mut branches = commits
        .iter()
        .filter(|commit| commit.repo_name == project)
        .map(|commit| commit.branch.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect::<Vec<_>>();
    branches.sort();
    branches
}

fn format_commit_context_line(commit: &crate::types::Commit, report_config: &DailyReportConfig) -> String {
    let mut parts = vec![format!(
        "- [{}] author={} | message={}",
        commit.short_hash, commit.author, commit.message
    )];

    if report_config.include_stats {
        parts.push(format!("+{}/-{}", commit.insertions, commit.deletions));
    }

    if report_config.include_diff {
        let files = commit.files_changed.iter().take(5).cloned().collect::<Vec<_>>().join(", ");
        if !files.is_empty() {
            parts.push(format!("files: {}", files));
        }
        if let Some(diff_summary) = &commit.diff_summary {
            parts.push(format!("diff:\n{}", diff_summary));
        }
    }

    parts.join(" | ")
}

fn parse_daily_report(
    text: &str,
    group: &DailyGroup,
    report_config: &DailyReportConfig,
) -> Result<DailyReport, String> {
    let lines: Vec<&str> = text.lines().map(|line| line.trim()).collect();

    let mut summary = String::new();
    let mut modules = Vec::new();
    let mut code_quality = String::new();
    let mut next_plan = String::new();
    let mut current_section = String::new();

    for line in &lines {
        if line.starts_with("###") || line.starts_with("##") {
            current_section = line.to_lowercase();
        } else if section_contains(&current_section, &["总结"]) {
            if !line.is_empty() && !line.starts_with('#') {
                summary.push_str(line);
                summary.push(' ');
            }
        } else if section_contains(&current_section, &["模块", "问题"]) {
            if line.starts_with('-') || line.starts_with('*') || line.starts_with("1.") {
                let item = line.trim_start_matches(|c| char::is_numeric(c) || c == '.' || c == '-' || c == '*').trim();
                if !item.is_empty() {
                    modules.push(item.to_string());
                }
            }
        } else if section_contains(&current_section, &["质量"]) {
            if !line.is_empty() && !line.starts_with('#') {
                code_quality.push_str(line);
                code_quality.push(' ');
            }
        } else if section_contains(&current_section, &["计划"]) {
            if !line.is_empty() && !line.starts_with('#') {
                next_plan.push_str(line);
                next_plan.push(' ');
            }
        }
    }

    if summary.is_empty() {
        summary = lines.iter().take(3).cloned().collect::<Vec<_>>().join(" ");
        summary.truncate(500);
    }

    let mut projects: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.repo_name.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    projects.sort();
    let mut branches: Vec<String> = group
        .commits
        .iter()
        .map(|commit| commit.branch.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let mut modules = if modules.is_empty() {
        extract_modules_from_commits(group)
    } else {
        dedupe_preserve_order(modules)
    };
    if modules.len() > 10 {
        modules.truncate(10);
    }

    let diff_highlights = if report_config.include_diff {
        group
            .commits
            .iter()
            .filter_map(|commit| commit.diff_summary.as_ref())
            .flat_map(|summary| summary.lines().map(|line| line.to_string()).collect::<Vec<_>>())
            .take(20)
            .collect()
    } else {
        Vec::new()
    };

    Ok(DailyReport {
        date: group.date.clone(),
        raw_output: text.trim().to_string(),
        projects,
        branches,
        total_commits: group.commits.len(),
        total_insertions: group.total_insertions,
        total_deletions: group.total_deletions,
        summary: summary.trim().to_string(),
        modules,
        issues: Vec::new(),
        code_quality: code_quality.trim().to_string(),
        next_plan: next_plan.trim().to_string(),
        diff_highlights,
        include_stats: report_config.include_stats,
        include_diff: report_config.include_diff,
    })
}

fn parse_weekly_report(
    text: &str,
    week_start: &str,
    week_end: &str,
    week_number: u32,
    daily_reports: &[DailyReport],
    report_config: &WeeklyReportConfig,
) -> Result<WeeklyReport, String> {
    let lines: Vec<&str> = text.lines().map(|line| line.trim()).collect();

    let mut week_summary = String::new();
    let mut next_week_plan = String::new();
    let mut current_section = String::new();

    for line in &lines {
        if line.starts_with("##") {
            current_section = line.to_lowercase();
        } else if section_contains(&current_section, &["总结", "本周"]) {
            if !line.is_empty() && !line.starts_with('#') {
                week_summary.push_str(line);
                week_summary.push(' ');
            }
        } else if section_contains(&current_section, &["计划", "下周"]) {
            if !line.is_empty() && !line.starts_with('#') {
                next_week_plan.push_str(line);
                next_week_plan.push(' ');
            }
        }
    }

    if week_summary.is_empty() {
        week_summary = lines.iter().take(5).cloned().collect::<Vec<_>>().join(" ");
        week_summary.truncate(800);
    }
    if next_week_plan.is_empty() {
        next_week_plan = lines.iter().rev().take(5).cloned().collect::<Vec<_>>().join(" ");
        next_week_plan.truncate(500);
    }

    let total_commits: usize = daily_reports.iter().map(|report| report.total_commits).sum();
    let total_insertions: i32 = daily_reports.iter().map(|report| report.total_insertions).sum();
    let total_deletions: i32 = daily_reports.iter().map(|report| report.total_deletions).sum();
    let mut projects: Vec<String> = daily_reports
        .iter()
        .flat_map(|report| report.projects.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    projects.sort();
    let mut branches: Vec<String> = daily_reports
        .iter()
        .flat_map(|report| report.branches.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    branches.sort();

    let mut module_counts: HashMap<String, usize> = HashMap::new();
    for report in daily_reports {
        for module in &report.modules {
            *module_counts.entry(module.clone()).or_insert(0) += 1;
        }
    }

    let mut top_modules: Vec<String> = module_counts.into_iter().map(|(module, _)| module).collect();
    top_modules.sort();
    top_modules.truncate(10);

    Ok(WeeklyReport {
        week_start: week_start.to_string(),
        week_end: week_end.to_string(),
        week_number,
        raw_output: text.trim().to_string(),
        week_summary: week_summary.trim().to_string(),
        daily_reports: daily_reports.to_vec(),
        stats: crate::types::WeekStats {
            total_commits,
            projects,
            branches,
            top_modules,
            total_insertions,
            total_deletions,
        },
        next_week_plan: next_week_plan.trim().to_string(),
        include_diff: report_config.include_diff,
    })
}

fn extract_modules_from_commits(group: &DailyGroup) -> Vec<String> {
    let mut module_set: HashSet<String> = HashSet::new();

    for commit in &group.commits {
        for file in commit.files_changed.iter().take(3) {
            if let Some(module) = file.split('/').next() {
                module_set.insert(module.to_string());
            }
        }
    }

    module_set.into_iter().take(10).collect()
}

fn dedupe_preserve_order(items: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut result = Vec::new();

    for item in items {
        let normalized = item.trim().to_string();
        if !normalized.is_empty() && seen.insert(normalized.clone()) {
            result.push(normalized);
        }
    }

    result
}

fn section_contains(section: &str, keywords: &[&str]) -> bool {
    keywords.iter().any(|keyword| section.contains(keyword))
}

fn truncate_for_prompt(content: &str, max_chars: usize) -> String {
    let trimmed = content.trim();
    if trimmed.chars().count() <= max_chars {
        return trimmed.to_string();
    }

    trimmed.chars().take(max_chars).collect::<String>()
}
