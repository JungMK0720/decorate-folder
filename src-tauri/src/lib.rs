//! 화면(웹)이 부르는 명령을 모아 둔다. 실제 일은 `icon`과 `folder`가 한다.

pub mod convert;
pub mod folder;
pub mod icon;
pub mod menu;

use base64::{engine::general_purpose::STANDARD, Engine};
use icon::Source;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

/// 폴더 목록 파일을 동시에 고치지 않게 한다
#[derive(Default)]
struct ListLock(Mutex<()>);

/// 탐색기가 앱을 켜면서 넘겨준 폴더와 그림. 화면이 가져갈 때까지 둔다.
struct Opened(Mutex<Vec<PathBuf>>);

#[derive(Serialize)]
struct Dropped {
    folders: Vec<Target>,
    image: Option<PathBuf>,
}

#[derive(Serialize)]
struct Target {
    folder: PathBuf,
    /// 이미 이 앱으로 꾸민 폴더인가
    styled: bool,
    /// 지난번에 고른 디자인
    design: Option<String>,
    /// 꾸밀 수 없는 폴더면 그 까닭
    error: Option<String>,
}

/// 화면에 바로 쓸 수 있는 그림 주소(data URL)
#[derive(Serialize)]
struct Photo {
    original: String,
    /// 지울 배경이 없으면 `None`
    cleaned: Option<String>,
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

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Page {
    Star,
    Sponsor,
}

/// 끌어다 놓거나 고른 것들을 폴더와 그림으로 나눈다.
#[tauri::command(async)]
fn sort_dropped(paths: Vec<PathBuf>) -> Dropped {
    let (folders, files): (Vec<_>, Vec<_>) = paths.into_iter().partition(|p| p.is_dir());
    let target = |folder: PathBuf| Target {
        styled: folder::current_icon(&folder).is_some(),
        design: folder::current_design(&folder),
        error: folder::check(&folder).err(),
        folder,
    };
    Dropped {
        folders: folders.into_iter().map(target).collect(),
        image: files.into_iter().find(|p| icon::is_picture(p)),
    }
}

#[tauri::command(async)]
fn open_photo(path: PathBuf) -> Result<Photo, String> {
    photo(Source::open(&path)?)
}

/// 붙여넣은 그림(`data:image/...;base64,...`)을 연다.
#[tauri::command(async)]
fn open_pasted(picture: String) -> Result<Photo, String> {
    let (_, base64) = picture.split_once(";base64,").ok_or("errPicture")?;
    photo(Source::read(&STANDARD.decode(base64).map_err(|_| "errPicture")?)?)
}

fn photo(source: Source) -> Result<Photo, String> {
    let url = |image| Ok::<_, String>(data_url("image/png", &icon::encode_png(image)?));
    Ok(Photo { original: url(&source.original)?, cleaned: source.cleaned.as_ref().map(url).transpose()? })
}

/// 화면이 그린 그림(`data:image/png;base64,...`)을 폴더들에 입힌다.
#[tauri::command(async)]
fn apply(
    folders: Vec<PathBuf>,
    picture: String,
    design: Option<String>,
    lock: State<ListLock>,
    app: AppHandle,
) -> Result<Vec<Outcome>, String> {
    let base64 = picture.strip_prefix("data:image/png;base64,").ok_or("bad picture")?;
    let png = STANDARD.decode(base64).map_err(|e| e.to_string())?;
    let ico = icon::encode_ico(&icon::read_master(&png)?)?;
    let outcomes = run(folders, |f| folder::apply(f, &ico, design.as_deref()));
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

/// 폴더나 파일이 선택된 채로 탐색기를 연다.
#[tauri::command(async)]
fn show(path: PathBuf) -> Result<(), String> {
    folder::show(&path)
}

/// 이 앱의 GitHub나 후원 페이지를 인터넷 브라우저로 연다. 화면이 다른 주소를 열게 할 수는 없다.
#[tauri::command(async)]
fn open_page(page: Page) -> Result<(), String> {
    folder::explorer(match page {
        Page::Star => "https://github.com/JungMK0720/decorate-folder",
        Page::Sponsor => "https://github.com/sponsors/JungMK0720",
    })
}

/// 폴더에 입힌 아이콘을 다른 곳에도 저장한다. 폴더 안의 숨김 파일은 아이콘에 계속 쓰이므로 남는다.
#[tauri::command(async)]
fn save_ico(folder: PathBuf, to: PathBuf) -> Result<(), String> {
    let icon = folder::current_icon(&folder).ok_or("errNotOurs")?;
    // fs::copy는 숨김 속성까지 옮기므로 내용만 쓴다
    fs::read(icon).and_then(|ico| fs::write(to, ico)).map_err(|e| e.to_string())
}

/// 내 디자인을 파일로 내보낸다.
#[tauri::command(async)]
fn write_designs(to: PathBuf, text: String) -> Result<(), String> {
    fs::write(to, text).map_err(|e| e.to_string())
}

/// 내보낸 디자인 파일을 읽는다. 내용이 맞는지는 화면이 확인한다.
#[tauri::command(async)]
fn read_designs(path: PathBuf) -> Result<String, String> {
    // 화면이 저장할 수 있는 양보다 큰 파일은 볼 것도 없다
    if fs::metadata(&path).map_err(|e| e.to_string())?.len() > 16 * 1024 * 1024 {
        return Err("errDesigns".into());
    }
    fs::read_to_string(path).map_err(|_| "errDesigns".into())
}

/// 놓은 그림과 폴더에서 ICO 파일로 바꿀 것을 찾는다.
#[tauri::command(async)]
fn plan_icos(paths: Vec<PathBuf>) -> Vec<convert::Job> {
    convert::plan(paths)
}

#[tauri::command(async)]
fn make_ico(job: convert::Job) -> Result<(), String> {
    convert::make(&job)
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
            Some(Styled { folder, icon: data_url("image/x-icon", &ico) })
        })
        .collect()
}

/// 탐색기에서 넘어온 것을 한 번만 내준다.
#[tauri::command]
fn take_opened(opened: State<Opened>) -> Vec<PathBuf> {
    std::mem::take(&mut opened.0.lock().unwrap())
}

#[tauri::command]
fn menu_available() -> bool {
    menu::available()
}

/// 탐색기 우클릭 메뉴에 `label`로 넣는다. `None`이면 뺀다.
#[tauri::command(async)]
fn set_menu(label: Option<String>, app: AppHandle) -> Result<(), String> {
    let id = &app.config().identifier;
    match label {
        Some(label) => menu::add(id, &label, &std::env::current_exe().map_err(|e| e.to_string())?),
        None => menu::remove(id),
    }
}

/// 앱을 켤 때 함께 받은 경로. 첫 번째는 앱 자신이다.
fn opened_paths(args: impl IntoIterator<Item = impl Into<PathBuf>>) -> Vec<PathBuf> {
    args.into_iter().skip(1).map(Into::into).filter(|p| p.is_absolute()).collect()
}

fn run(folders: Vec<PathBuf>, work: impl Fn(&Path) -> Result<(), String>) -> Vec<Outcome> {
    folders.into_iter().map(|folder| Outcome { error: work(&folder).err(), folder }).collect()
}

fn data_url(kind: &str, bytes: &[u8]) -> String {
    format!("data:{kind};base64,{}", STANDARD.encode(bytes))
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
        // 이미 켜져 있으면 받은 폴더만 넘겨주고 그 창을 앞으로 가져온다. 가장 먼저 등록해야 한다.
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            app.state::<Opened>().0.lock().unwrap().extend(opened_paths(args));
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            let _ = app.emit("opened", ());
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(ListLock::default())
        .manage(Opened(Mutex::new(opened_paths(std::env::args_os()))))
        .invoke_handler(tauri::generate_handler![
            sort_dropped,
            open_photo,
            open_pasted,
            write_designs,
            read_designs,
            apply,
            restore,
            show,
            open_page,
            plan_icos,
            make_ico,
            save_ico,
            styled_folders,
            take_opened,
            menu_available,
            set_menu
        ])
        .run(tauri::generate_context!())
        .expect("failed to start");
}
