#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde::Serialize;
use std::{collections::HashMap, fs, path::Path, process::Command};

#[derive(Serialize, Default)]
struct CodeStats { files: u32, lines: u64, blank: u64, bytes: u64, by: Vec<(String, u32, u64)> }

#[tauri::command]
fn run(cmd: String, cwd: String, keys: Vec<String>) -> String {
    let mut c = if cfg!(windows) {
        let mut c = Command::new("cmd"); c.args(["/C", &cmd]); c
    } else {
        let mut c = Command::new("sh"); c.args(["-c", &cmd]); c
    };
    c.current_dir(&cwd);
    for n in keys {
        if let Ok(e) = keyring::Entry::new("nanoide", &n) {
            if let Ok(v) = e.get_password() { c.env(&n, v); }
        }
    }
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; c.creation_flags(0x08000000); }
    match c.output() {
        Ok(o) => format!("{}{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr)),
        Err(e) => e.to_string(),
    }
}

#[tauri::command]
fn list_dir(path: String) -> Result<Vec<(String, bool)>, String> {
    let mut v: Vec<(String, bool)> = fs::read_dir(path).map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .map(|e| (e.file_name().to_string_lossy().to_string(), e.path().is_dir()))
        .filter(|(n, _)| n != ".git" && n != "node_modules" && n != "target")
        .collect();
    v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.to_lowercase().cmp(&b.0.to_lowercase())));
    Ok(v)
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> { fs::read_to_string(path).map_err(|e| e.to_string()) }

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> { fs::write(path, content).map_err(|e| e.to_string()) }

fn walk(dir: &Path, st: &mut CodeStats, m: &mut HashMap<String, (u32, u64)>, depth: u8) {
    if depth > 8 { return; }
    let Ok(rd) = fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let n = e.file_name().to_string_lossy().to_string();
        if p.is_dir() {
            if !matches!(n.as_str(), ".git" | "node_modules" | "target" | "dist" | ".venv") { walk(&p, st, m, depth + 1); }
        } else if let Ok(md) = e.metadata() {
            if md.len() > 2_000_000 { continue; }
            if let Ok(t) = fs::read_to_string(&p) {
                let l = t.lines().count() as u64;
                let b = t.lines().filter(|x| x.trim().is_empty()).count() as u64;
                st.files += 1; st.lines += l; st.blank += b; st.bytes += md.len();
                let ext = p.extension().map(|x| x.to_string_lossy().to_string()).unwrap_or(n.clone());
                let en = m.entry(ext).or_insert((0, 0));
                en.0 += 1; en.1 += l;
            }
        }
    }
}

#[tauri::command]
fn code_stats(path: String) -> CodeStats {
    let mut st = CodeStats::default();
    let mut m = HashMap::new();
    walk(Path::new(&path), &mut st, &mut m, 0);
    let mut by: Vec<_> = m.into_iter().map(|(k, v)| (k, v.0, v.1)).collect();
    by.sort_by(|a, b| b.2.cmp(&a.2));
    st.by = by;
    st
}

fn entry(name: &str) -> Result<keyring::Entry, String> { keyring::Entry::new("nanoide", name).map_err(|e| e.to_string()) }

#[tauri::command]
fn set_key(name: String, value: String) -> Result<(), String> { entry(&name)?.set_password(&value).map_err(|e| e.to_string()) }

#[tauri::command]
fn delete_key(name: String) -> Result<(), String> { entry(&name)?.delete_password().map_err(|e| e.to_string()) }

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![run, list_dir, read_file, write_file, code_stats, set_key, delete_key])
        .run(tauri::generate_context!())
        .expect("error running NanoIDE");
}
