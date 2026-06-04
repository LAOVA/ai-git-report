pub mod app_log;
pub mod aggregator;
pub mod cache;
pub mod config;
pub mod extractor;
pub mod output;
pub mod prompt_templates;
pub mod reporter;
pub mod scanner;
pub mod types;

pub use aggregator::{aggregate_by_day, aggregate_by_week, build_weekly_stats, get_week_end_date, get_week_start_date};
pub use cache::{get_cached_repos, get_selected_paths, save_selected_paths};
pub use config::{get_default_config_yaml, load_config, save_config};
pub use extractor::{extract_commits, extract_from_repos};
pub use output::{write_daily_report, write_weekly_report};
pub use prompt_templates::{
    default_daily_prompt_template, default_weekly_prompt_template, render_daily_prompt, render_weekly_prompt,
};
pub use reporter::{generate_daily_report, generate_weekly_report, infer_prompt_rules_from_example, test_llm};
pub use scanner::{find_all_repos_in_dirs, find_git_repos, find_git_repos_with_progress, is_git_repo};
pub use types::*;
