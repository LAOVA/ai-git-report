use crate::types::{DailyReport, WeeklyReport};
use std::fs;
use std::path::Path;

pub fn write_daily_report(report: &DailyReport, output_dir: &Path) -> Result<String, String> {
    fs::create_dir_all(output_dir).map_err(|e| e.to_string())?;

    let filename = format!("daily-{}.md", report.date);
    let filepath = output_dir.join(&filename);
    let content = render_daily_content(report);

    fs::write(&filepath, content).map_err(|e| e.to_string())?;

    Ok(filepath.to_string_lossy().to_string())
}

pub fn write_weekly_report(report: &WeeklyReport, output_dir: &Path) -> Result<String, String> {
    fs::create_dir_all(output_dir).map_err(|e| e.to_string())?;

    let filename = format!("weekly-{}-{}.md", report.week_start, report.week_end);
    let filepath = output_dir.join(&filename);
    let content = render_weekly_content(report);

    fs::write(&filepath, content).map_err(|e| e.to_string())?;

    Ok(filepath.to_string_lossy().to_string())
}

fn render_daily_content(report: &DailyReport) -> String {
    if !report.raw_output.trim().is_empty() {
        return report.raw_output.clone();
    }

    let mut md = String::new();

    md.push_str(&format!("# 开发日报 - {}\n\n", report.date));
    md.push_str(&format!("**项目:** {}\n\n", report.projects.join(", ")));

    if report.include_stats {
        md.push_str("## 统计\n\n");
        md.push_str(&format!("- 总提交数: {}\n", report.total_commits));
        md.push_str(&format!("- 新增行数: {}\n", report.total_insertions));
        md.push_str(&format!("- 删除行数: {}\n\n", report.total_deletions));
    }

    md.push_str("## 总结\n\n");
    md.push_str(&report.summary);
    md.push_str("\n\n");

    md.push_str("## 模块\n\n");
    for module in &report.modules {
        md.push_str(&format!("- {}\n", module));
    }
    md.push('\n');

    if report.include_diff && !report.diff_highlights.is_empty() {
        md.push_str("## 代码变更 Diff\n\n");
        for diff in &report.diff_highlights {
            md.push_str(&format!("- {}\n", diff));
        }
        md.push('\n');
    }

    if !report.code_quality.is_empty() {
        md.push_str("## 代码质量\n\n");
        md.push_str(&report.code_quality);
        md.push_str("\n\n");
    }

    if !report.next_plan.is_empty() {
        md.push_str("## 明日计划\n\n");
        md.push_str(&report.next_plan);
        md.push('\n');
    }

    md
}

fn render_weekly_content(report: &WeeklyReport) -> String {
    if !report.raw_output.trim().is_empty() {
        return report.raw_output.clone();
    }

    let mut md = String::new();

    md.push_str(&format!("# 开发周报 - 第 {} 周\n\n", report.week_number));
    md.push_str(&format!("**时间:** {} ~ {}\n\n", report.week_start, report.week_end));

    md.push_str("## 统计\n\n");
    md.push_str(&format!("- 总提交数: {}\n", report.stats.total_commits));
    md.push_str(&format!("- 涉及项目: {}\n", report.stats.projects.join(", ")));
    md.push_str(&format!("- 新增行数: {}\n", report.stats.total_insertions));
    md.push_str(&format!("- 删除行数: {}\n\n", report.stats.total_deletions));

    if !report.stats.top_modules.is_empty() {
        md.push_str("### 主要模块\n\n");
        for module in &report.stats.top_modules {
            md.push_str(&format!("- {}\n", module));
        }
        md.push('\n');
    }

    md.push_str("## 本周总结\n\n");
    md.push_str(&report.week_summary);
    md.push_str("\n\n");

    md.push_str("## 每日详情\n\n");
    for daily in &report.daily_reports {
        md.push_str(&format!("### {}\n\n", daily.date));
        if daily.include_stats {
            md.push_str(&format!(
                "- 提交数: {}，新增: {}，删除: {}\n\n",
                daily.total_commits, daily.total_insertions, daily.total_deletions
            ));
        }
        md.push_str(&format!("**总结:** {}\n\n", daily.summary));
        if !daily.modules.is_empty() {
            md.push_str("**模块:**\n");
            for module in &daily.modules {
                md.push_str(&format!("- {}\n", module));
            }
            md.push('\n');
        }
        if report.include_diff && !daily.diff_highlights.is_empty() {
            md.push_str("**代码变更 Diff:**\n");
            for diff in &daily.diff_highlights {
                md.push_str(&format!("- {}\n", diff));
            }
            md.push('\n');
        }
    }

    if !report.next_week_plan.is_empty() {
        md.push_str("## 下周计划\n\n");
        md.push_str(&report.next_week_plan);
        md.push('\n');
    }

    md
}
