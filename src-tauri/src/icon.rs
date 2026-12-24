//! 그림 한 장을 폴더 아이콘(여러 크기가 든 ICO)으로 바꾼다. 운영체제와 무관하다.

use image::codecs::ico::{IcoEncoder, IcoFrame};
use image::imageops::{self, FilterType};
use image::{DynamicImage, ExtendedColorType, ImageDecoder, ImageReader, Limits, Rgba, RgbaImage};
use serde::Deserialize;
use std::io::Cursor;
use std::path::Path;

pub const SIZES: [u32; 9] = [256, 128, 64, 48, 40, 32, 24, 20, 16];
pub const EXTENSIONS: [&str; 7] = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "ico"];

/// 읽은 뒤 원본을 이 크기로 줄여 둔다. 조절할 때마다 큰 사진을 다시 계산하지 않기 위해서다.
const WORK: u32 = 768;
/// 완성 그림을 그리는 크기. 256보다 크게 그린 뒤 줄여서 가장자리를 매끄럽게 한다.
const MASTER: u32 = 512;

const CORNER_VARIATION_LIMIT: f32 = 40.0;
const BACKGROUND_TOLERANCE: f32 = 42.0;

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Style {
    /// 그림만 아이콘으로 쓴다
    Plain,
    /// 폴더 모양 앞면에 그림을 얹는다
    Folder,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    pub style: Style,
    /// 폴더 색. `#rrggbb`
    pub color: String,
    /// 그림 크기 비율. 0.3~1.0
    pub scale: f32,
    pub remove_background: bool,
}

/// 불러온 그림. 줄여 둔 원본과, 지울 배경이 있으면 배경을 지운 그림을 함께 갖는다.
pub struct Source {
    original: RgbaImage,
    cleaned: Option<RgbaImage>,
}

impl Source {
    pub fn open(path: &Path) -> Result<Self, String> {
        let mut reader =
            ImageReader::open(path).and_then(|r| r.with_guessed_format()).map_err(|e| e.to_string())?;
        let mut limits = Limits::default();
        limits.max_image_width = Some(20_000);
        limits.max_image_height = Some(20_000);
        limits.max_alloc = Some(1024 * 1024 * 1024);
        reader.limits(limits);
        let mut decoder = reader.into_decoder().map_err(|e| e.to_string())?;
        let orientation = decoder.orientation().map_err(|e| e.to_string())?;
        let mut image = DynamicImage::from_decoder(decoder).map_err(|e| e.to_string())?;
        image.apply_orientation(orientation);
        Ok(Self::new(image.into_rgba8()))
    }

    pub fn new(image: RgbaImage) -> Self {
        let (w, h) = image.dimensions();
        let original = if w.max(h) > WORK { fit(&image, WORK) } else { image };
        let cleaned = remove_uniform_background(&original);
        Self { original, cleaned }
    }

    /// 지울 수 있는 단색 배경이 있는가
    pub fn has_background(&self) -> bool {
        self.cleaned.is_some()
    }
}

/// 정한 모양대로 `MASTER` 크기의 그림을 만든다.
pub fn compose(source: &Source, look: &Look) -> Result<RgbaImage, String> {
    let color = parse_color(&look.color)?;
    let picture = match (&source.cleaned, look.remove_background) {
        (Some(cleaned), true) => cleaned,
        _ => &source.original,
    };
    let scale = if look.scale.is_finite() { look.scale.clamp(0.3, 1.0) } else { 1.0 };
    let mut canvas = RgbaImage::new(MASTER, MASTER);
    match look.style {
        Style::Plain => {
            let fitted = fit(picture, (MASTER as f32 * scale) as u32);
            center(&mut canvas, &fitted, MASTER / 2, MASTER / 2);
        }
        Style::Folder => {
            draw_folder(&mut canvas, color);
            // 폴더 앞면의 가운데에 앞면 높이를 넘지 않게 놓는다
            let fitted = fit_within(picture, (400.0 * scale) as u32, (270.0 * scale) as u32);
            center(&mut canvas, &fitted, MASTER / 2, 297);
        }
    }
    Ok(canvas)
}

pub fn encode_ico(master: &RgbaImage) -> Result<Vec<u8>, String> {
    let frames = SIZES
        .iter()
        .map(|&size| {
            let small = resize(master, size, size);
            IcoFrame::as_png(small.as_raw(), size, size, ExtendedColorType::Rgba8)
        })
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    let mut out = Cursor::new(Vec::new());
    IcoEncoder::new(&mut out).encode_images(&frames).map_err(|e| e.to_string())?;
    Ok(out.into_inner())
}

pub fn encode_png(image: &RgbaImage) -> Result<Vec<u8>, String> {
    let mut out = Cursor::new(Vec::new());
    image.write_to(&mut out, image::ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok(out.into_inner())
}

fn parse_color(text: &str) -> Result<[f32; 3], String> {
    let hex = text.strip_prefix('#').filter(|h| h.len() == 6 && h.is_ascii()).ok_or("bad color")?;
    let value = u32::from_str_radix(hex, 16).map_err(|_| "bad color")?;
    Ok([(value >> 16) as f32, (value >> 8 & 255) as f32, (value & 255) as f32])
}

// ---- 크기 바꾸기 ----

fn fit(image: &RgbaImage, size: u32) -> RgbaImage {
    fit_within(image, size, size)
}

fn fit_within(image: &RgbaImage, max_w: u32, max_h: u32) -> RgbaImage {
    let (w, h) = image.dimensions();
    let ratio = (max_w as f32 / w as f32).min(max_h as f32 / h as f32);
    let size = |v: u32| ((v as f32 * ratio).round() as u32).max(1);
    resize(image, size(w), size(h))
}

/// 투명한 픽셀에 남은 색이 가장자리로 번지지 않도록 알파를 곱한 채로 줄인다.
fn resize(image: &RgbaImage, w: u32, h: u32) -> RgbaImage {
    if image.dimensions() == (w, h) {
        return image.clone();
    }
    let mut premultiplied = image::Rgba32FImage::new(image.width(), image.height());
    for (to, from) in premultiplied.pixels_mut().zip(image.pixels()) {
        let a = from[3] as f32 / 255.0;
        // resize는 실수 색을 0~1로 자르므로 그 범위로 맞춘다
        let c = |v: u8| v as f32 / 255.0 * a;
        *to = Rgba([c(from[0]), c(from[1]), c(from[2]), a]);
    }
    let small = imageops::resize(&premultiplied, w, h, FilterType::CatmullRom);
    let mut out = RgbaImage::new(w, h);
    for (to, from) in out.pixels_mut().zip(small.pixels()) {
        let a = from[3].clamp(0.0, 1.0);
        if a > 0.0 {
            let c = |v: f32| (v / a * 255.0).round().clamp(0.0, 255.0) as u8;
            *to = Rgba([c(from[0]), c(from[1]), c(from[2]), (a * 255.0).round() as u8]);
        }
    }
    out
}

fn center(canvas: &mut RgbaImage, image: &RgbaImage, cx: u32, cy: u32) {
    let x = cx as i64 - image.width() as i64 / 2;
    let y = cy as i64 - image.height() as i64 / 2;
    imageops::overlay(canvas, image, x, y);
}

// ---- 폴더 그리기 ----

fn draw_folder(canvas: &mut RgbaImage, color: [f32; 3]) {
    let shade = |f: f32| color.map(|c| if f > 1.0 { c + (255.0 - c) * (f - 1.0) } else { c * f });
    // 뒷면 위쪽의 탭, 뒷면, 앞면 순서로 겹친다
    round_rect(canvas, [24.0, 62.0, 236.0, 180.0], 26.0, shade(0.78), shade(0.78));
    round_rect(canvas, [24.0, 96.0, 488.0, 420.0], 26.0, shade(0.80), shade(0.74));
    round_rect(canvas, [24.0, 142.0, 488.0, 452.0], 28.0, shade(1.22), shade(0.96));
}

/// 위에서 아래로 색이 바뀌는 둥근 사각형. `area`는 왼쪽, 위, 오른쪽, 아래.
fn round_rect(canvas: &mut RgbaImage, area: [f32; 4], radius: f32, top: [f32; 3], bottom: [f32; 3]) {
    let [left, up, right, down] = area;
    let (cx, cy) = ((left + right) / 2.0, (up + down) / 2.0);
    let (hw, hh) = ((right - left) / 2.0 - radius, (down - up) / 2.0 - radius);
    for y in up as u32..down as u32 {
        let t = (y as f32 - up) / (down - up);
        let color = [0, 1, 2].map(|i| top[i] + (bottom[i] - top[i]) * t);
        for x in left as u32..right as u32 {
            let dx = ((x as f32 + 0.5 - cx).abs() - hw).max(0.0);
            let dy = ((y as f32 + 0.5 - cy).abs() - hh).max(0.0);
            let cover = (radius - dx.hypot(dy) + 0.5).clamp(0.0, 1.0);
            if cover > 0.0 {
                let [r, g, b] = color.map(|c| c.round() as u8);
                image::Pixel::blend(canvas.get_pixel_mut(x, y), &Rgba([r, g, b, (cover * 255.0) as u8]));
            }
        }
    }
}

// ---- 배경 지우기 ----

fn distance(a: [f32; 3], b: [f32; 3]) -> f32 {
    (0..3).map(|i| (a[i] - b[i]).powi(2)).sum::<f32>().sqrt()
}

fn rgb(p: &Rgba<u8>) -> [f32; 3] {
    [p[0] as f32, p[1] as f32, p[2] as f32]
}

/// 네 모서리 색이 비슷한 불투명 그림에서, 테두리와 이어진 배경만 투명하게 만든다.
/// 안쪽에 갇힌 같은 색(흰 눈, 흰 글자 등)은 남는다. 지울 것이 없으면 `None`.
fn remove_uniform_background(image: &RgbaImage) -> Option<RgbaImage> {
    let (w, h) = image.dimensions();
    if w < 2 || h < 2 || image.pixels().any(|p| p[3] != 255) {
        return None;
    }
    let corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)].map(|(x, y)| rgb(image.get_pixel(x, y)));
    if corners.iter().any(|a| corners.iter().any(|b| distance(*a, *b) > CORNER_VARIATION_LIMIT)) {
        return None;
    }
    let background = [0, 1, 2].map(|i| corners.iter().map(|c| c[i]).sum::<f32>() / 4.0);
    let mut out = image.clone();
    let mut stack: Vec<(u32, u32)> = (0..w).flat_map(|x| [(x, 0), (x, h - 1)]).collect();
    stack.extend((0..h).flat_map(|y| [(0, y), (w - 1, y)]));
    let mut kept = (w * h) as usize;
    while let Some((x, y)) = stack.pop() {
        let pixel = out.get_pixel_mut(x, y);
        if pixel[3] == 0 || distance(rgb(pixel), background) > BACKGROUND_TOLERANCE {
            continue;
        }
        pixel[3] = 0;
        kept -= 1;
        if x > 0 {
            stack.push((x - 1, y));
        }
        if y > 0 {
            stack.push((x, y - 1));
        }
        if x + 1 < w {
            stack.push((x + 1, y));
        }
        if y + 1 < h {
            stack.push((x, y + 1));
        }
    }
    // 전부 배경색인 그림은 지우면 아무것도 남지 않는다
    (kept > 0).then(|| trim(&out))
}

/// 투명해진 여백을 잘라 그림이 아이콘에 꽉 차게 한다.
fn trim(image: &RgbaImage) -> RgbaImage {
    let (mut left, mut top, mut right, mut bottom) = (u32::MAX, u32::MAX, 0, 0);
    for (x, y, _) in image.enumerate_pixels().filter(|(_, _, p)| p[3] > 0) {
        (left, top) = (left.min(x), top.min(y));
        (right, bottom) = (right.max(x), bottom.max(y));
    }
    imageops::crop_imm(image, left, top, right - left + 1, bottom - top + 1).to_image()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn look(style: Style, remove_background: bool) -> Look {
        Look { style, color: "#f5b83d".into(), scale: 1.0, remove_background }
    }

    /// 흰 바탕 위 파란 고리. 가운데는 바탕과 같은 흰색이다.
    fn ring() -> RgbaImage {
        RgbaImage::from_fn(200, 200, |x, y| {
            let d = (x as f32 - 100.0).hypot(y as f32 - 100.0);
            if (40.0..80.0).contains(&d) {
                Rgba([20, 60, 200, 255])
            } else {
                Rgba([255, 255, 255, 255])
            }
        })
    }

    #[test]
    fn removes_only_background_connected_to_border() {
        let source = Source::new(ring());
        assert!(source.has_background());
        let out = compose(&source, &look(Style::Plain, true)).unwrap();
        assert_eq!(out.get_pixel(2, 2)[3], 0);
        assert_eq!(out.get_pixel(256, 256), &Rgba([255, 255, 255, 255]));
    }

    #[test]
    fn removed_margin_does_not_shrink_the_picture() {
        let out = compose(&Source::new(ring()), &look(Style::Plain, true)).unwrap();
        // 원본에서 여백이 양쪽 20픽셀씩 있었지만 고리는 끝까지 닿아야 한다
        assert!(out.get_pixel(4, 256)[3] > 200 && out.get_pixel(507, 256)[3] > 200);
    }

    #[test]
    fn keeps_background_when_turned_off() {
        let out = compose(&Source::new(ring()), &look(Style::Plain, false)).unwrap();
        assert_eq!(out.get_pixel(2, 2)[3], 255);
    }

    #[test]
    fn leaves_transparent_photo_and_flat_images_alone() {
        let mut transparent = ring();
        transparent.get_pixel_mut(5, 5)[3] = 0;
        assert!(!Source::new(transparent).has_background());
        let photo = RgbaImage::from_fn(100, 100, |x, _| Rgba([(x * 2) as u8, 0, 0, 255]));
        assert!(!Source::new(photo).has_background());
        let flat = RgbaImage::from_pixel(50, 50, Rgba([9, 9, 9, 255]));
        assert!(!Source::new(flat).has_background());
    }

    #[test]
    fn keeps_aspect_ratio_with_transparent_padding() {
        let wide = RgbaImage::from_pixel(200, 100, Rgba([255, 0, 0, 255]));
        let out = compose(&Source::new(wide), &look(Style::Plain, true)).unwrap();
        assert_eq!(out.get_pixel(256, 10)[3], 0);
        assert_eq!(out.get_pixel(256, 256), &Rgba([255, 0, 0, 255]));
    }

    #[test]
    fn resizing_does_not_bleed_hidden_color() {
        // 투명한 쪽에 숨은 초록색이 빨간 가장자리에 섞이면 안 된다
        let image =
            RgbaImage::from_fn(
                64,
                64,
                |x, _| {
                    if x < 31 {
                        Rgba([255, 0, 0, 255])
                    } else {
                        Rgba([0, 255, 0, 0])
                    }
                },
            );
        assert!(resize(&image, 16, 16).pixels().all(|p| p[1] == 0));
    }

    #[test]
    fn ico_holds_every_size() {
        let master = compose(&Source::new(ring()), &look(Style::Folder, true)).unwrap();
        let ico = encode_ico(&master).unwrap();
        assert_eq!(u16::from_le_bytes([ico[4], ico[5]]) as usize, SIZES.len());
        let largest = image::load_from_memory_with_format(&ico, image::ImageFormat::Ico).unwrap();
        assert_eq!((largest.width(), largest.height()), (256, 256));
        for (i, size) in SIZES.iter().enumerate() {
            assert_eq!(ico[6 + i * 16] as u32, size % 256);
        }
    }

    #[test]
    fn opens_real_files_and_reports_broken_ones() {
        let dir = tempfile::tempdir().unwrap();
        let jpg = dir.path().join("사진.jpg");
        DynamicImage::ImageRgba8(ring()).into_rgb8().save(&jpg).unwrap();
        assert!(Source::open(&jpg).unwrap().has_background());
        let broken = dir.path().join("a.png");
        std::fs::write(&broken, b"not an image").unwrap();
        assert!(Source::open(&broken).is_err());
    }

    #[test]
    fn rejects_bad_color_and_survives_odd_scale() {
        let source = Source::new(ring());
        let mut l = look(Style::Folder, true);
        l.scale = f32::NAN;
        assert!(compose(&source, &l).is_ok());
        l.color = "red".into();
        assert!(compose(&source, &l).is_err());
    }
}
