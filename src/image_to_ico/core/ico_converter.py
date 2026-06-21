from pathlib import Path

from PIL import Image

from image_to_ico.domain.models import DEFAULT_ICON_SIZES
from image_to_ico.exception.errors import ConversionError


class IcoConverter:
    def __init__(self, sizes: tuple[int, ...] = DEFAULT_ICON_SIZES) -> None:
        self._sizes = sizes

    def convert(self, image: Image.Image, output_path: Path) -> None:
        resized_images = [self._resize(image, size) for size in self._sizes]
        output_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            resized_images[0].save(
                output_path,
                format="ICO",
                sizes=[(size, size) for size in self._sizes],
                append_images=resized_images[1:],
            )
        except OSError as exc:
            raise ConversionError(f"Failed to write ICO: {output_path}") from exc

    def _resize(self, image: Image.Image, size: int) -> Image.Image:
        return image.resize((size, size), Image.Resampling.LANCZOS)
