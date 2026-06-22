from pathlib import Path

from PIL import Image, ImageOps

from image_to_ico.core.shell_refresh import notify_shell_icon_updated
from image_to_ico.domain.models import DEFAULT_ICON_SIZES
from image_to_ico.exception.errors import ConversionError


class IcoConverter:
    def __init__(self, sizes: tuple[int, ...] = DEFAULT_ICON_SIZES) -> None:
        self._sizes = sizes

    def convert(self, image: Image.Image, output_path: Path) -> None:
        prepared = self._prepare_base_image(image)
        icon_frames = self._build_icon_frames(prepared)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        temp_path = output_path.with_name(f"{output_path.stem}.tmp{output_path.suffix}")
        try:
            icon_frames[-1].save(
                temp_path,
                format="ICO",
                sizes=[(size, size) for size in self._sizes],
                append_images=icon_frames[:-1],
            )
            temp_path.replace(output_path)
        except OSError as exc:
            raise ConversionError(f"Failed to write ICO: {output_path}") from exc
        finally:
            temp_path.unlink(missing_ok=True)

        notify_shell_icon_updated(output_path)

    def _build_icon_frames(self, prepared: Image.Image) -> list[Image.Image]:
        frames: list[Image.Image] = []
        for size in self._sizes:
            fitted = ImageOps.contain(prepared, (size, size), Image.Resampling.LANCZOS)
            canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
            x = (size - fitted.width) // 2
            y = (size - fitted.height) // 2
            canvas.paste(fitted, (x, y), fitted)
            frames.append(canvas)
        return frames

    def _prepare_base_image(self, image: Image.Image) -> Image.Image:
        source_had_alpha = "A" in image.getbands()
        rgba = image.convert("RGBA")
        if not source_had_alpha and self._needs_background_cleanup(rgba):
            rgba = self._remove_uniform_background(rgba)

        target = max(self._sizes)
        fitted = ImageOps.contain(rgba, (target, target), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (target, target), (0, 0, 0, 0))
        x = (target - fitted.width) // 2
        y = (target - fitted.height) // 2
        canvas.paste(fitted, (x, y), fitted)
        return canvas

    def _needs_background_cleanup(self, image: Image.Image) -> bool:
        min_alpha, max_alpha = image.getchannel("A").getextrema()
        return min_alpha == max_alpha == 255

    def _remove_uniform_background(self, image: Image.Image) -> Image.Image:
        corners = [
            image.getpixel((0, 0)),
            image.getpixel((image.width - 1, 0)),
            image.getpixel((0, image.height - 1)),
            image.getpixel((image.width - 1, image.height - 1)),
        ]

        if self._corner_variation(corners) > 40:
            return image

        bg_color = tuple(sum(pixel[idx] for pixel in corners) // 4 for idx in range(3))
        tolerance = 42

        cleaned = image.copy()
        pixels = cleaned.load()
        for y in range(cleaned.height):
            for x in range(cleaned.width):
                r, g, b, a = pixels[x, y]
                distance = ((r - bg_color[0]) ** 2 + (g - bg_color[1]) ** 2 + (b - bg_color[2]) ** 2) ** 0.5
                if distance <= tolerance:
                    pixels[x, y] = (r, g, b, 0)

        return cleaned

    def _corner_variation(self, corners: list[tuple[int, int, int, int]]) -> float:
        distances: list[float] = []
        for idx, start in enumerate(corners):
            for end in corners[idx + 1 :]:
                distances.append(
                    ((start[0] - end[0]) ** 2 + (start[1] - end[1]) ** 2 + (start[2] - end[2]) ** 2) ** 0.5
                )
        return max(distances, default=0.0)
