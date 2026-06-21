from dataclasses import dataclass
from pathlib import Path

DEFAULT_ICON_SIZES: tuple[int, ...] = (16, 32, 48, 256)


@dataclass(frozen=True)
class ConversionRequest:
    input_paths: tuple[Path, ...]
    output_dir_override: Path | None = None

    @classmethod
    def for_paths(
        cls,
        paths: list[Path] | tuple[Path, ...],
        output_dir_override: Path | None = None,
    ) -> "ConversionRequest":
        if not paths:
            raise ValueError("input_paths must not be empty")
        return cls(tuple(paths), output_dir_override)


@dataclass(frozen=True)
class ConversionResult:
    input_path: Path
    output_path: Path | None
    success: bool
    message: str = ""


@dataclass(frozen=True)
class BatchResult:
    results: tuple[ConversionResult, ...]

    @property
    def success_count(self) -> int:
        return sum(1 for result in self.results if result.success)

    @property
    def failure_count(self) -> int:
        return sum(1 for result in self.results if not result.success)
