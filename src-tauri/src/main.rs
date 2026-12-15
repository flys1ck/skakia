#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

mod database;
mod study_import;

use database::{compact_database_if_needed, enable_write_ahead_log, CompactionOutcome, MIGRATIONS};
use diesel::{connection::SimpleConnection, Connection, SqliteConnection};
use diesel_migrations::MigrationHarness;
use study_import::DatabasePath;
use tauri::Manager;

#[tauri::command]
fn logical_core_count() -> usize {
    std::thread::available_parallelism().map_or(1, |cores| cores.get())
}

fn main() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_sql::Builder::new().build())
        .setup(|app| {
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                if let Err(error) = app.deep_link().register_all() {
                    eprintln!("Could not register deep link schemes: {error}");
                }
            }

            // The hudWindow material behind the frame only blurs the desktop in the dark appearance. The config keeps
            // the light theme for Windows and Linux, where a dark theme would darken the native title bar.
            #[cfg(target_os = "macos")]
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_theme(Some(tauri::Theme::Dark));
            }

            let app_config_path = app
                .path()
                .app_config_dir()
                .expect("No app config path was found");
            std::fs::create_dir_all(&app_config_path).unwrap_or_else(|error| {
                panic!(
                    "Error creating app config directory at {}: {error}",
                    app_config_path.display()
                )
            });
            // Later launches get their size back from the window-state plugin.
            if !app_config_path
                .join(tauri_plugin_window_state::DEFAULT_FILENAME)
                .exists()
            {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.maximize();
                }
            }

            let database_path = app_config_path.join("db.sqlite");

            let database_url = database_path
                .to_str()
                .unwrap_or_else(|| panic!("Error convert path {:?} to url", database_path));
            let mut connection = SqliteConnection::establish(database_url)
                .unwrap_or_else(|error| panic!("Error connecting to {database_url}: {error}"));
            connection
                .batch_execute("PRAGMA busy_timeout = 1000")
                .unwrap_or_else(|error| panic!("Could not set SQLite busy timeout: {error}"));
            connection
                .run_pending_migrations(MIGRATIONS)
                .unwrap_or_else(|error| panic!("Migrations could not be run: {error}"));

            match enable_write_ahead_log(&mut connection) {
                Ok(mode) if mode.eq_ignore_ascii_case("wal") => {}
                Ok(mode) => eprintln!("SQLite stayed in {mode} journal mode instead of WAL"),
                Err(error) => eprintln!("Could not enable SQLite WAL mode: {error}"),
            }

            match compact_database_if_needed(&mut connection) {
                Ok(CompactionOutcome::Compacted { before, after }) => {
                    let reclaimed_bytes = before
                        .allocated_bytes()
                        .and_then(|before_bytes| {
                            after
                                .allocated_bytes()
                                .map(|after_bytes| before_bytes - after_bytes)
                        })
                        .unwrap_or_default();
                    println!("Compacted SQLite database and reclaimed {reclaimed_bytes} bytes");
                }
                Ok(CompactionOutcome::Skipped(_)) => {}
                Err(error) => eprintln!("Could not compact SQLite database: {error}"),
            }
            app.manage(DatabasePath(database_path));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            logical_core_count,
            study_import::import_study
        ])
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_window_state::Builder::default().build());

    // The default address, 0.0.0.0, lets any machine on the network run JavaScript in the app.
    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init_with_config(
        tauri_plugin_mcp_bridge::Config::localhost_only(),
    ));

    builder
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
