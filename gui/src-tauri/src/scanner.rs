use crate::types::{RepoInfo, ScanOptions};
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;

#[derive(Clone, serde::Serialize)]
pub struct ScanProgress {
    pub found: usize,
    pub total_scanned: usize,
    pub current_path: String,
}

pub fn find_git_repos_with_progress(
    root: &str,
    options: &ScanOptions,
    app: Option<&AppHandle>,
) -> Vec<RepoInfo> {
    let mut repos = Vec::new();
    let root_path = Path::new(root);
    let counter = AtomicUsize::new(0);

    if !root_path.exists() {
        return repos;
    }

    for entry in WalkDir::new(root_path)
        .max_depth(options.max_depth)
        .into_iter()
        .filter_entry(|e| !is_excluded(e.path(), &options.excludes))
    {
        if let Ok(entry) = entry {
            let scanned = counter.fetch_add(1, Ordering::Relaxed);
            let path = entry.path();
            if path.is_dir() && path.join(".git").exists() {
                if let Some(repo_info) = create_repo_info(path) {
                    if !options.exclude_repos.contains(&repo_info.name) {
                        repos.push(repo_info);
                        if let Some(app) = app {
                            let found = repos.len();
                            let _ = app.emit(
                                "scan-progress",
                                ScanProgress {
                                    found,
                                    total_scanned: scanned,
                                    current_path: path.to_string_lossy().to_string(),
                                },
                            );
                        }
                    }
                }
            }
        }
    }

    repos
}

#[allow(dead_code)]
pub fn find_git_repos(root: &str, options: &ScanOptions) -> Vec<RepoInfo> {
    find_git_repos_with_progress(root, options, None)
}

fn is_excluded(path: &Path, excludes: &[String]) -> bool {
    path.file_name()
        .and_then(|n| n.to_str())
        .map(|n| excludes.contains(&n.to_string()))
        .unwrap_or(false)
}

fn create_repo_info(path: &Path) -> Option<RepoInfo> {
    let name = path.file_name()?.to_str()?.to_string();
    let path_str = path.to_str()?.to_string();

    let repo = git2::Repository::open(path).ok()?;
    let current_branch = repo
        .head()
        .ok()
        .and_then(|h| h.shorthand().map(|s| s.to_string()))
        .unwrap_or_else(|| "main".to_string());

    let mut branches = Vec::new();
    if let Ok(branch_iter) = repo.branches(Some(git2::BranchType::Local)) {
        for branch in branch_iter.flatten() {
            if let Some(name) = branch.0.name().ok().flatten() {
                branches.push(name.to_string());
            }
        }
    }

    let tags: Vec<String> = Vec::new();

    Some(RepoInfo {
        path: path_str,
        name,
        branches,
        current_branch,
        tags,
    })
}

pub fn is_git_repo(path: &Path) -> bool {
    path.join(".git").exists()
}

pub fn find_all_repos_in_dirs(dirs: &[String], options: &ScanOptions) -> Vec<RepoInfo> {
    let mut all_repos = Vec::new();

    for dir in dirs {
        let mut repos = find_git_repos(dir, options);
        all_repos.append(&mut repos);
    }

    all_repos
}