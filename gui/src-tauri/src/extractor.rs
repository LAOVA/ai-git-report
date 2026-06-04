use crate::types::{Commit, ExtractOptions, RepoInfo};
use git2::{DiffDelta, DiffOptions, Oid, Repository, Sort};
use std::collections::BTreeMap;
use std::cell::RefCell;

pub fn extract_commits(repo_path: &str, repo_name: &str, options: &ExtractOptions) -> Vec<Commit> {
    let repo = match Repository::open(repo_path) {
        Ok(r) => r,
        Err(_) => return vec![],
    };

    let mut revwalk = match repo.revwalk() {
        Ok(r) => r,
        Err(_) => return vec![],
    };

    revwalk.set_sorting(Sort::TIME | Sort::TOPOLOGICAL).ok();

    if let Some(branch) = &options.branch {
        if let Ok(branch_ref) = repo.find_branch(branch, git2::BranchType::Local) {
            if let Ok(commit) = branch_ref.get().peel_to_commit() {
                revwalk.push(commit.id()).ok();
            }
        }
    } else {
        revwalk.push_head().ok();
    }

    let mut commits = Vec::new();

    for (idx, oid) in revwalk.enumerate() {
        if idx >= options.max_count {
            break;
        }

        let oid = match oid {
            Ok(o) => o,
            Err(_) => continue,
        };

        let commit = match repo.find_commit(oid) {
            Ok(c) => c,
            Err(_) => continue,
        };

        if options.exclude_merges && commit.parent_count() > 1 {
            continue;
        }

        let commit_time = commit.time();
        let timestamp = commit_time.seconds();
        let date_str = chrono::DateTime::from_timestamp(timestamp, 0)
            .map(|dt| dt.format("%Y-%m-%d").to_string())
            .unwrap_or_default();

        if let Some(since) = &options.since {
            if date_str < since.clone() {
                continue;
            }
        }
        if let Some(until) = &options.until {
            if date_str > until.clone() {
                continue;
            }
        }

        let author = commit.author();
        let message = commit.message().unwrap_or("");
        let short_hash = oid.to_string()[..7].to_string();
        let hash = oid.to_string();
        let (files_changed, insertions, deletions, diff_summary) =
            extract_commit_diff_details(&repo, oid, options.include_diff);

        let branch = repo
            .head()
            .ok()
            .and_then(|h| h.shorthand().map(|s| s.to_string()))
            .unwrap_or_else(|| "main".to_string());

        commits.push(Commit {
            hash,
            short_hash,
            repo_name: repo_name.to_string(),
            author: author.name().unwrap_or("Unknown").to_string(),
            email: author.email().unwrap_or("").to_string(),
            date: date_str,
            message: message.lines().next().unwrap_or("").to_string(),
            body: message.to_string(),
            files_changed,
            insertions,
            deletions,
            diff_summary,
            branch,
            is_merge: commit.parent_count() > 1,
        });
    }

    commits
}

pub fn extract_from_repos(repos: &[RepoInfo], options: &ExtractOptions) -> Vec<Commit> {
    let mut all_commits = vec![];

    for repo in repos {
        let commits = extract_commits(&repo.path, &repo.name, options);
        all_commits.extend(commits);
    }

    all_commits.sort_by(|a, b| b.date.cmp(&a.date));
    all_commits
}

fn extract_commit_diff_details(
    repo: &Repository,
    commit_id: Oid,
    include_diff: bool,
) -> (Vec<String>, i32, i32, Option<String>) {
    let commit = match repo.find_commit(commit_id) {
        Ok(commit) => commit,
        Err(_) => return (Vec::new(), 0, 0, None),
    };

    let current_tree = match commit.tree() {
        Ok(tree) => tree,
        Err(_) => return (Vec::new(), 0, 0, None),
    };

    let parent_tree = if commit.parent_count() > 0 {
        commit.parent(0).ok().and_then(|parent| parent.tree().ok())
    } else {
        None
    };

    let mut diff_options = DiffOptions::new();
    let diff = match repo.diff_tree_to_tree(parent_tree.as_ref(), Some(&current_tree), Some(&mut diff_options)) {
        Ok(diff) => diff,
        Err(_) => return (Vec::new(), 0, 0, None),
    };

    let stats = diff.stats().ok();
    let insertions = stats.as_ref().map(|s| s.insertions() as i32).unwrap_or(0);
    let deletions = stats.as_ref().map(|s| s.deletions() as i32).unwrap_or(0);

    let files_changed = diff
        .deltas()
        .filter_map(|delta| {
            delta
                .new_file()
                .path()
                .or_else(|| delta.old_file().path())
                .map(|path| path.to_string_lossy().to_string())
        })
        .collect::<Vec<_>>();

    let diff_summary = if include_diff {
        let mut file_stats: BTreeMap<String, (i32, i32)> = BTreeMap::new();
        let current_file = RefCell::new(None::<String>);

        let mut file_cb = |delta: DiffDelta<'_>, _progress: f32| {
            *current_file.borrow_mut() = delta
                .new_file()
                .path()
                .or_else(|| delta.old_file().path())
                .map(|path| path.to_string_lossy().to_string());
            true
        };

        let mut line_cb = |_delta: DiffDelta<'_>, _hunk: Option<git2::DiffHunk<'_>>, line: git2::DiffLine<'_>| {
            if let Some(path) = current_file.borrow().as_ref() {
                let stats = file_stats.entry(path.clone()).or_insert((0, 0));
                match line.origin() {
                    '+' => stats.0 += 1,
                    '-' => stats.1 += 1,
                    _ => {}
                }
            }
            true
        };

        let _ = diff.foreach(&mut file_cb, None, None, Some(&mut line_cb));

        if file_stats.is_empty() {
            None
        } else {
            Some(
                file_stats
                    .into_iter()
                    .map(|(path, (adds, dels))| format!("{} +{} -{}", path, adds, dels))
                    .collect::<Vec<_>>()
                    .join("\n"),
            )
        }
    } else {
        None
    };

    (files_changed, insertions, deletions, diff_summary)
}
