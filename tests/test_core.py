from pathlib import Path

import pytest
from PIL import Image, ImageDraw

from image_to_ico.core.batch_service import BatchService
from image_to_ico.core.conversion_service import ConversionService
from image_to_ico.core.image_loader import ImageLoader
from image_to_ico.core.ico_converter import IcoConverter
from image_to_ico.core.output_path import OutputPathResolver
from image_to_ico.domain.models import ConversionRequest


def write_png(path: Path, size: int = 64, color: tuple[int, int, int, int] = (255, 0, 0, 255)) -> None:
    image = Image.new("RGBA", (size, size), color)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG")


def make_donut_image() -> Image.Image:
    """White background, blue ring, and a white hole enclosed by the ring."""
    image = Image.new("RGB", (256, 256), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    draw.ellipse((48, 48, 208, 208), fill=(30, 90, 200))
    draw.ellipse((98, 98, 158, 158), fill=(255, 255, 255))
    return image


def load_largest_ico_frame(path: Path) -> Image.Image:
    with Image.open(path) as ico:
        ico.load()
        return ico.convert("RGBA")


class TestImageLoader:
    def test_supports_common_extensions(self) -> None:
        loader = ImageLoader()
        assert loader.supports(Path("a.png"))
        assert loader.supports(Path("a.JPG"))
        assert not loader.supports(Path("a.pdf"))

    def test_loads_png(self, tmp_path: Path) -> None:
        png_path = tmp_path / "sample.png"
        write_png(png_path)
        image = ImageLoader().load(png_path)
        assert image.size == (64, 64)

    def test_keeps_source_mode(self, tmp_path: Path) -> None:
        jpg_path = tmp_path / "photo.jpg"
        Image.new("RGB", (32, 32), (255, 255, 255)).save(jpg_path, format="JPEG")
        png_path = tmp_path / "alpha.png"
        write_png(png_path)

        loader = ImageLoader()

        assert loader.load(jpg_path).mode == "RGB"
        assert loader.load(png_path).mode == "RGBA"

    def test_collect_supported_paths_from_files_and_folder(self, tmp_path: Path) -> None:
        folder = tmp_path / "photos"
        folder.mkdir()
        write_png(folder / "a.png")
        write_png(folder / "b.jpg")
        (folder / "notes.txt").write_text("skip", encoding="utf-8")
        single = tmp_path / "solo.gif"
        write_png(single)

        loader = ImageLoader()
        collected = loader.collect_supported_paths([single, folder, tmp_path / "missing.png"])

        assert collected == [single, folder / "a.png", folder / "b.jpg"]


class TestOutputPathResolver:
    def test_default_result_directory(self, tmp_path: Path) -> None:
        input_path = tmp_path / "photos" / "icon.png"
        write_png(input_path)
        output = OutputPathResolver().resolve(input_path)
        assert output == tmp_path / "photos" / "result" / "icon.ico"
        assert not output.parent.exists()

    def test_override_directory(self, tmp_path: Path) -> None:
        input_path = tmp_path / "icon.png"
        write_png(input_path)
        override = tmp_path / "custom"
        output = OutputPathResolver().resolve(input_path, override)
        assert output == override / "icon.ico"


class TestIcoConverter:
    def test_writes_multi_size_ico(self, tmp_path: Path) -> None:
        image = Image.new("RGBA", (128, 128), (0, 0, 255, 255))
        output = tmp_path / "out.ico"
        IcoConverter().convert(image, output)
        assert output.is_file()
        with Image.open(output) as ico:
            assert ico.format == "ICO"

    def test_preserves_aspect_with_transparent_padding(self, tmp_path: Path) -> None:
        image = Image.new("RGBA", (220, 110), (255, 0, 0, 255))
        output = tmp_path / "wide.ico"

        IcoConverter().convert(image, output)

        frame = load_largest_ico_frame(output)
        assert frame.size == (256, 256)
        assert frame.getpixel((0, 0))[3] == 0
        assert frame.getpixel((255, 255))[3] == 0
        assert frame.getpixel((128, 128))[3] > 0

    def test_removes_uniform_corner_background(self, tmp_path: Path) -> None:
        image = Image.new("RGB", (256, 256), (40, 120, 220))
        draw = ImageDraw.Draw(image)
        draw.ellipse((48, 48, 208, 208), fill=(245, 245, 245))
        output = tmp_path / "bg_removed.ico"

        IcoConverter().convert(image, output)

        frame = load_largest_ico_frame(output)
        assert frame.getpixel((0, 0))[3] == 0
        assert frame.getpixel((128, 128))[3] == 255

    def test_keeps_enclosed_area_matching_background(self, tmp_path: Path) -> None:
        output = tmp_path / "donut.ico"

        IcoConverter().convert(make_donut_image(), output)

        frame = load_largest_ico_frame(output)
        assert frame.getpixel((0, 0))[3] == 0
        assert frame.getpixel((128, 60))[3] == 255
        assert frame.getpixel((128, 128))[3] == 255

    def test_keeps_opaque_background_when_source_has_alpha(self, tmp_path: Path) -> None:
        image = Image.new("RGBA", (256, 256), (255, 255, 255, 255))
        ImageDraw.Draw(image).rectangle((80, 80, 176, 176), fill=(200, 0, 0, 255))
        output = tmp_path / "opaque_alpha.ico"

        IcoConverter().convert(image, output)

        frame = load_largest_ico_frame(output)
        assert frame.getpixel((0, 0))[3] == 255

    def test_builds_each_icon_size_frame(self) -> None:
        converter = IcoConverter()
        prepared = Image.new("RGBA", (256, 256), (10, 120, 200, 255))
        frames = converter._build_icon_frames(prepared)
        assert [frame.size for frame in frames] == [(16, 16), (32, 32), (48, 48), (256, 256)]

    def test_overwrites_existing_ico(self, tmp_path: Path) -> None:
        output = tmp_path / "icon.ico"
        IcoConverter().convert(Image.new("RGBA", (64, 64), (255, 0, 0, 255)), output)
        IcoConverter().convert(Image.new("RGBA", (64, 64), (0, 255, 0, 255)), output)

        frame = load_largest_ico_frame(output)
        assert frame.getpixel((32, 32))[:3] == (0, 255, 0)
        assert not (tmp_path / "icon.tmp.ico").exists()


class TestConversionService:
    def test_converts_png_to_result_folder(self, tmp_path: Path) -> None:
        input_path = tmp_path / "folder" / "cat.png"
        write_png(input_path)
        result = ConversionService().convert_one(input_path)
        assert result.success
        assert result.output_path == tmp_path / "folder" / "result" / "cat.ico"
        assert result.output_path.is_file()

    def test_removes_background_from_jpg(self, tmp_path: Path) -> None:
        input_path = tmp_path / "logo.jpg"
        make_donut_image().save(input_path, format="JPEG", quality=95)

        result = ConversionService().convert_one(input_path)

        assert result.success
        frame = load_largest_ico_frame(result.output_path)
        assert frame.getpixel((0, 0))[3] == 0
        assert frame.getpixel((128, 128))[3] == 255


class TestBatchService:
    def test_converts_multiple_files(self, tmp_path: Path) -> None:
        path_a = tmp_path / "a" / "one.png"
        path_b = tmp_path / "b" / "two.png"
        write_png(path_a)
        write_png(path_b)
        request = ConversionRequest.for_paths([path_a, path_b])
        batch = BatchService().convert_all(request)
        assert batch.success_count == 2
        assert batch.failure_count == 0
        assert (tmp_path / "a" / "result" / "one.ico").is_file()
        assert (tmp_path / "b" / "result" / "two.ico").is_file()

    def test_partial_failure(self, tmp_path: Path) -> None:
        valid = tmp_path / "ok.png"
        write_png(valid)
        missing = tmp_path / "missing.png"
        request = ConversionRequest.for_paths([valid, missing])
        batch = BatchService().convert_all(request)
        assert batch.success_count == 1
        assert batch.failure_count == 1

    def test_find_existing_outputs(self, tmp_path: Path) -> None:
        path_a = tmp_path / "a.png"
        path_b = tmp_path / "b.png"
        write_png(path_a)
        write_png(path_b)
        service = BatchService()
        first = service.convert_all(ConversionRequest.for_paths([path_a]))
        assert first.success_count == 1

        request = ConversionRequest.for_paths([path_a, path_b])
        existing = service.find_existing_outputs(request)
        assert existing == [tmp_path / "result" / "a.ico"]

    def test_find_existing_outputs_does_not_create_directories(self, tmp_path: Path) -> None:
        path = tmp_path / "a.png"
        write_png(path)
        BatchService().find_existing_outputs(ConversionRequest.for_paths([path]))
        assert not (tmp_path / "result").exists()
