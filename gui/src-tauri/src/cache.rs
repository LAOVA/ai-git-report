use crate::types::RepoInfo;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

const CACHE_FILE: &str = "repo-cache.json";

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RepoCache {
    pub roots: HashMap<String, Vec<RepoInfo>>,
    #[serde(default)]
    pub selected_paths: Vec<String>,
}

pub fn get_cache_dir() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    home.join(".gitdiary")
}

fn get_cache_path() -> PathBuf {
    get_cache_dir().join(CACHE_FILE)
}

pub fn load_cache() -> Result<RepoCache, String> {
    let path = get_cache_path();
    if !path.exists() {
        return Ok(RepoCache::default());
    }

    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

pub fn save_cache(cache: &RepoCache) -> Result<(), String> {
    let dir = get_cache_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let content = serde_json::to_string_pretty(cache).map_err(|e| e.to_string())?;
    fs::write(get_cache_path(), content).map_err(|e| e.to_string())
}

pub fn get_cached_repos(root: &str) -> Vec<RepoInfo> {
    load_cache()
        .ok()
        .and_then(|c| c.roots.get(root).cloned())
        .unwrap_or_default()
}

pub fn get_selected_paths() -> Vec<String> {
    load_cache()
        .ok()
        .map(|c| c.selected_paths)
        .unwrap_or_default()
}

pub fn save_selected_paths(paths: Vec<String>) -> Result<(), String> {
    let mut cache = load_cache().unwrap_or_default();
    cache.selected_paths = paths;
    save_cache(&cache)
}

pub fn merge_repos_with_cache(root: &str, repos: Vec<RepoInfo>) -> Vec<RepoInfo> {
    if repos.is_empty() {
        return get_cached_repos(root);
    }

    let mut cache = load_cache().unwrap_or_default();
    cache.roots.insert(root.to_string(), repos.clone());
    let _ = save_cache(&cache);

    repos
}

pub fn invalidate_cache(root: &str) -> Result<(), String> {
    let mut cache = load_cache()?;
    cache.roots.remove(root);
    save_cache(&cache)
}

pub fn invalidate_all_cache() -> Result<(), String> {
    save_cache(&RepoCache::default())
}