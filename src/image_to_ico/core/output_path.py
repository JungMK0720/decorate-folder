from pathlib import Path

RESULT_DIR_NAME = "result"


class OutputPathResolver:
    """Pure path calculation; directories are created by the writer, not here."""

    def resolve(self, input_path: Path, output_dir_override: Path | None = None) -> Path:
        target_dir = output_dir_override or input_path.parent / RESULT_DIR_NAME
        return target_dir / f"{input_path.stem}.ico"
