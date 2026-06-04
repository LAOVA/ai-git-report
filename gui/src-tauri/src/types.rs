use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Commit {
    pub hash: String,
    pub short_hash: String,
    pub repo_name: String,
    pub author: String,
    pub email: String,
    pub date: String,
    pub message: String,
    pub body: String,
    pub files_changed: Vec<String>,
    pub insertions: i32,
    pub deletions: i32,
    pub diff_summary: Option<String>,
    pub branch: String,
    pub is_merge: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepoInfo {
    pub path: String,
    pub name: String,
    pub branches: Vec<String>,
    pub current_branch: String,
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ScanOptions {
    pub roots: Vec<String>,
    pub excludes: Vec<String>,
    pub exclude_repos: Vec<String>,
    pub max_depth: usize,
}

impl Default for ScanOptions {
    fn default() -> Self {
        Self {
            roots: vec![],
            excludes: vec![
                "node_modules".to_string(),
                "vendor".to_string(),
                ".venv".to_string(),
                "__pycache__".to_string(),
                "dist".to_string(),
                "build".to_string(),
                ".next".to_string(),
                ".nuxt".to_string(),
                "target".to_string(),
                ".idea".to_string(),
                ".vscode".to_string(),
            ],
            exclude_repos: vec![],
            max_depth: 10,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ExtractOptions {
    pub since: Option<String>,
    pub until: Option<String>,
    pub branch: Option<String>,
    pub max_count: usize,
    pub exclude_merges: bool,
    pub include_diff: bool,
}

impl Default for ExtractOptions {
    fn default() -> Self {
        Self {
            since: None,
            until: None,
            branch: None,
            max_count: 300,
            exclude_merges: true,
            include_diff: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyGroup {
    pub date: String,
    pub commits: Vec<Commit>,
    pub project_count: usize,
    pub total_insertions: i32,
    pub total_deletions: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyReport {
    pub date: String,
    pub raw_output: String,
    pub projects: Vec<String>,
    pub branches: Vec<String>,
    pub total_commits: usize,
    pub total_insertions: i32,
    pub total_deletions: i32,
    pub summary: String,
    pub modules: Vec<String>,
    pub issues: Vec<String>,
    pub code_quality: String,
    pub next_plan: String,
    pub diff_highlights: Vec<String>,
    pub include_stats: bool,
    pub include_diff: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeeklyReport {
    pub week_start: String,
    pub week_end: String,
    pub week_number: u32,
    pub raw_output: String,
    pub week_summary: String,
    pub daily_reports: Vec<DailyReport>,
    pub stats: WeekStats,
    pub next_week_plan: String,
    pub include_diff: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeekStats {
    pub total_commits: usize,
    pub projects: Vec<String>,
    pub branches: Vec<String>,
    pub top_modules: Vec<String>,
    pub total_insertions: i32,
    pub total_deletions: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct LLMConfig {
    pub provider: String,
    pub model: String,
    pub base_url: Option<String>,
    pub api_key: Option<String>,
    pub temperature: f32,
}

impl Default for LLMConfig {
    fn default() -> Self {
        Self {
            provider: "ollama".to_string(),
            model: "gemma4:e4b".to_string(),
            base_url: Some("http://localhost:11434".to_string()),
            api_key: None,
            temperature: 0.3,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct OutputConfig {
    pub dir: String,
    pub format: ReportOutputFormat,
}

impl Default for OutputConfig {
    fn default() -> Self {
        Self {
            dir: "./output".to_string(),
            format: ReportOutputFormat::Markdown,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct LLMProfile {
    pub id: String,
    pub name: String,
    pub group: String,
    pub provider: String,
    pub model: String,
    pub base_url: Option<String>,
    pub api_key: Option<String>,
    pub temperature: f32,
}

impl Default for LLMProfile {
    fn default() -> Self {
        Self {
            id: "default".to_string(),
            name: "默认模型".to_string(),
            group: "默认分组".to_string(),
            provider: "ollama".to_string(),
            model: "gemma4:e4b".to_string(),
            base_url: Some("http://localhost:11434".to_string()),
            api_key: None,
            temperature: 0.3,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ReportOutputFormat {
    Markdown,
    Html,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ReportConfig {
    pub daily: DailyReportConfig,
    pub weekly: WeeklyReportConfig,
    pub daily_prompt: String,
    pub weekly_prompt: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct DailyReportConfig {
    pub include_diff: bool,
    pub include_stats: bool,
}

impl Default for DailyReportConfig {
    fn default() -> Self {
        Self {
            include_diff: false,
            include_stats: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct WeeklyReportConfig {
    pub include_diff: bool,
}

impl Default for WeeklyReportConfig {
    fn default() -> Self {
        Self { include_diff: false }
    }
}

impl Default for ReportConfig {
    fn default() -> Self {
        Self {
            daily: DailyReportConfig::default(),
            weekly: WeeklyReportConfig::default(),
            daily_prompt: String::new(),
            weekly_prompt: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DefaultReportPrompts {
    pub daily_prompt: String,
    pub weekly_prompt: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectEntry {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Config {
    pub projects: Vec<ProjectEntry>,
    pub git: GitConfig,
    pub llm: LLMConfig,
    pub llm_profiles: Vec<LLMProfile>,
    pub active_llm_profile_id: Option<String>,
    pub output: OutputConfig,
    pub report: ReportConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct GitConfig {
    pub scan: ScanOptions,
    pub extract: ExtractOptions,
}

impl Default for GitConfig {
    fn default() -> Self {
        Self {
            scan: ScanOptions::default(),
            extract: ExtractOptions::default(),
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self {
            projects: vec![],
            git: GitConfig::default(),
            llm: LLMConfig::default(),
            llm_profiles: vec![],
            active_llm_profile_id: None,
            output: OutputConfig::default(),
            report: ReportConfig::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenerateDailyOptions {
    pub paths: Vec<String>,
    pub date: String,
    pub config: Option<Config>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenerateWeeklyOptions {
    pub paths: Vec<String>,
    pub week_offset: i32,
    pub config: Option<Config>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum GenerateReportKind {
    Daily,
    Weekly,
    Monthly,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerateReportRequest {
    pub kind: GenerateReportKind,
    pub paths: Vec<String>,
    pub date: Option<String>,
    pub week_offset: Option<i32>,
    pub month_offset: Option<i32>,
    pub config: Option<Config>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResult {
    pub repos: Vec<RepoInfo>,
    pub commits: Vec<Commit>,
}
