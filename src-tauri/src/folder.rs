//! 폴더에 아이콘을 입히고 되돌린다.
//!
//! 아이콘 파일과 원래 설정을 모두 그 폴더 안에 둔다. 그래서 폴더를 옮기거나 이름을 바꿔도
//! 아이콘이 유지되고, 앱의 기록이 없어도 되돌릴 수 있다.

use std::ffi::OsStr;
use std::fs;
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::MetadataExt;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::ptr::{null, null_mut};
use windows_sys::Win32::Storage::FileSystem::{
    SetFileAttributesW, FILE_ATTRIBUTE_HIDDEN, FILE_ATTRIBUTE_NORMAL, FILE_ATTRIBUTE_READONLY,
    FILE_ATTRIBUTE_SYSTEM,
};
use windows_sys::Win32::System::WindowsProgramming::{GetPrivateProfileStringW, WritePrivateProfileStringW};
use windows_sys::Win32::UI::Shell::{
    SHChangeNotify, SHCNE_UPDATEDIR, SHCNE_UPDATEITEM, SHCNF_FLUSHNOWAIT, SHCNF_PATHW,
};

const SHELL: &str = ".ShellClassInfo";
/// desktop.ini 안에 원래 설정을 적어 두는 구역. 탐색기는 모르는 구역을 무시한다.
const OURS: &str = "DecorateFolder";
const ICON_KEYS: [&str; 3] = ["IconResource", "IconFile", "IconIndex"];

/// 이 폴더에 아이콘을 입혀도 되는지 확인한다.
pub fn check(folder: &Path) -> Result<(), String> {
    if !folder.is_absolute() || !folder.is_dir() {
        return Err("errNotFolder".into());
    }
    if folder.parent().is_none() {
        return Err("errDriveRoot".into());
    }
    let real = fs::canonicalize(folder).map_err(|e| e.to_string())?;
    if real.parent().is_none() {
        return Err("errDriveRoot".into());
    }
    for name in ["SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"] {
        let Some(protected) = std::env::var_os(name) else { continue };
        if fs::canonicalize(protected).is_ok_and(|p| real.starts_with(p)) {
            return Err("errSystemFolder".into());
        }
    }
    Ok(())
}

/// `design`은 다시 꾸밀 때 이어서 고칠 수 있게 함께 적어 두는 디자인이다. 없으면 예전에 적어 둔 것도 지운다.
pub fn apply(folder: &Path, ico: &[u8], design: Option<&str>) -> Result<(), String> {
    check(folder)?;
    let ini = Ini::new(folder);
    let before = ini.snapshot().map_err(|e| e.to_string())?;
    let old_icon = ini.own_icon();
    // 탐색기는 경로가 같으면 예전 그림을 계속 보여 준다. 그림마다 파일 이름을 다르게 한다.
    let name = format!(".decorate-folder-{:016x}.ico", fnv(ico));
    let icon = folder.join(&name);

    let result = (|| -> io::Result<()> {
        write_hidden(&icon, ico)?;
        ini.unlock()?;
        if ini.get(OURS, "Icon").is_none() {
            for key in ICON_KEYS {
                if let Some(value) = ini.get(SHELL, key) {
                    ini.set(OURS, key, Some(&value))?;
                }
            }
            let read_only = attributes(folder)? & FILE_ATTRIBUTE_READONLY != 0;
            ini.set(OURS, "ReadOnly", Some(if read_only { "1" } else { "0" }))?;
            ini.set(OURS, "Created", Some(if before.is_none() { "1" } else { "0" }))?;
        }
        ini.set(OURS, "Icon", Some(&name))?;
        ini.set(OURS, "Design", design.filter(|d| fits(d)))?;
        ini.set(SHELL, "IconFile", None)?;
        ini.set(SHELL, "IconIndex", None)?;
        ini.set(SHELL, "IconResource", Some(&format!("{name},0")))?;
        ini.lock()?;
        // 폴더에 읽기 전용 표시가 있어야 탐색기가 desktop.ini를 읽는다. 파일 쓰기는 막지 않는다.
        set_attributes(folder, attributes(folder)? | FILE_ATTRIBUTE_READONLY)
    })();

    if let Err(error) = result {
        let _ = ini.put_back(before.as_ref());
        if old_icon.as_ref() != Some(&icon) {
            let _ = remove(&icon);
        }
        return Err(error.to_string());
    }
    if let Some(old) = old_icon.filter(|old| *old != icon) {
        let _ = remove(&old);
    }
    notify(folder);
    Ok(())
}

pub fn restore(folder: &Path) -> Result<(), String> {
    if !folder.is_dir() {
        return Err("errNotFolder".into());
    }
    let ini = Ini::new(folder);
    if ini.get(OURS, "Icon").is_none() {
        return Err("errNotOurs".into());
    }
    let icon = ini.own_icon();
    let read_only = ini.get(OURS, "ReadOnly").as_deref() == Some("1");
    let created = ini.get(OURS, "Created").as_deref() == Some("1");
    let before = ini.snapshot().map_err(|e| e.to_string())?;

    let result = (|| -> io::Result<()> {
        ini.unlock()?;
        for key in ICON_KEYS {
            ini.set(SHELL, key, ini.get(OURS, key).as_deref())?;
        }
        ini.clear_section(OURS)?;
        // 우리가 만든 파일이고 그 뒤로 다른 설정이 더해지지 않았으면 지운다
        if created && ini.is_blank()? {
            remove(&ini.path)?;
        } else {
            ini.lock()?;
        }
        if !read_only {
            set_attributes(folder, attributes(folder)? & !FILE_ATTRIBUTE_READONLY)?;
        }
        Ok(())
    })();
    if let Err(error) = result {
        let _ = ini.put_back(before.as_ref());
        return Err(error.to_string());
    }
    if let Some(icon) = icon {
        let _ = remove(&icon);
    }
    notify(folder);
    Ok(())
}

/// 폴더나 파일이 선택된 채로 탐색기를 연다. 폴더면 바뀐 아이콘이 바로 보인다.
pub fn show(path: &Path) -> Result<(), String> {
    if !path.is_absolute() || !path.exists() {
        return Err("errNotFolder".into());
    }
    // Windows 경로에는 따옴표가 들어갈 수 없으므로 이렇게 감싸면 안전하다
    let mut select = std::ffi::OsString::from("/select,\"");
    select.push(path);
    select.push("\"");
    explorer(select)
}

/// 탐색기를 부른다. 인터넷 주소를 주면 기본 브라우저로 열어 준다.
pub fn explorer(what: impl AsRef<std::ffi::OsStr>) -> Result<(), String> {
    let windows = std::env::var_os("SystemRoot").ok_or("errNotFolder")?;
    std::process::Command::new(Path::new(&windows).join("explorer.exe"))
        .raw_arg(what)
        .spawn()
        .map(drop)
        .map_err(|e| e.to_string())
}

/// 이 앱이 입힌 아이콘 파일. 입힌 적이 없으면 `None`.
pub fn current_icon(folder: &Path) -> Option<PathBuf> {
    Ini::new(folder).own_icon().filter(|p| p.is_file())
}

/// 지금 아이콘을 만든 디자인. 내용이 맞는지는 화면이 확인한다.
pub fn current_design(folder: &Path) -> Option<String> {
    current_icon(folder)?;
    Ini::new(folder).get(OURS, "Design")
}

/// desktop.ini 한 줄에 그대로 적을 수 있는가
fn fits(design: &str) -> bool {
    design.len() < 1000 && design.bytes().all(|b| (b' '..=b'~').contains(&b))
}

struct Ini {
    folder: PathBuf,
    path: PathBuf,
}

impl Ini {
    fn new(folder: &Path) -> Self {
        Self { folder: folder.into(), path: folder.join("desktop.ini") }
    }

    /// 내용과 속성. 파일이 없으면 `None`.
    fn snapshot(&self) -> io::Result<Option<(Vec<u8>, u32)>> {
        match fs::read(&self.path) {
            Ok(bytes) => Ok(Some((bytes, attributes(&self.path)?))),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(e) => Err(e),
        }
    }

    fn put_back(&self, before: Option<&(Vec<u8>, u32)>) -> io::Result<()> {
        match before {
            Some((bytes, attrs)) => {
                self.unlock()?;
                fs::write(&self.path, bytes)?;
                set_attributes(&self.path, *attrs)
            }
            None => remove(&self.path),
        }
    }

    fn unlock(&self) -> io::Result<()> {
        if self.path.exists() {
            set_attributes(&self.path, FILE_ATTRIBUTE_NORMAL)?;
        }
        Ok(())
    }

    fn lock(&self) -> io::Result<()> {
        set_attributes(&self.path, FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM)
    }

    fn get(&self, section: &str, key: &str) -> Option<String> {
        let mut buffer = vec![0u16; 4096];
        let length = unsafe {
            GetPrivateProfileStringW(
                wide(section).as_ptr(),
                wide(key).as_ptr(),
                null(),
                buffer.as_mut_ptr(),
                buffer.len() as u32,
                wide(&self.path).as_ptr(),
            )
        };
        (length > 0).then(|| String::from_utf16_lossy(&buffer[..length as usize]))
    }

    /// Windows 함수로 해당 줄만 고친다. 다른 설정과 파일의 글자 인코딩은 그대로 남는다.
    fn set(&self, section: &str, key: &str, value: Option<&str>) -> io::Result<()> {
        if value.is_none() && self.get(section, key).is_none() {
            return Ok(());
        }
        let value = value.map(wide);
        check_bool(unsafe {
            WritePrivateProfileStringW(
                wide(section).as_ptr(),
                wide(key).as_ptr(),
                value.as_ref().map_or(null(), |v| v.as_ptr()),
                wide(&self.path).as_ptr(),
            )
        })
    }

    fn clear_section(&self, section: &str) -> io::Result<()> {
        check_bool(unsafe {
            WritePrivateProfileStringW(wide(section).as_ptr(), null(), null(), wide(&self.path).as_ptr())
        })
    }

    /// 빈 줄과 `[.ShellClassInfo]`만 남았는가
    fn is_blank(&self) -> io::Result<bool> {
        let text = String::from_utf8_lossy(&fs::read(&self.path)?).into_owned();
        Ok(text.lines().map(str::trim).all(|l| l.is_empty() || l == "[.ShellClassInfo]"))
    }

    /// 파일은 누구나 고칠 수 있으므로, 우리가 짓는 이름과 똑같은 모양일 때만 믿는다.
    fn own_icon(&self) -> Option<PathBuf> {
        let name = self.get(OURS, "Icon")?;
        let hash = name.strip_prefix(".decorate-folder-")?.strip_suffix(".ico")?;
        (hash.len() == 16 && hash.bytes().all(|b| b.is_ascii_hexdigit())).then(|| self.folder.join(&name))
    }
}

fn write_hidden(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if path.exists() {
        set_attributes(path, FILE_ATTRIBUTE_NORMAL)?;
    }
    fs::write(path, bytes)?;
    set_attributes(path, FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM)
}

fn remove(path: &Path) -> io::Result<()> {
    if path.exists() {
        set_attributes(path, FILE_ATTRIBUTE_NORMAL)?;
        fs::remove_file(path)?;
    }
    Ok(())
}

fn attributes(path: &Path) -> io::Result<u32> {
    Ok(fs::metadata(path)?.file_attributes())
}

fn set_attributes(path: &Path, attributes: u32) -> io::Result<()> {
    check_bool(unsafe { SetFileAttributesW(wide(path).as_ptr(), attributes) })
}

fn notify(folder: &Path) {
    let send = |event: u32, path: &Path| unsafe {
        SHChangeNotify(event as _, SHCNF_PATHW | SHCNF_FLUSHNOWAIT, wide(path).as_ptr().cast(), null_mut());
    };
    send(SHCNE_UPDATEITEM, folder);
    if let Some(parent) = folder.parent() {
        send(SHCNE_UPDATEDIR, parent);
    }
}

fn check_bool(ok: i32) -> io::Result<()> {
    if ok == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

pub(crate) fn wide(text: impl AsRef<OsStr>) -> Vec<u16> {
    text.as_ref().encode_wide().chain([0]).collect()
}

fn fnv(bytes: &[u8]) -> u64 {
    bytes.iter().fold(0xcbf29ce484222325, |h, b| (h ^ *b as u64).wrapping_mul(0x100000001b3))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(folder: &Path) -> Vec<String> {
        let mut v: Vec<_> =
            fs::read_dir(folder).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
        v.sort();
        v
    }

    #[test]
    fn apply_then_restore_leaves_nothing_behind() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().join("한글 폴더");
        fs::create_dir(&folder).unwrap();
        fs::write(folder.join("keep.txt"), "x").unwrap();
        let before = attributes(&folder).unwrap();

        apply(&folder, b"first", None).unwrap();
        assert_eq!(fs::read(current_icon(&folder).unwrap()).unwrap(), b"first");
        assert_ne!(attributes(&folder).unwrap() & FILE_ATTRIBUTE_READONLY, 0);
        assert_eq!(names(&folder).len(), 3);

        // 다시 입히면 예전 아이콘 파일은 사라진다
        apply(&folder, b"second", None).unwrap();
        assert_eq!(fs::read(current_icon(&folder).unwrap()).unwrap(), b"second");
        assert_eq!(names(&folder).len(), 3);
        // 같은 그림을 또 입혀도 문제없다
        apply(&folder, b"second", None).unwrap();

        restore(&folder).unwrap();
        assert_eq!(names(&folder), ["keep.txt"]);
        assert_eq!(attributes(&folder).unwrap(), before);
        assert_eq!(restore(&folder).unwrap_err(), "errNotOurs");
    }

    #[test]
    fn icon_survives_moving_the_folder() {
        let dir = tempfile::tempdir().unwrap();
        let (a, b) = (dir.path().join("a"), dir.path().join("b"));
        fs::create_dir(&a).unwrap();
        apply(&a, b"icon", None).unwrap();
        fs::rename(&a, &b).unwrap();
        assert!(current_icon(&b).is_some());
        restore(&b).unwrap();
        assert!(names(&b).is_empty());
    }

    #[test]
    fn remembers_the_design() {
        let dir = tempfile::tempdir().unwrap();
        let design = r##"{"color":"#F5B83D","picture":{"kind":"emoji","text":"\ud83d\udcf7; =[a]"},"x":-8}"##;
        apply(dir.path(), b"icon", Some(design)).unwrap();
        assert_eq!(current_design(dir.path()).unwrap(), design);
        // 적을 수 없는 디자인으로 바꾸면, 지금 아이콘과 맞지 않는 예전 디자인이 남지 않는다
        for bad in ["한글", "a\r\nIcon=b", &"x".repeat(1000)] {
            apply(dir.path(), b"icon", Some(design)).unwrap();
            apply(dir.path(), b"icon2", Some(bad)).unwrap();
            assert_eq!(current_design(dir.path()), None);
        }
        apply(dir.path(), b"icon", Some(design)).unwrap();
        restore(dir.path()).unwrap();
        assert_eq!(current_design(dir.path()), None);
        assert!(names(dir.path()).is_empty());
    }

    #[test]
    fn existing_settings_come_back() {
        let dir = tempfile::tempdir().unwrap();
        let ini = dir.path().join("desktop.ini");
        // 탐색기가 쓰는 UTF-16 파일. 한글 설정이 깨지지 않아야 한다.
        let text = "\u{feff}[.ShellClassInfo]\r\nInfoTip=내 설명\r\nIconFile=C:\\old.ico\r\nIconIndex=3\r\n[ViewState]\r\nMode=\r\n";
        let bytes: Vec<u8> = text.encode_utf16().flat_map(u16::to_le_bytes).collect();
        fs::write(&ini, bytes).unwrap();
        let get = |section: &str, key: &str| Ini::new(dir.path()).get(section, key);

        apply(dir.path(), b"icon", None).unwrap();
        apply(dir.path(), b"icon2", None).unwrap();
        assert_eq!(get(SHELL, "InfoTip").unwrap(), "내 설명");
        assert_eq!(get(SHELL, "IconFile"), None);
        assert!(get(SHELL, "IconResource").unwrap().starts_with(".decorate-folder-"));

        restore(dir.path()).unwrap();
        assert_eq!(get(SHELL, "InfoTip").unwrap(), "내 설명");
        assert_eq!(get(SHELL, "IconFile").unwrap(), "C:\\old.ico");
        assert_eq!(get(SHELL, "IconIndex").unwrap(), "3");
        assert_eq!(get(SHELL, "IconResource"), None);
        assert_eq!(get(OURS, "Icon"), None);
        assert_eq!(names(dir.path()), ["desktop.ini"]);
    }

    #[test]
    fn failed_apply_puts_everything_back() {
        let dir = tempfile::tempdir().unwrap();
        // desktop.ini 자리에 폴더가 있으면 설정을 쓸 수 없다
        fs::create_dir(dir.path().join("desktop.ini")).unwrap();
        assert!(apply(dir.path(), b"icon", None).is_err());
        assert_eq!(names(dir.path()), ["desktop.ini"]);
    }

    #[test]
    fn tampered_icon_name_is_never_deleted() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().join("f");
        fs::create_dir(&folder).unwrap();
        let victim = dir.path().join("victim.ico");
        fs::write(&victim, "x").unwrap();
        fs::write(folder.join("desktop.ini"), "[DecorateFolder]\r\nIcon=..\\victim.ico\r\n").unwrap();
        assert!(current_icon(&folder).is_none());
        restore(&folder).unwrap();
        assert!(victim.exists());
    }

    #[test]
    fn refuses_drives_and_system_folders() {
        assert_eq!(check(Path::new("C:\\")).unwrap_err(), "errDriveRoot");
        let windows = PathBuf::from(std::env::var_os("SystemRoot").unwrap());
        assert_eq!(check(&windows.join("System32")).unwrap_err(), "errSystemFolder");
        assert_eq!(check(Path::new("relative")).unwrap_err(), "errNotFolder");
    }
}
