from collections.abc import Iterable
from pathlib import Path

from PIL import Image

from image_to_ico.exception.errors import ConversionError

SUPPORTED_EXTENSIONS = frozenset({".png", ".jpg", ".jpeg", ".gif", ".bmp"})


class ImageLoader:
    def supports(self, path: Path) -> bool:
        return path.suffix.lower() in SUPPORTED_EXTENSIONS

    def collect_supported_paths(self, paths: Iterable[Path]) -> list[Path]:
        collected: list[Path] = []
        seen: set[Path] = set()

        for path in paths:
            resolved = path.resolve()
            if resolved.is_file():
                if self.supports(resolved) and resolved not in seen:
                    collected.append(resolved)
                    seen.add(resolved)
                continue

            if resolved.is_dir():
                for child in sorted(resolved.iterdir()):
                    if not child.is_file() or not self.supports(child):
                        continue
                    child_resolved = child.resolve()
                    if child_resolved not in seen:
                        collected.append(child_resolved)
                        seen.add(child_resolved)

        return collected

    def load(self, path: Path) -> Image.Image:
        if not path.is_file():
            raise ConversionError(f"Input file not found: {path}")
        if not self.supports(path):
            raise ConversionError(
                f"Unsupported format: {path.suffix}. "
                f"Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
            )
        # Keep the source mode: IcoConverter decides background cleanup by whether
        # the source had an alpha channel, which an early RGBA convert would erase.
        try:
            with Image.open(path) as image:
                image.load()
                return image.copy()
        except OSError as exc:
            raise ConversionError(f"Failed to read image: {path}") from exc
