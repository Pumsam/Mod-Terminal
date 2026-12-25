#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// MOD TERMINAL - Tauri v2 shell.
//
// The heavy UI stays in React (and keeps every animation). The business logic
// lives in a small Node sidecar so the app does not bundle Chromium: Tauri uses
// the operating system WebView2/WebKit instead. The Rust side only owns OS
// operations (clipboard, dialogs, launch, notifications) and the JSON-RPC
// bridge between the webview and the sidecar.

use std::collections::HashMap;
use std::env;
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use tauri::{Emitter, Manager, RunEvent, State};
use tokio::sync::oneshot;

type Pending = Arc<Mutex<HashMap<u64, oneshot::Sender<Result<Value, String>>>>>;

#[derive(Clone)]
struct Sidecar {
    stdin: Arc<Mutex<Option<ChildStdin>>>,
    pending: Pending,
    next_id: Arc<AtomicU64>,
}

impl Sidecar {
    fn send_line(&self, value: Value) -> Result<(), String> {
        let mut guard = self.stdin.lock().map_err(|e| e.to_string())?;
        let stdin = guard.as_mut().ok_or_else(|| "sidecar is not running".to_string())?;
        let mut line = serde_json::to_string(&value).map_err(|e| e.to_string())?;
        line.push('\n');
        stdin.write_all(line.as_bytes()).map_err(|e| e.to_string())?;
        stdin.flush().map_err(|e| e.to_string())
    }

    async fn call(&self, command: &str, args: Vec<Value>) -> Result<Value, String> {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let (tx, rx) = oneshot::channel();
        {
            let mut map = self.pending.lock().map_err(|e| e.to_string())?;
            map.insert(id, tx);
        }
        if let Err(e) = self.send_line(json!({
            "type": "invoke",
            "id": id,
            "command": command,
            "args": args,
        })) {
            let mut map = self.pending.lock().map_err(|e| e.to_string())?;
            map.remove(&id);
            return Err(e);
        }
        match rx.await {
            Ok(result) => result,
            Err(_) => Err("sidecar did not respond".to_string()),
        }
    }
}

fn resource_file(app: &tauri::AppHandle, env_var: &str, relative: &str) -> PathBuf {
    if let Ok(value) = env::var(env_var) {
        if !value.trim().is_empty() {
            return PathBuf::from(value);
        }
    }
    app.path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join(relative)
}

fn launch_sidecar(app: &tauri::AppHandle) -> Result<Child, String> {
    let js = resource_file(app, "MOD_TERMINAL_SIDECAR", "resources/sidecar.cjs");
    let node_name = if cfg!(windows) { "node.exe" } else { "node" };
    let bundled = resource_file(app, "MOD_TERMINAL_NODE", &format!("resources/{}", node_name));
    let node = if bundled.exists() {
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if let Ok(meta) = std::fs::metadata(&bundled) {
                let mut perm = meta.permissions();
                if perm.mode() & 0o111 == 0 {
                    perm.set_mode(0o755);
                    let _ = std::fs::set_permissions(&bundled, perm);
                }
            }
        }
        bundled
    } else {
        PathBuf::from(node_name)
    };
    let cwd = js.parent().unwrap_or_else(|| std::path::Path::new("."));

    let user_data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let app_data = user_data
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| user_data.clone());
    std::fs::create_dir_all(&user_data).map_err(|e| e.to_string())?;

    Command::new(node)
        .arg("--max-old-space-size=256")
        .arg(&js)
        .current_dir(cwd)
        .env("MOD_TERMINAL_USER_DATA", &user_data)
        .env("MOD_TERMINAL_APP_DATA", &app_data)
        .env("MOD_TERMINAL_RESOURCES", cwd)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("failed to start sidecar: {}", e))
}

fn safe_external(value: &str) -> bool {
    matches!(url::Url::parse(value), Ok(u) if u.scheme() == "https" || u.scheme() == "http")
}

fn host_operation(method: &str, args: Vec<Value>) -> Result<Value, String> {
    match method {
        "copyText" => {
            let text = args.first().and_then(|v| v.as_str()).unwrap_or("");
            if text.is_empty() {
                return Ok(json!(false));
            }
            let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
            clipboard.set_text(text).map_err(|e| e.to_string())?;
            Ok(json!(true))
        }
        "pickFolder" => {
            let title = args.first().and_then(|v| v.as_str()).unwrap_or("Select folder");
            let folder = rfd::FileDialog::new().set_title(title).pick_folder();
            Ok(match folder {
                Some(path) => json!(path.to_string_lossy()),
                None => Value::Null,
            })
        }
        "openPath" => {
            let path = args.first().and_then(|v| v.as_str()).unwrap_or("");
            if path.is_empty() {
                return Ok(json!(false));
            }
            opener::open(path).map_err(|e| e.to_string())?;
            Ok(json!(true))
        }
        "openExternal" => {
            let url = args.first().and_then(|v| v.as_str()).unwrap_or("");
            if !safe_external(url) {
                return Ok(json!(false));
            }
            opener::open(url).map_err(|e| e.to_string())?;
            Ok(json!(true))
        }
        "notify" => {
            let title = args.first().and_then(|v| v.as_str()).unwrap_or("MOD TERMINAL");
            let body = args.get(1).and_then(|v| v.as_str()).unwrap_or("");
            let mut notification = notify_rust::Notification::new();
            notification.summary(title).body(body);
            let _ = notification.show();
            Ok(json!(true))
        }
        "launchGame" => {
            let path = args.first().and_then(|v| v.as_str()).unwrap_or("");
            if path.is_empty() {
                return Ok(json!(false));
            }
            let path = PathBuf::from(path);
            let (program, working_dir) = if path.is_dir() {
                (path.join("BONELAB_Steam_launcher.exe"), Some(path.clone()))
            } else {
                (path.clone(), path.parent().map(|p| p.to_path_buf()))
            };
            let mut command = Command::new(&program);
            if let Some(dir) = working_dir {
                command.current_dir(dir);
            }
            command.spawn().map_err(|e| e.to_string())?;
            Ok(json!(true))
        }
        _ => Err(format!("unknown host operation: {}", method)),
    }
}

fn start_reader(app: tauri::AppHandle, sidecar: Sidecar, stdout: std::process::ChildStdout) {
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line in reader.lines() {
            let line = match line {
                Ok(value) => value,
                Err(_) => break,
            };
            if line.trim().is_empty() {
                continue;
            }
            let message: Value = match serde_json::from_str(&line) {
                Ok(value) => value,
                Err(_) => continue,
            };
            match message.get("type").and_then(|v| v.as_str()).unwrap_or("") {
                "commandResult" => {
                    let id = message.get("id").and_then(|v| v.as_u64()).unwrap_or(0);
                    let resolved = if message.get("ok").and_then(|v| v.as_bool()).unwrap_or(false) {
                        Ok(message.get("value").cloned().unwrap_or(Value::Null))
                    } else {
                        Err(message
                            .get("error")
                            .and_then(|v| v.as_str())
                            .unwrap_or("sidecar error")
                            .to_string())
                    };
                    if let Ok(mut map) = sidecar.pending.lock() {
                        if let Some(tx) = map.remove(&id) {
                            let _ = tx.send(resolved);
                        }
                    }
                }
                "event" => {
                    let event = message.get("event").and_then(|v| v.as_str()).unwrap_or("");
                    if !event.is_empty() {
                        let payload = message.get("payload").cloned().unwrap_or(Value::Null);
                        let _ = app.emit(event, payload);
                    }
                }
                "hostCall" => {
                    let id = message.get("id").and_then(|v| v.as_u64()).unwrap_or(0);
                    let method = message
                        .get("method")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string();
                    let args = message.get("args").and_then(|v| v.as_array()).cloned().unwrap_or_default();
                    let app_for_thread = app.clone();
                    let sidecar_for_thread = sidecar.clone();
                    let _ = app.run_on_main_thread(move || {
                        let result = host_operation(&method, args);
                        let response = match result {
                            Ok(value) => json!({ "type": "hostResult", "id": id, "ok": true, "value": value }),
                            Err(error) => json!({ "type": "hostResult", "id": id, "ok": false, "error": error }),
                        };
                        let _ = sidecar_for_thread.send_line(response);
                    });
                    let _ = app_for_thread;
                }
                _ => {}
            }
        }
    });
}

#[tauri::command]
async fn proxy(command: String, args: Vec<Value>, sidecar: State<'_, Sidecar>) -> Result<Value, String> {
    sidecar.call(&command, args).await
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let mut child = launch_sidecar(app.handle())?;
            let stdin = child.stdin.take().ok_or_else(|| "no sidecar stdin".to_string())?;
            let stdout = child.stdout.take().ok_or_else(|| "no sidecar stdout".to_string())?;
            let sidecar = Sidecar {
                stdin: Arc::new(Mutex::new(Some(stdin))),
                pending: Arc::new(Mutex::new(HashMap::new())),
                next_id: Arc::new(AtomicU64::new(1)),
            };
            start_reader(app.handle().clone(), sidecar.clone(), stdout);
            app.manage(sidecar);
            app.manage(Arc::new(Mutex::new(Some(child))));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![proxy])
        .build(tauri::generate_context!())
        .expect("failed to build MOD TERMINAL")
        .run(|app, event| {
            // Make sure no orphaned Node process remains after the window is
            // closed. On Windows a parent's children are not killed for free.
            if matches!(event, RunEvent::Exit) {
                if let Some(state) = app.try_state::<Arc<Mutex<Option<Child>>>>() {
                    if let Ok(mut guard) = state.lock() {
                        if let Some(mut child) = guard.take() {
                            let _ = child.kill();
                        }
                    }
                }
            }
        });
}
