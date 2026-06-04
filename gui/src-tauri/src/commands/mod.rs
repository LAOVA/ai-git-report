use crate::app_log;
use gitdiary_lib::cache::{get_cached_repos, get_selected_paths, merge_repos_with_cache};
use chrono::{Datelike, Utc};
use gitdiary_lib::aggregator::{
    aggregate_by_day, aggregate_by_week, build_weekly_stats, get_week_end_date, get_week_start_date,
};
use gitdiary_lib::config::{get_default_config_yaml, load_config, normalize_config, save_config as persist_yaml_config};
use gitdiary_lib::extractor::extract_from_repos;
use gitdiary_lib::output::{write_daily_report, write_weekly_report};
use gitdiary_lib::prompt_templates::{
    default_daily_prompt_template, default_weekly_prompt_template,
};
use gitdiary_lib::scanner::find_git_repos;
use gitdiary_lib::types::{
    Commit, Config, DailyReportConfig, DefaultReportPrompts, ExtractOptions, GenerateReportKind,
    GenerateReportRequest, LLMConfig, RepoInfo, ScanOptions, WeeklyReportConfig,
};
use gitdiary_lib::{generate_daily_report, generate_weekly_report, infer_prompt_rules_from_example};
use std::path::{Path, PathBuf};
use tauri::Window;

fn add_log(msg: &str) {
    app_log::log_info(msg, None);
}

fn add_progress_log(stage: &str, detail: impl AsRef<str>) {
    add_log(&format!("[{}] {}", stage, detail.as_ref()));
}

#[tauri::command]
pub async fn scan_repositories(path: String, config: Option<Config>, use_cache: Option<bool>) -> Result<Vec<RepoInfo>, String> {
    let use_cache = use_cache.unwrap_or(true);
    add_log(&format!("Scanning: {} (cache={})", path, use_cache));

    if use_cache {
        let cached = get_cached_repos(&path);
        if !cached.is_empty() {
            add_log(&format!("Loaded {} repositories from cache", cached.len()));
            return Ok(cached);
        }
    }

    let options = if let Some(config) = config {
        build_scan_options(&config, std::slice::from_ref(&path))
    } else {
        ScanOptions::default()
    };
    let repos = find_git_repos(&path, &options);

    if !repos.is_empty() {
        merge_repos_with_cache(&path, repos.clone());
    }

    add_log(&format!("Found {} repositories", repos.len()));
    Ok(repos)
}

#[tauri::command]
pub async fn refresh_repositories(path: String, config: Option<Config>) -> Result<Vec<RepoInfo>, String> {
    add_log(&format!("Refreshing: {}", path));
    let options = if let Some(config) = config {
        build_scan_options(&config, std::slice::from_ref(&path))
    } else {
        ScanOptions::default()
    };
    let repos = find_git_repos(&path, &options);
    merge_repos_with_cache(&path, repos.clone());
    add_log(&format!("Refreshed {} repositories", repos.len()));
    Ok(repos)
}

#[tauri::command]
pub fn get_selected_repo_paths() -> Vec<String> {
    get_selected_paths()
}

#[tauri::command]
pub async fn save_selected_repo_paths(paths: Vec<String>) -> Result<(), String> {
    gitdiary_lib::cache::save_selected_paths(paths)
}

#[tauri::command]
pub async fn generate_report_cmd(request: GenerateReportRequest) -> Result<String, String> {
    match request.kind {
        GenerateReportKind::Daily => {
            let date = request.date.ok_or_else(|| "Missing required field: date".to_string())?;
            generate_daily_report_cmd(request.paths, date, request.config).await
        }
        GenerateReportKind::Weekly => {
            let week_offset = request
                .week_offset
                .ok_or_else(|| "Missing required field: weekOffset".to_string())?;
            generate_weekly_report_cmd(request.paths, week_offset, request.config).await
        }
        GenerateReportKind::Monthly => Err("Monthly reports are not implemented yet".to_string()),
    }
}

#[tauri::command]
pub async fn generate_daily_report_cmd(
    paths: Vec<String>,
    date: String,
    config: Option<Config>,
) -> Result<String, String> {
    add_log("Starting daily report generation...");
    add_progress_log("日报", format!("目标日期: {}", date));
    let config = resolve_runtime_config(config)?;

    let report_config = shared_daily_report_config(&config);
    let scan_options = build_scan_options(&config, &paths);
    let all_repos = collect_repositories(&paths, &scan_options, "日报")?;
    let commits = extract_commits_for_report(
        &all_repos,
        build_extract_options(&config, report_config.include_diff),
        "日报",
    );

    let daily_groups = aggregate_by_day(commits);
    add_progress_log("日报", format!("已按日期聚合，共 {} 天有提交", daily_groups.len()));
    let today_group = daily_groups
        .into_iter()
        .find(|group| group.date == date)
        .ok_or_else(|| {
            add_log("No commits for specified date");
            add_progress_log("日报", format!("未找到 {} 的提交记录", date));
            "No commits found for the specified date".to_string()
        })?;

    add_progress_log(
        "日报",
        format!("开始生成 {} 的日报，提交数 {}", today_group.date, today_group.commits.len()),
    );
    add_log("Calling LLM...");
    let daily_report = generate_daily_report(
        &today_group,
        &config.llm,
        &report_config,
        Some(config.report.daily_prompt.as_str()),
    )
    .await?;
    add_log("LLM response received");
    add_progress_log("日报", "LLM 已返回日报内容");

    let output_dir = Path::new(&config.output.dir);
    add_progress_log("日报", format!("开始写入报告文件到 {}", output_dir.display()));
    let filepath = write_daily_report(&daily_report, output_dir)?;
    add_progress_log("日报", format!("日报生成完成: {}", filepath));

    Ok(filepath)
}

#[tauri::command]
pub async fn generate_weekly_report_cmd(
    paths: Vec<String>,
    week_offset: i32,
    config: Option<Config>,
) -> Result<String, String> {
    add_log("Starting weekly report generation...");
    add_progress_log("周报", format!("周偏移 {}", week_offset));
    let config = resolve_runtime_config(config)?;

    let daily_report_config = shared_daily_report_config(&config);
    let weekly_report_config = shared_weekly_report_config(&config);
    let scan_options = build_scan_options(&config, &paths);
    let all_repos = collect_repositories(&paths, &scan_options, "周报")?;

    let now = Utc::now().date_naive();
    let week_start = get_week_start_date(now, week_offset);
    let week_end = get_week_end_date(week_start);
    add_log(&format!("Week: {} to {}", week_start, week_end));
    add_progress_log("周报", format!("统计周期: {} ~ {}", week_start, week_end));

    let mut extract_options = build_extract_options(&config, weekly_report_config.include_diff);
    extract_options.since = Some((week_start - chrono::Duration::days(7)).to_string());
    extract_options.until = Some(week_end.to_string());

    add_progress_log("周报", "开始提取周报所需的 Git 提交记录");
    let commits = extract_from_repos(&all_repos, &extract_options);
    add_progress_log("周报", format!("Git 提交提取完成，共 {} 条", commits.len()));

    let daily_groups = aggregate_by_day(commits);
    let week_groups = aggregate_by_week(daily_groups.clone(), week_offset);
    add_progress_log("周报", format!("已按日期聚合，共 {} 天有提交", daily_groups.len()));
    add_progress_log("周报", format!("目标周内共有 {} 天需要生成日报", week_groups.len()));

    if week_groups.is_empty() {
        add_progress_log("周报", "目标周内没有找到提交记录");
        return Err("No commits found for the specified week".to_string());
    }

    let mut daily_reports = Vec::new();
    let total_groups = week_groups.len();
    add_progress_log("周报", "开始逐日生成日报");
    for (index, group) in week_groups.iter().enumerate() {
        add_progress_log(
            "周报",
            format!(
                "日报生成进度 {}/{}: {}（{} 条提交）",
                index + 1,
                total_groups,
                group.date,
                group.commits.len()
            ),
        );

        match generate_daily_report(
            group,
            &config.llm,
            &daily_report_config,
            Some(config.report.daily_prompt.as_str()),
        )
        .await
        {
            Ok(report) => {
                daily_reports.push(report);
                add_progress_log(
                    "周报",
                    format!("{} 的日报已生成，累计成功 {}/{}", group.date, daily_reports.len(), total_groups),
                );
            }
            Err(error) => {
                log::warn!("Failed to generate daily report for {}: {}", group.date, error);
                add_progress_log("周报", format!("{} 的日报生成失败: {}", group.date, error));
            }
        }
    }

    let _stats = build_weekly_stats(&daily_groups, week_offset);
    let week_number = week_start.iso_week().week();
    add_progress_log("周报", format!("开始汇总周报内容"));

    let weekly_report = generate_weekly_report(
        &daily_reports,
        &week_start.to_string(),
        &week_end.to_string(),
        week_number,
        &config.llm,
        &weekly_report_config,
        Some(config.report.weekly_prompt.as_str()),
    )
    .await?;
    add_progress_log("周报", "周报内容生成完成");

    let output_dir = Path::new(&config.output.dir);
    add_progress_log("周报", format!("开始写入报告文件到 {}", output_dir.display()));
    let filepath = write_weekly_report(&weekly_report, output_dir)?;
    add_progress_log("周报", format!("周报生成完成: {}", filepath));

    Ok(filepath)
}

#[tauri::command]
pub async fn get_config() -> Result<Config, String> {
    load_config(None)
}

#[tauri::command]
pub fn get_default_report_prompts() -> DefaultReportPrompts {
    DefaultReportPrompts {
        daily_prompt: default_daily_prompt_template(),
        weekly_prompt: default_weekly_prompt_template(),
    }
}

#[tauri::command]
pub async fn save_config(config: Config, path: String) -> Result<(), String> {
    use std::fs;
    use std::path::Path;

    let config_path = Path::new(&path);
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    persist_yaml_config(&config, &path)
}

#[tauri::command]
pub fn get_default_config() -> String {
    get_default_config_yaml()
}

#[tauri::command]
pub fn read_report_markdown(path: String) -> Result<String, String> {
    let resolved_path = resolve_report_path(&path)?;
    std::fs::read_to_string(&resolved_path)
        .map_err(|e| format!("Failed to read report file {}: {}", resolved_path.display(), e))
}

#[tauri::command]
pub async fn infer_report_prompt_from_file(
    path: String,
    config: Option<Config>,
) -> Result<DefaultReportPrompts, String> {
    let resolved_path = resolve_report_path(&path)?;
    let extension = resolved_path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    if !matches!(extension.as_str(), "md" | "txt") {
        return Err("Only md and txt files are supported".to_string());
    }

    let normalized_content = std::fs::read_to_string(&resolved_path)
        .map_err(|e| format!("Failed to read example file {}: {}", resolved_path.display(), e))?;

    let active_config = resolve_runtime_config(config)?;
    add_progress_log("Prompt", format!("分析示例文件: {}", resolved_path.display()));

    let (daily_prompt, weekly_prompt) = infer_prompt_rules_from_example(
        resolved_path.file_name().and_then(|value| value.to_str()).unwrap_or("example"),
        &normalized_content,
        &active_config.llm,
    )
    .await?;

    add_progress_log("Prompt", "示例分析完成，已生成日报与周报 Prompt 建议");
    Ok(DefaultReportPrompts {
        daily_prompt,
        weekly_prompt,
    })
}

#[tauri::command]
pub fn minimize_window(window: Window) -> Result<(), String> {
    window
        .minimize()
        .map_err(|e| format!("Failed to minimize window: {}", e))
}

#[tauri::command]
pub fn close_window(window: Window) -> Result<(), String> {
    window
        .close()
        .map_err(|e| format!("Failed to close window: {}", e))
}

#[tauri::command]
pub fn start_drag_window(window: Window) -> Result<(), String> {
    window
        .start_dragging()
        .map_err(|e| format!("Failed to start dragging window: {}", e))
}

#[tauri::command]
pub async fn test_llm_connection(
    provider: String,
    model: String,
    base_url: String,
    api_key: String,
) -> Result<String, String> {
    let base_url_display = if base_url.is_empty() { "(default)".to_string() } else { base_url.clone() };
    add_log(&format!("Testing LLM | Provider: {}, Model: {}, BaseURL: {}", provider, model, base_url_display));

    let llm_config = LLMConfig {
        provider,
        model,
        base_url: if base_url.is_empty() { None } else { Some(base_url) },
        api_key: if api_key.is_empty() { None } else { Some(api_key) },
        temperature: 0.7,
    };

    let test_prompt = "Please respond with exactly one word: Hello";
    add_log(&format!("LLM Request:\n{}", test_prompt));

    let result = gitdiary_lib::reporter::test_llm(&test_prompt, &llm_config).await;

    match &result {
        Ok(response) => {
            add_log(&format!("LLM Response:\n{}", response));
            add_log("Connection test: SUCCESS");
        }
        Err(error) => {
            add_log(&format!("LLM Error:\n{}", error));
            add_log("Connection test: FAILED");
        }
    }

    result
}

fn build_scan_options(config: &Config, paths: &[String]) -> ScanOptions {
    ScanOptions {
        roots: paths.to_vec(),
        excludes: config.git.scan.excludes.clone(),
        exclude_repos: config.git.scan.exclude_repos.clone(),
        max_depth: config.git.scan.max_depth,
    }
}

fn resolve_runtime_config(config: Option<Config>) -> Result<Config, String> {
    match config {
        Some(cfg) => Ok(normalize_config(cfg)),
        None => load_config(None),
    }
}

fn collect_repositories(paths: &[String], scan_options: &ScanOptions, stage: &str) -> Result<Vec<RepoInfo>, String> {
    let mut all_repos = Vec::new();
    add_progress_log(stage, format!("开始扫描 {} 个路径", paths.len()));

    for path in paths {
        add_progress_log(stage, format!("扫描仓库目录: {}", path));
        let repos = find_git_repos(path, scan_options);
        add_progress_log(stage, format!("目录 {} 发现 {} 个仓库", path, repos.len()));
        all_repos.extend(repos);
    }

    if all_repos.is_empty() {
        add_log("No repositories found");
        return Err("No git repositories found".to_string());
    }

    add_log(&format!("Found {} repositories", all_repos.len()));
    add_progress_log(stage, format!("仓库扫描完成，共 {} 个仓库", all_repos.len()));

    Ok(all_repos)
}

fn extract_commits_for_report(all_repos: &[RepoInfo], extract_options: ExtractOptions, stage: &str) -> Vec<Commit> {
    add_progress_log(stage, "开始提取 Git 提交记录");
    let commits = extract_from_repos(all_repos, &extract_options);
    add_log(&format!("Extracted {} commits", commits.len()));
    add_progress_log(stage, format!("Git 提交提取完成，共 {} 条", commits.len()));
    commits
}

fn build_extract_options(config: &Config, include_diff: bool) -> ExtractOptions {
    let mut options = config.git.extract.clone();
    options.include_diff = include_diff;
    options
}

fn shared_daily_report_config(config: &Config) -> DailyReportConfig {
    DailyReportConfig {
        include_diff: config.report.daily.include_diff || config.report.weekly.include_diff,
        include_stats: config.report.daily.include_stats,
    }
}

fn shared_weekly_report_config(config: &Config) -> WeeklyReportConfig {
    WeeklyReportConfig {
        include_diff: config.report.daily.include_diff || config.report.weekly.include_diff,
    }
}

fn resolve_report_path(path: &str) -> Result<PathBuf, String> {
    let input_path = PathBuf::from(path);

    let absolute_path = if input_path.is_absolute() {
        input_path
    } else {
        std::env::current_dir()
            .map_err(|e| format!("Failed to resolve current directory: {}", e))?
            .join(input_path)
    };

    absolute_path
        .canonicalize()
        .map_err(|e| format!("Failed to resolve report path {}: {}", absolute_path.display(), e))
}
