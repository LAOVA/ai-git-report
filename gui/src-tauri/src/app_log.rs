use chrono::Local;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::fs::{self, OpenOptions};
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::sync::Mutex;

const MAX_LOG_ENTRIES: usize = 1000;
const LOG_FILE_DIR: &str = "logs";

static LOG_STORE: Lazy<Mutex<VecDeque<LogEntry>>> = Lazy::new(|| Mutex::new(VecDeque::new()));

static CURRENT_LOG_DATE: Lazy<Mutex<Option<String>>> = Lazy::new(|| Mutex::new(None));

#[derive(Clone, Serialize, Deserialize)]
pub struct LogEntry {
    pub timestamp: String,
    pub level: String,
    pub message: String,
    pub details: Option<String>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct LogFileInfo {
    pub date: String,
    pub path: String,
}

fn get_log_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."))
        .join(LOG_FILE_DIR)
}

fn get_log_file_path_for_date(date: &str) -> Result<PathBuf, String> {
    Ok(ensure_log_dir()?.join(format!("gitdiary_{}.log", date)))
}

fn ensure_log_dir() -> Result<PathBuf, String> {
    let log_dir = get_log_dir();
    fs::create_dir_all(&log_dir).map_err(|e| format!("Failed to create log directory: {}", e))?;
    Ok(log_dir)
}

pub fn init_log_file() -> Result<String, String> {
    let date = Local::now().format("%Y-%m-%d").to_string();
    let log_path = get_log_file_path_for_date(&date)?;

    OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| format!("Failed to initialize log file: {}", e))?;

    {
        let mut date_guard = CURRENT_LOG_DATE.lock().unwrap();
        *date_guard = Some(date);
    }

    write_log_internal("INFO", "GitDiary started", None);

    Ok(log_path.to_string_lossy().to_string())
}

fn write_log_internal(level: &str, message: &str, details: Option<&str>) {
    let timestamp = Local::now().format("%Y-%m-%d %H:%M:%S%.3f").to_string();
    let entry = LogEntry {
        timestamp: timestamp.clone(),
        level: level.to_string(),
        message: message.to_string(),
        details: details.map(|s| s.to_string()),
    };

    let mut store = LOG_STORE.lock().unwrap();
    if store.len() >= MAX_LOG_ENTRIES {
        store.pop_front();
    }
    store.push_back(entry.clone());

    let date = Local::now().format("%Y-%m-%d").to_string();
    if let Ok(mut current_date) = CURRENT_LOG_DATE.lock() {
        *current_date = Some(date.clone());
    }

    if let Ok(log_path) = get_log_file_path_for_date(&date) {
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path) {
            let line = format!(
                "[{}] {}: {}{}\n",
                timestamp,
                level,
                message,
                details
                    .map(|d| format!(" | {}", d))
                    .unwrap_or_default()
            );
            let _ = file.write_all(line.as_bytes());
        }
    }
}

pub fn log_info(message: &str, details: Option<&str>) {
    write_log_internal("INFO", message, details);
}

#[allow(dead_code)]
pub fn log_warn(message: &str, details: Option<&str>) {
    write_log_internal("WARN", message, details);
}

#[allow(dead_code)]
pub fn log_error(message: &str, details: Option<&str>) {
    write_log_internal("ERROR", message, details);
}

#[allow(dead_code)]
pub fn log_debug(message: &str, details: Option<&str>) {
    write_log_internal("DEBUG", message, details);
}

#[tauri::command]
pub fn get_log_file_path() -> Option<String> {
    CURRENT_LOG_DATE
        .lock()
        .ok()
        .and_then(|date| date.as_ref().cloned())
        .and_then(|date| get_log_file_path_for_date(&date).ok())
        .map(|path| path.to_string_lossy().to_string())
}

#[allow(dead_code)]
#[tauri::command]
pub fn get_log_entries() -> Vec<LogEntry> {
    LOG_STORE
        .lock()
        .ok()
        .map(|store| store.iter().cloned().collect())
        .unwrap_or_default()
}

#[allow(dead_code)]
#[tauri::command]
pub fn get_recent_logs(count: usize) -> Vec<LogEntry> {
    let max_count = count.min(MAX_LOG_ENTRIES);
    LOG_STORE
        .lock()
        .ok()
        .map(|store| store.iter().rev().take(max_count).cloned().collect())
        .unwrap_or_default()
}

#[tauri::command]
pub fn clear_logs() {
    if let Ok(mut store) = LOG_STORE.lock() {
        store.clear();
    }

    if let Some(path) = get_log_file_path() {
        let _ = fs::write(path, "");
    }
}

#[tauri::command]
pub fn list_log_files() -> Result<Vec<LogFileInfo>, String> {
    let log_dir = ensure_log_dir()?;
    let mut items = Vec::new();

    let entries = fs::read_dir(&log_dir).map_err(|e| format!("Failed to list logs: {}", e))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("Failed to read log entry: {}", e))?;
        let path = entry.path();
        let Some(file_name) = path.file_name().and_then(|name| name.to_str()) else {
            continue;
        };

        if !file_name.starts_with("gitdiary_") || !file_name.ends_with(".log") {
            continue;
        }

        let date = file_name
            .trim_start_matches("gitdiary_")
            .trim_end_matches(".log")
            .to_string();

        items.push(LogFileInfo {
            date,
            path: path.to_string_lossy().to_string(),
        });
    }

    items.sort_by(|a, b| b.date.cmp(&a.date));
    Ok(items)
}

#[tauri::command]
pub fn get_logs_by_date(date: String) -> Result<Vec<String>, String> {
    let path = get_log_file_path_for_date(&date)?;
    if !path.exists() {
        return Ok(Vec::new());
    }

    let file = fs::File::open(&path).map_err(|e| format!("Failed to open log file: {}", e))?;
    let reader = BufReader::new(file);

    let lines: Result<Vec<String>, _> = reader.lines().collect();
    lines.map_err(|e| format!("Failed to read log file: {}", e))
}
