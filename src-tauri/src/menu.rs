//! 탐색기에서 폴더를 우클릭했을 때 나오는 메뉴에 이 앱을 넣고 뺀다.
//!
//! 지금 Windows 계정의 레지스트리만 고치므로 관리자 권한이 필요 없다. 앱을 지울 때는 installer.nsh가 뺀다.

use crate::folder::wide;
use std::path::Path;
use std::ptr::null_mut;
use windows_sys::Win32::Foundation::{APPMODEL_ERROR_NO_PACKAGE, ERROR_FILE_NOT_FOUND, ERROR_SUCCESS};
use windows_sys::Win32::Storage::Packaging::Appx::GetCurrentPackageFullName;
use windows_sys::Win32::System::Registry::{RegDeleteTreeW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ};

/// 스토어에서 받은 앱이 고친 레지스트리는 탐색기에 보이지 않아서, 그때는 쓸 수 없다.
pub fn available() -> bool {
    let mut length = 0;
    unsafe { GetCurrentPackageFullName(&mut length, null_mut()) == APPMODEL_ERROR_NO_PACKAGE }
}

/// 메뉴에 `label`이라는 이름으로 넣는다. 이미 있으면 이름과 앱 위치를 새로 고친다.
pub fn add(id: &str, label: &str, app: &Path) -> Result<(), String> {
    let app = app.display();
    let key = key(id);
    set(&key, "", label)?;
    set(&key, "Icon", &format!("\"{app}\",0"))?;
    set(&format!("{key}\\command"), "", &format!("\"{app}\" \"%1\""))
}

pub fn remove(id: &str) -> Result<(), String> {
    match unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, wide(key(id)).as_ptr()) } {
        ERROR_FILE_NOT_FOUND => Ok(()),
        code => check(code),
    }
}

fn key(id: &str) -> String {
    format!("Software\\Classes\\Directory\\shell\\{id}")
}

fn set(key: &str, name: &str, value: &str) -> Result<(), String> {
    let value = wide(value);
    check(unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            wide(key).as_ptr(),
            wide(name).as_ptr(),
            REG_SZ,
            value.as_ptr().cast(),
            (value.len() * 2) as u32,
        )
    })
}

fn check(code: u32) -> Result<(), String> {
    match code {
        ERROR_SUCCESS => Ok(()),
        code => Err(std::io::Error::from_raw_os_error(code as i32).to_string()),
    }
}
