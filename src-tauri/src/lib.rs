//! 화면(웹)이 부르는 명령을 모아 둔다. 실제 일은 `icon`과 `folder`가 한다.

pub mod folder;
pub mod icon;

use base64::{engine::general_purpose::STANDARD, Engine};
use icon::{Look, Source};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State};

/// 지금 열어 둔 그림
#[derive(Default)]
struct Picture(Mutex<Option<Arc<Source>>>);

/// 폴더 목록 파일을 동시에 고치지 않게 한다
#[derive(Default)]
struct ListLock(Mutex<()>);

#[derive(Serialize)]
struct Dropped {
    folders: Vec<PathBuf>,
    image: Option<PathBuf>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Opened {
    has_background: bool,
}

#[derive(Serialize)]
struct Outcome {
    folder: PathBuf,
    /// 성공하면 `None`
    error: Option<String>,
}

#[derive(Serialize)]
struct Styled {
    folder: PathBuf,
    icon: String,
}

/// 끌어다 놓은 것들을 폴더와 그림으로 나눈다.
#[tauri::command(async)]
fn sort_dropped(paths: Vec<PathBuf>) -> Dropped {
    let (folders, files): (Vec<_>, Vec<_>) = paths.into_iter().partition(|p| p.is_dir());
    let is_image = |p: &PathBuf| {
        let extension = p.extension().and_then(|e| e.to_str()).unwrap_or_default().to_lowercase();
        icon::EXTENSIONS.contains(&extension.as_str())
    };
    Dropped { folders, image: files.into_iter().find(is_image) }
}

#[tauri::command(async)]
fn open_image(path: PathBuf, picture: State<Picture>) -> Result<Opened, String> {
    let source = Source::open(&path)?;
    let has_background = source.has_background();
    *picture.0.lock().unwrap() = Some(Arc::new(source));
    Ok(Opened { has_background })
}

#[tauri::command(async)]
fn preview(look: Look, picture: State<Picture>) -> Result<String, String> {
    let master = icon::compose(&*current(&picture)?, &look)?;
    Ok(format!("data:image/png;base64,{}", STANDARD.encode(icon::encode_png(&master)?)))
}

#[tauri::command(async)]
fn apply(
    folders: Vec<PathBuf>,
    look: Look,
    picture: State<Picture>,
    lock: State<ListLock>,
    app: AppHandle,
) -> Result<Vec<Outcome>, String> {
    let ico = icon::encode_ico(&icon::compose(&*current(&picture)?, &look)?)?;
    let outcomes = run(folders, |f| folder::apply(f, &ico));
    let done: Vec<_> = outcomes.iter().filter(|o| o.error.is_none()).map(|o| o.folder.clone()).collect();
    let _guard = lock.0.lock().unwrap();
    let mut list = read_list(&app);
    list.retain(|f| !done.contains(f));
    list.splice(0..0, done);
    // 목록은 편의를 위한 것이다. 저장하지 못해도 아이콘은 이미 입혀졌다.
    let _ = write_list(&app, &list);
    Ok(outcomes)
}

#[tauri::command(async)]
fn restore(folders: Vec<PathBuf>, lock: State<ListLock>, app: AppHandle) -> Vec<Outcome> {
    let outcomes = run(folders, folder::restore);
    let _guard = lock.0.lock().unwrap();
    let mut list = read_list(&app);
    list.retain(|f| !outcomes.iter().any(|o| o.error.is_none() && o.folder == *f));
    let _ = write_list(&app, &list);
    outcomes
}

/// 아이콘을 입힌 폴더들. 지워졌거나 다른 방법으로 되돌린 폴더는 뺀다.
#[tauri::command(async)]
fn styled_folders(lock: State<ListLock>, app: AppHandle) -> Vec<Styled> {
    let list = {
        let _guard = lock.0.lock().unwrap();
        read_list(&app)
    };
    list.into_iter()
        .filter_map(|folder| {
            let ico = fs::read(folder::current_icon(&folder)?).ok()?;
            Some(Styled { folder, icon: format!("data:image/x-icon;base64,{}", STANDARD.encode(ico)) })
        })
        .collect()
}

fn run(folders: Vec<PathBuf>, work: impl Fn(&Path) -> Result<(), String>) -> Vec<Outcome> {
    folders.into_iter().map(|folder| Outcome { error: work(&folder).err(), folder }).collect()
}

fn current(picture: &Picture) -> Result<Arc<Source>, String> {
    picture.0.lock().unwrap().clone().ok_or_else(|| "no-image".into())
}

fn list_path(app: &AppHandle) -> Option<PathBuf> {
    Some(app.path().app_local_data_dir().ok()?.join("folders.json"))
}

fn read_list(app: &AppHandle) -> Vec<PathBuf> {
    let read = || serde_json::from_slice(&fs::read(list_path(app)?).ok()?).ok();
    read().unwrap_or_default()
}

fn write_list(app: &AppHandle, list: &[PathBuf]) -> Option<()> {
    let path = list_path(app)?;
    fs::create_dir_all(path.parent()?).ok()?;
    let temporary = path.with_extension("tmp");
    fs::write(&temporary, serde_json::to_vec(list).ok()?).ok()?;
    fs::rename(temporary, path).ok()
}

pub fn start() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Picture::default())
        .manage(ListLock::default())
        .invoke_handler(tauri::generate_handler![
            sort_dropped,
            open_image,
            preview,
            apply,
            restore,
            styled_folders
        ])
        .run(tauri::generate_context!())
        .expect("failed to start");
}
