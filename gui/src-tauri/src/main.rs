#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app_log;
mod commands;

use app_log::{clear_logs, get_logs_by_date, list_log_files};
use commands::{
    close_window, generate_daily_report_cmd, generate_report_cmd, generate_weekly_report_cmd,
    get_config, get_default_config, get_default_report_prompts, get_selected_repo_paths, infer_report_prompt_from_file,
    minimize_window, read_report_markdown, refresh_repositories, save_config, save_selected_repo_paths,
    scan_repositories, start_drag_window, test_llm_connection,
};
use log::LevelFilter;

fn main() {
    env_logger::Builder::new()
        .filter_level(LevelFilter::Info)
        .init();

    log::info!("Starting GitDiary Tauri application");

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            scan_repositories,
            refresh_repositories,
            get_selected_repo_paths,
            save_selected_repo_paths,
            generate_report_cmd,
            generate_daily_report_cmd,
            generate_weekly_report_cmd,
            get_config,
            get_default_report_prompts,
            save_config,
            get_default_config,
            read_report_markdown,
            infer_report_prompt_from_file,
            minimize_window,
            close_window,
            start_drag_window,
            get_logs_by_date,
            list_log_files,
            clear_logs,
            test_llm_connection,
        ])
        .setup(|_app| {
            if let Err(err) = app_log::init_log_file() {
                log::error!("Failed to initialize app log file: {}", err);
            }
            log::info!("GitDiary application setup complete");
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
