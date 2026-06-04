use crate::types::{Commit, DailyGroup, WeekStats};
use chrono::{Datelike, Duration, NaiveDate, Utc};

pub fn aggregate_by_day(commits: Vec<Commit>) -> Vec<DailyGroup> {
    use std::collections::HashMap;

    let mut groups: HashMap<String, DailyGroup> = HashMap::new();

    for commit in commits {
        let date = commit.date.clone();
        let group = groups.entry(date.clone()).or_insert_with(|| DailyGroup {
            date: date.clone(),
            commits: vec![],
            project_count: 0,
            total_insertions: 0,
            total_deletions: 0,
        });
        group.commits.push(commit);
    }

    let mut daily_groups: Vec<DailyGroup> = groups
        .into_values()
        .map(|mut g| {
            g.project_count = g
                .commits
                .iter()
                .map(|c| c.repo_name.clone())
                .collect::<std::collections::HashSet<_>>()
                .len();
            g.total_insertions = g.commits.iter().map(|c| c.insertions).sum();
            g.total_deletions = g.commits.iter().map(|c| c.deletions).sum();
            g.commits.sort_by(|a, b| b.date.cmp(&a.date));
            g
        })
        .collect();

    daily_groups.sort_by(|a, b| a.date.cmp(&b.date));
    daily_groups
}

pub fn get_week_start_date(date: NaiveDate, week_offset: i32) -> NaiveDate {
    let days_from_monday = date.weekday().num_days_from_monday();
    let mut week_start = date - Duration::days(days_from_monday as i64);
    week_start = week_start + Duration::weeks(week_offset as i64);
    week_start
}

pub fn get_week_end_date(week_start: NaiveDate) -> NaiveDate {
    week_start + Duration::days(6)
}

pub fn aggregate_by_week(daily_groups: Vec<DailyGroup>, week_offset: i32) -> Vec<DailyGroup> {
    if daily_groups.is_empty() {
        return vec![];
    }

    let today = Utc::now().date_naive();
    let week_start = get_week_start_date(today, week_offset);
    let week_end = get_week_end_date(week_start);

    let mut week_groups: Vec<DailyGroup> = daily_groups
        .into_iter()
        .filter(|group| {
            NaiveDate::parse_from_str(&group.date, "%Y-%m-%d")
                .map(|date| date >= week_start && date <= week_end)
                .unwrap_or(false)
        })
        .collect();

    for g in &mut week_groups {
        g.project_count = g
            .commits
            .iter()
            .map(|c| c.repo_name.clone())
            .collect::<std::collections::HashSet<_>>()
            .len();
    }

    week_groups.sort_by(|a, b| a.date.cmp(&b.date));
    week_groups
}

pub fn build_weekly_stats(daily_groups: &[DailyGroup], _week_offset: i32) -> WeekStats {
    let total_commits: usize = daily_groups.iter().map(|g| g.commits.len()).sum();
    let projects: Vec<String> = daily_groups
        .iter()
        .flat_map(|g| g.commits.iter().map(|c| c.repo_name.clone()))
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();
    let branches: Vec<String> = daily_groups
        .iter()
        .flat_map(|g| g.commits.iter().map(|c| c.branch.clone()))
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();

    let mut module_counts: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    for g in daily_groups {
        for c in &g.commits {
            for file in c.files_changed.iter().take(3) {
                if let Some(module) = file.split('/').next() {
                    *module_counts.entry(module.to_string()).or_insert(0) += 1;
                }
            }
        }
    }

    let mut top_modules: Vec<String> = module_counts
        .into_iter()
        .map(|(m, _)| m)
        .collect();
    top_modules.sort();
    top_modules.truncate(10);

    let total_insertions: i32 = daily_groups.iter().map(|g| g.total_insertions).sum();
    let total_deletions: i32 = daily_groups.iter().map(|g| g.total_deletions).sum();

    WeekStats {
        total_commits,
        projects,
        branches,
        top_modules,
        total_insertions,
        total_deletions,
    }
}
