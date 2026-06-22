from __future__ import annotations

import sys
from pathlib import Path


def notify_shell_icon_updated(path: Path) -> None:
    """Ask Windows Explorer to refresh cached icons for a saved ICO path."""
    if sys.platform != "win32":
        return

    import ctypes

    shell32 = ctypes.windll.shell32
    shcne_updateitem = 0x00002000
    shcnf_pathw = 0x0005
    shcnf_flushnowait = 0x2000
    flags = shcnf_pathw | shcnf_flushnowait

    resolved = str(path.resolve())
    shell32.SHChangeNotify(shcne_updateitem, flags, resolved, None)

    parent = str(path.parent.resolve())
    if parent != resolved:
        shell32.SHChangeNotify(shcne_updateitem, flags, parent, None)
