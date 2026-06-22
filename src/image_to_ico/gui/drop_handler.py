from __future__ import annotations

from collections.abc import Callable, Sequence
from pathlib import Path


def enable_windows_drop(target, on_paths: Callable[[list[Path]], None]) -> None:
    import windnd

    def _on_drop(files: Sequence[str | bytes]) -> None:
        paths = [_decode_dropped_path(item) for item in files]
        on_paths(paths)

    windnd.hook_dropfiles(target, func=_on_drop)


def _decode_dropped_path(item: str | bytes) -> Path:
    if isinstance(item, bytes):
        return Path(item.decode("utf-8"))
    return Path(item)
