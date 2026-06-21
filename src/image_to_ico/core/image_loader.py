from pathlib import Path

from PIL import Image

from image_to_ico.exception.errors import ConversionError

SUPPORTED_EXTENSIONS = frozenset({".png", ".jpg", ".jpeg", ".gif", ".bmp"})


class ImageLoader:
    def supports(self, path: Path) -> bool:
        return path.suffix.lower() in SUPPORTED_EXTENSIONS

    def load(self, path: Path) -> Image.Image:
        if not path.is_file():
            raise ConversionError(f"Input file not found: {path}")
        if not self.supports(path):
            raise ConversionError(
                f"Unsupported format: {path.suffix}. "
                f"Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
            )
        try:
            image = Image.open(path)
            image.load()
            return image.convert("RGBA")
        except OSError as exc:
            raise ConversionError(f"Failed to read image: {path}") from exc
