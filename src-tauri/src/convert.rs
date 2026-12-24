//! 그림 파일을 ICO 파일로 바꾼다. 원본과 이미 있는 파일은 건드리지 않고, 새 폴더를 만들어 담는다.

use crate::icon;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;

const FOLDER: &str = "ICO";

#[derive(Serialize, Deserialize)]
pub struct Job {
    picture: PathBuf,
    ico: PathBuf,
}

/// 놓은 그림과 폴더 바로 안의 그림을 모아, 저마다 저장할 곳을 정한다. 아직 아무것도 만들지 않는다.
pub fn plan(paths: Vec<PathBuf>) -> Vec<Job> {
    let mut pictures = Vec::new();
    for path in paths {
        if path.is_dir() {
            let mut inside: Vec<_> =
                fs::read_dir(&path).into_iter().flatten().flatten().map(|e| e.path()).collect();
            inside.sort();
            pictures.append(&mut inside);
        } else {
            pictures.push(path);
        }
    }
    let mut seen = HashSet::new();
    pictures.retain(|p| {
        let already_ico = p.extension().is_some_and(|e| e.eq_ignore_ascii_case("ico"));
        icon::is_picture(p) && !already_ico && p.is_file() && seen.insert(p.clone())
    });

    let mut folders = HashMap::new();
    let mut taken = HashSet::new();
    let mut jobs = Vec::new();
    for picture in pictures {
        let (Some(parent), Some(name)) = (picture.parent(), picture.file_stem()) else { continue };
        let folder = folders
            .entry(parent.to_path_buf())
            .or_insert_with(|| parent.join(unused(FOLDER, |name| parent.join(name).exists())))
            .clone();
        // a.jpg와 a.png처럼 이름이 같은 그림도 하나씩 남긴다. Windows는 대소문자를 가리지 않는다.
        let name = unused(&name.to_string_lossy(), |name| taken.contains(&folder.join(name.to_lowercase())));
        taken.insert(folder.join(name.to_lowercase()));
        jobs.push(Job { ico: folder.join(name + ".ico"), picture });
    }
    jobs
}

pub fn make(job: &Job) -> Result<(), String> {
    let ico = icon::encode_ico(&icon::square(&icon::open(&job.picture)?))?;
    let folder = job.ico.parent().ok_or("errNotFolder")?;
    fs::create_dir_all(folder)
        .and_then(|()| File::create_new(&job.ico)?.write_all(&ico))
        .map_err(|e| e.to_string())
}

/// `이름`, `이름 (2)`, `이름 (3)`… 가운데 아직 쓰이지 않은 첫 번째
fn unused(name: &str, used: impl Fn(&str) -> bool) -> String {
    let mut candidate = name.to_string();
    let mut n = 1;
    while used(&candidate) {
        n += 1;
        candidate = format!("{name} ({n})");
    }
    candidate
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{Rgba, RgbaImage};
    use std::path::Path;

    fn picture(path: &Path, w: u32, h: u32) {
        RgbaImage::from_pixel(w, h, Rgba([200, 40, 90, 255])).save(path).unwrap();
    }

    fn names(jobs: &[Job], root: &Path) -> Vec<String> {
        jobs.iter().map(|j| j.ico.strip_prefix(root).unwrap().to_string_lossy().replace('\\', "/")).collect()
    }

    #[test]
    fn turns_every_picture_in_a_folder_into_ico() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        picture(&root.join("가족.png"), 60, 40);
        picture(&root.join("bird.bmp"), 40, 60);
        fs::write(root.join("메모.txt"), "글").unwrap();
        fs::create_dir(root.join("안쪽")).unwrap();
        picture(&root.join("안쪽/깊은 그림.png"), 10, 10);

        let jobs = plan(vec![root.into()]);
        assert_eq!(names(&jobs, root), ["ICO/bird.ico", "ICO/가족.ico"]);
        assert!(!root.join("ICO").exists());
        jobs.iter().for_each(|job| make(job).unwrap());

        let made = image::open(root.join("ICO/가족.ico")).unwrap().into_rgba8();
        assert_eq!(made.dimensions(), (256, 256));
        // 가로로 긴 그림이라 위아래는 투명하고 가운데는 그림이다
        assert_eq!(made.get_pixel(128, 5)[3], 0);
        assert_eq!(made.get_pixel(128, 128), &Rgba([200, 40, 90, 255]));
    }

    #[test]
    fn never_overwrites_anything() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        for name in ["a.png", "A.bmp", "a (2).gif"] {
            picture(&root.join(name), 8, 8);
        }
        fs::create_dir(root.join("ico")).unwrap();
        fs::write(root.join("이미 ICO.ico"), "x").unwrap();

        let file = root.join("a.png");
        let jobs = plan(vec![root.into(), file]);
        assert_eq!(names(&jobs, root), ["ICO (2)/A.ico", "ICO (2)/a (2).ico", "ICO (2)/a (3).ico"]);
        make(&jobs[0]).unwrap();
        assert!(make(&jobs[0]).is_err());
    }

    #[test]
    fn reports_broken_pictures_without_leaving_a_folder() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("깨짐.jpg"), "그림이 아님").unwrap();
        let jobs = plan(vec![dir.path().into()]);
        assert_eq!(jobs.len(), 1);
        assert_eq!(make(&jobs[0]).unwrap_err(), "errPicture");
        assert!(!dir.path().join("ICO").exists());
    }
}
