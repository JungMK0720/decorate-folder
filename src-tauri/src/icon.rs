//! 사진을 읽어 배경을 지우고, 완성된 그림을 여러 크기가 든 ICO로 바꾼다. 운영체제와 무관하다.

use image::codecs::ico::{IcoEncoder, IcoFrame};
use image::imageops::{self, FilterType};
use image::{
    DynamicImage, ExtendedColorType, ImageDecoder, ImageReader, ImageResult, Limits, Rgba, RgbaImage,
};
use std::fs::File;
use std::io::{BufRead, BufReader, Cursor, Seek};
use std::path::Path;

pub const SIZES: [u32; 9] = [256, 128, 64, 48, 40, 32, 24, 20, 16];
pub const EXTENSIONS: [&str; 7] = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "ico"];

/// 읽은 뒤 원본을 이 크기로 줄여 둔다. 조절할 때마다 큰 사진을 다시 계산하지 않기 위해서다.
const WORK: u32 = 768;
/// 화면이 보내는 완성 그림의 크기
pub const MASTER: u32 = 1024;

const CORNER_VARIATION_LIMIT: f32 = 40.0;
const BACKGROUND_TOLERANCE: f32 = 42.0;

/// 불러온 사진. 줄여 둔 원본과, 지울 배경이 있으면 배경을 지운 그림을 함께 갖는다.
pub struct Source {
    pub original: RgbaImage,
    pub cleaned: Option<RgbaImage>,
}

impl Source {
    pub fn open(path: &Path) -> Result<Self, String> {
        open(path).map(Self::new)
    }

    /// 붙여넣은 그림처럼 파일이 없는 것
    pub fn read(bytes: &[u8]) -> Result<Self, String> {
        load(Cursor::new(bytes)).map(Self::new)
    }

    fn new(original: RgbaImage) -> Self {
        let cleaned = remove_uniform_background(&original);
        Self { original, cleaned }
    }
}

/// 사진을 똑바로 돌려 읽고, 크면 [`WORK`]까지 줄인다.
pub fn open(path: &Path) -> Result<RgbaImage, String> {
    load(BufReader::new(File::open(path).map_err(|_| "errPicture")?))
}

fn load(file: impl BufRead + Seek) -> Result<RgbaImage, String> {
    decode(file).map(|image| shrink(image.into_rgba8())).map_err(|_| "errPicture".into())
}

fn decode(file: impl BufRead + Seek) -> ImageResult<DynamicImage> {
    let mut reader = ImageReader::new(file).with_guessed_format()?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(20_000);
    limits.max_image_height = Some(20_000);
    limits.max_alloc = Some(1024 * 1024 * 1024);
    reader.limits(limits);
    let mut decoder = reader.into_decoder()?;
    let orientation = decoder.orientation()?;
    let mut image = DynamicImage::from_decoder(decoder)?;
    // 큰 사진은 빠른 방법으로 먼저 대강 줄여 시간과 메모리를 아낀다. 투명한 곳에 숨은 색은 번지므로 뺀다.
    if !image.color().has_alpha() && image.width().max(image.height()) > WORK * 3 {
        image = image.thumbnail(WORK * 2, WORK * 2);
    }
    image.apply_orientation(orientation);
    Ok(image)
}

/// 이름만 보고 읽을 수 있는 그림인지 가린다.
pub fn is_picture(path: &Path) -> bool {
    let extension = path.extension().and_then(|e| e.to_str()).unwrap_or_default().to_lowercase();
    EXTENSIONS.contains(&extension.as_str())
}

/// 비율을 지키며 정사각형 가운데에 놓는다. 남는 곳은 투명하다.
pub fn square(image: &RgbaImage) -> RgbaImage {
    let (w, h) = image.dimensions();
    let side = w.max(h);
    let mut out = RgbaImage::new(side, side);
    imageops::replace(&mut out, image, ((side - w) / 2).into(), ((side - h) / 2).into());
    out
}

/// 화면이 보낸 완성 그림(PNG)을 읽는다.
pub fn read_master(png: &[u8]) -> Result<RgbaImage, String> {
    let mut reader = ImageReader::with_format(Cursor::new(png), image::ImageFormat::Png);
    let mut limits = Limits::default();
    limits.max_image_width = Some(MASTER);
    limits.max_image_height = Some(MASTER);
    reader.limits(limits);
    let image = reader.decode().map_err(|e| e.to_string())?.into_rgba8();
    if image.dimensions() == (MASTER, MASTER) {
        Ok(image)
    } else {
        Err("bad size".into())
    }
}

pub fn encode_ico(master: &RgbaImage) -> Result<Vec<u8>, String> {
    // 큰 그림에서 매번 줄이면 느리므로, 가장 큰 크기를 만든 뒤 나머지는 거기서 줄인다
    let largest = resize(master, SIZES[0], SIZES[0]);
    let frames = SIZES
        .iter()
        .map(|&size| {
            let small = resize(&largest, size, size);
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

// ---- 크기 바꾸기 ----

fn shrink(image: RgbaImage) -> RgbaImage {
    let (w, h) = image.dimensions();
    if w.max(h) <= WORK {
        return image;
    }
    let ratio = WORK as f32 / w.max(h) as f32;
    let size = |v: u32| ((v as f32 * ratio).round() as u32).max(1);
    resize(&image, size(w), size(h))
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
    use image::{codecs::jpeg::JpegEncoder, ImageEncoder, RgbImage};

    const WHITE: Rgba<u8> = Rgba([255, 255, 255, 255]);

    /// 흰 바탕 위 파란 고리. 가운데는 바탕과 같은 흰색이고 여백은 20픽셀씩이다.
    fn ring() -> RgbaImage {
        RgbaImage::from_fn(200, 200, |x, y| {
            let d = (x as f32 - 99.5).hypot(y as f32 - 99.5);
            if (40.0..80.0).contains(&d) {
                Rgba([20, 60, 200, 255])
            } else {
                WHITE
            }
        })
    }

    #[test]
    fn removes_only_background_connected_to_border_and_trims_margin() {
        let source = Source::new(ring());
        assert_eq!(source.original, ring());
        let cleaned = source.cleaned.unwrap();
        assert_eq!(cleaned.dimensions(), (160, 160));
        assert_eq!(cleaned.get_pixel(1, 1)[3], 0);
        assert_eq!(cleaned.get_pixel(80, 80), &WHITE);
    }

    #[test]
    fn leaves_transparent_photo_and_flat_images_alone() {
        let mut transparent = ring();
        transparent.get_pixel_mut(5, 5)[3] = 0;
        assert!(Source::new(transparent).cleaned.is_none());
        let photo = RgbaImage::from_fn(100, 100, |x, _| Rgba([(x * 2) as u8, 0, 0, 255]));
        assert!(Source::new(photo).cleaned.is_none());
        let flat = RgbaImage::from_pixel(50, 50, Rgba([9, 9, 9, 255]));
        assert!(Source::new(flat).cleaned.is_none());
    }

    #[test]
    fn shrinks_big_pictures_keeping_ratio_and_color() {
        let small = shrink(RgbaImage::from_pixel(1536, 768, Rgba([255, 0, 0, 255])));
        assert_eq!(small.dimensions(), (768, 384));
        assert_eq!(small.get_pixel(300, 200), &Rgba([255, 0, 0, 255]));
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
        let master = RgbaImage::from_pixel(MASTER, MASTER, Rgba([10, 200, 30, 255]));
        let ico = encode_ico(&read_master(&encode_png(&master).unwrap()).unwrap()).unwrap();
        assert_eq!(u16::from_le_bytes([ico[4], ico[5]]) as usize, SIZES.len());
        for (i, size) in SIZES.iter().enumerate() {
            assert_eq!(ico[6 + i * 16] as u32, size % 256);
        }
        let largest =
            image::load_from_memory_with_format(&ico, image::ImageFormat::Ico).unwrap().into_rgba8();
        assert_eq!(largest.dimensions(), (256, 256));
        assert_eq!(largest.get_pixel(128, 128), &Rgba([10, 200, 30, 255]));
    }

    #[test]
    fn rejects_wrong_master() {
        assert!(read_master(b"nope").is_err());
        assert!(read_master(&encode_png(&RgbaImage::new(10, 10)).unwrap()).is_err());
        assert!(read_master(&encode_png(&RgbaImage::new(2048, 2048)).unwrap()).is_err());
    }

    #[test]
    fn opens_real_files_and_reports_broken_ones() {
        let dir = tempfile::tempdir().unwrap();
        let jpg = dir.path().join("사진.jpg");
        DynamicImage::ImageRgba8(ring()).into_rgb8().save(&jpg).unwrap();
        assert!(Source::open(&jpg).unwrap().cleaned.is_some());
        assert!(Source::read(&std::fs::read(&jpg).unwrap()).unwrap().cleaned.is_some());
        assert!(Source::read(b"not an image").is_err());
        let broken = dir.path().join("a.png");
        std::fs::write(&broken, b"not an image").unwrap();
        assert!(Source::open(&broken).is_err());
    }

    #[test]
    fn big_phone_photos_stand_upright() {
        // 폰을 세워 찍은 사진은 누운 채 저장되고, 시계 방향으로 돌려 보라는 표시(6)가 붙는다
        let mark = b"II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0";
        let lying = RgbImage::from_fn(3000, 1500, |x, _| {
            image::Rgb(if x < 1500 { [220, 0, 0] } else { [0, 0, 220] })
        });
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("사진.jpg");
        let mut encoder = JpegEncoder::new(std::fs::File::create(&path).unwrap());
        encoder.set_exif_metadata(mark.to_vec()).unwrap();
        encoder.encode_image(&lying).unwrap();

        let photo = open(&path).unwrap();
        assert_eq!(photo.dimensions(), (384, 768));
        let near = |y: u32, color: [f32; 3]| distance(rgb(photo.get_pixel(192, y)), color) < 10.0;
        assert!(near(100, [220.0, 0.0, 0.0]) && near(667, [0.0, 0.0, 220.0]));
    }
}
