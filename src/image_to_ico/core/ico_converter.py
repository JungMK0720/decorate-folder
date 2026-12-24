from pathlib import Path

from PIL import Image, ImageOps

from image_to_ico.core.shell_refresh import notify_shell_icon_updated
from image_to_ico.domain.models import DEFAULT_ICON_SIZES
from image_to_ico.exception.errors import ConversionError


CORNER_VARIATION_LIMIT = 40
BACKGROUND_TOLERANCE = 42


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
        return [self._fit_on_square(prepared, size) for size in self._sizes]

    def _prepare_base_image(self, image: Image.Image) -> Image.Image:
        source_had_alpha = "A" in image.getbands()
        rgba = image.convert("RGBA")
        target = max(self._sizes)
        fitted = ImageOps.contain(rgba, (target, target), Image.Resampling.LANCZOS)
        if not source_had_alpha and self._needs_background_cleanup(fitted):
            fitted = self._remove_uniform_background(fitted)
        return self._center_on_square(fitted, target)

    def _fit_on_square(self, image: Image.Image, size: int) -> Image.Image:
        fitted = ImageOps.contain(image, (size, size), Image.Resampling.LANCZOS)
        return self._center_on_square(fitted, size)

    @staticmethod
    def _center_on_square(image: Image.Image, size: int) -> Image.Image:
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.paste(image, ((size - image.width) // 2, (size - image.height) // 2), image)
        return canvas

    @staticmethod
    def _needs_background_cleanup(image: Image.Image) -> bool:
        min_alpha, max_alpha = image.getchannel("A").getextrema()
        return min_alpha == max_alpha == 255

    def _remove_uniform_background(self, image: Image.Image) -> Image.Image:
        corners = [
            image.getpixel((0, 0)),
            image.getpixel((image.width - 1, 0)),
            image.getpixel((0, image.height - 1)),
            image.getpixel((image.width - 1, image.height - 1)),
        ]
        if self._corner_variation(corners) > CORNER_VARIATION_LIMIT:
            return image

        bg_color = tuple(sum(pixel[idx] for pixel in corners) // 4 for idx in range(3))
        cleaned = image.copy()
        pixels = cleaned.load()
        width, height = cleaned.size

        def is_background(x: int, y: int) -> bool:
            return _color_distance(pixels[x, y], bg_color) <= BACKGROUND_TOLERANCE

        # Flood fill from the border so enclosed areas of the same color
        # (e.g. white details inside the icon) stay opaque.
        border = {(x, y) for x in range(width) for y in (0, height - 1)}
        border |= {(x, y) for x in (0, width - 1) for y in range(height)}
        stack = [point for point in border if is_background(*point)]
        visited = set(stack)
        while stack:
            x, y = stack.pop()
            r, g, b, _ = pixels[x, y]
            pixels[x, y] = (r, g, b, 0)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (
                    0 <= nx < width
                    and 0 <= ny < height
                    and (nx, ny) not in visited
                    and is_background(nx, ny)
                ):
                    visited.add((nx, ny))
                    stack.append((nx, ny))
        return cleaned

    @staticmethod
    def _corner_variation(corners: list[tuple[int, int, int, int]]) -> float:
        return max(
            (
                _color_distance(start, end)
                for idx, start in enumerate(corners)
                for end in corners[idx + 1 :]
            ),
            default=0.0,
        )


def _color_distance(a: tuple[int, ...], b: tuple[int, ...]) -> float:
    return sum((a[idx] - b[idx]) ** 2 for idx in range(3)) ** 0.5
