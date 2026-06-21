from pathlib import Path

RESULT_DIR_NAME = "result"


class OutputPathResolver:
    def resolve(self, input_path: Path, output_dir_override: Path | None = None) -> Path:
        output_name = f"{input_path.stem}.ico"
        if output_dir_override is not None:
            target_dir = output_dir_override
        else:
            target_dir = input_path.parent / RESULT_DIR_NAME
        target_dir.mkdir(parents=True, exist_ok=True)
        return target_dir / output_name
