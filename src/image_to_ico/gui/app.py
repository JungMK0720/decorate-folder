from pathlib import Path
from tkinter import filedialog, messagebox

import customtkinter as ctk

from image_to_ico.core.batch_service import BatchService
from image_to_ico.core.image_loader import SUPPORTED_EXTENSIONS, ImageLoader
from image_to_ico.domain.models import BatchResult, ConversionRequest
from image_to_ico.gui.drop_handler import enable_windows_drop

SUPPORTED_GLOB = [
    ("Images", " ".join(f"*{ext}" for ext in sorted(SUPPORTED_EXTENSIONS))),
    ("All files", "*.*"),
]
DEFAULT_OUTPUT_TEXT = "출력: 각 원본 폴더/result/"

APPEARANCE_MODES = ("System", "Light", "Dark")


class AppWindow:
    def __init__(self) -> None:
        self._batch_service = BatchService()
        self._image_loader = ImageLoader()
        self._selected_paths: list[Path] = []
        self._output_override: Path | None = None

        ctk.set_appearance_mode("System")
        ctk.set_default_color_theme("blue")

        self._root = ctk.CTk()
        self._root.title("Image to ICO Converter")
        self._root.geometry("640x520")
        self._root.minsize(520, 420)

        self._build_layout()
        self._enable_drag_and_drop()

    def _build_layout(self) -> None:
        header_row = ctk.CTkFrame(self._root, fg_color="transparent")
        header_row.pack(fill="x", padx=16, pady=(16, 8))

        ctk.CTkLabel(
            header_row,
            text="Image to ICO Converter",
            font=ctk.CTkFont(size=20, weight="bold"),
        ).pack(side="left")

        self._appearance_menu = ctk.CTkOptionMenu(
            header_row,
            values=list(APPEARANCE_MODES),
            command=self.on_appearance_change,
        )
        self._appearance_menu.set("System")
        self._appearance_menu.pack(side="right")

        button_row = ctk.CTkFrame(self._root, fg_color="transparent")
        button_row.pack(fill="x", padx=16, pady=8)

        ctk.CTkButton(button_row, text="파일 선택…", command=self.on_select_files).pack(
            side="left", padx=(0, 8)
        )
        ctk.CTkButton(
            button_row, text="출력 폴더…", command=self.on_select_output_dir
        ).pack(side="left", padx=(0, 8))
        ctk.CTkButton(
            button_row, text="출력 기본값", command=self.on_reset_output_dir
        ).pack(side="left", padx=(0, 8))
        ctk.CTkButton(button_row, text="변환", command=self.on_convert).pack(side="left", padx=(0, 8))
        ctk.CTkButton(button_row, text="닫기", command=self.on_close).pack(side="right")

        self._drop_zone = ctk.CTkFrame(
            self._root,
            border_width=2,
            border_color=("gray70", "gray35"),
        )
        self._drop_zone.pack(fill="x", padx=16, pady=(0, 8))
        ctk.CTkLabel(
            self._drop_zone,
            text="이미지 파일 또는 폴더를 여기에 끌어다 놓으세요",
            font=ctk.CTkFont(size=13),
        ).pack(padx=16, pady=12)

        self._files_label = ctk.CTkLabel(
            self._root,
            text="선택된 파일: 없음",
            anchor="w",
            justify="left",
        )
        self._files_label.pack(fill="x", padx=16, pady=(0, 4))

        self._output_label = ctk.CTkLabel(
            self._root,
            text=DEFAULT_OUTPUT_TEXT,
            anchor="w",
            justify="left",
        )
        self._output_label.pack(fill="x", padx=16, pady=(0, 8))

        self._log = ctk.CTkTextbox(self._root, wrap="word")
        self._log.pack(fill="both", expand=True, padx=16, pady=(0, 16))
        self._log.configure(state="disabled")
        self._append_log("파일을 선택하거나 끌어다 놓은 뒤 [변환]을 누르세요.")

    def _enable_drag_and_drop(self) -> None:
        enable_windows_drop(self._root, self.on_drop_paths)
        enable_windows_drop(self._drop_zone, self.on_drop_paths)

    def on_drop_paths(self, dropped_paths: list[Path]) -> None:
        collected = self._image_loader.collect_supported_paths(dropped_paths)
        if not collected:
            self._append_log("드롭: 지원하는 이미지 파일이 없습니다.")
            return

        known = {path.resolve() for path in self._selected_paths}
        new_paths = [path for path in collected if path not in known]
        self._selected_paths.extend(new_paths)
        added = len(new_paths)

        self._update_files_label()
        self._append_log(f"드롭: {added}개 파일 추가 (총 {len(self._selected_paths)}개)")

    def on_appearance_change(self, mode: str) -> None:
        ctk.set_appearance_mode(mode)

    def on_close(self) -> None:
        self._root.destroy()

    def on_select_files(self) -> None:
        selected = filedialog.askopenfilenames(
            title="변환할 이미지 선택",
            filetypes=SUPPORTED_GLOB,
        )
        if not selected:
            return
        self._selected_paths = [Path(path) for path in selected]
        self._update_files_label()
        self._append_log(f"선택: {len(self._selected_paths)}개 파일")

    def on_select_output_dir(self) -> None:
        selected = filedialog.askdirectory(title="ICO 저장 폴더")
        if not selected:
            return
        self._output_override = Path(selected)
        self._output_label.configure(text=f"출력: {self._output_override}")

    def on_reset_output_dir(self) -> None:
        self._output_override = None
        self._output_label.configure(text=DEFAULT_OUTPUT_TEXT)

    def on_convert(self) -> None:
        if not self._selected_paths:
            self._append_log("오류: 변환할 파일을 먼저 선택하세요.")
            return

        request = ConversionRequest.for_paths(
            self._selected_paths,
            self._output_override,
        )
        if not self._confirm_overwrite(request):
            return

        batch_result = self._batch_service.convert_all(request)
        self._show_batch_result(batch_result)

    def _confirm_overwrite(self, request: ConversionRequest) -> bool:
        existing = self._batch_service.find_existing_outputs(request)
        if not existing:
            return True

        preview = "\n".join(f"  • {path}" for path in existing[:5])
        if len(existing) > 5:
            preview += f"\n  … 외 {len(existing) - 5}개"

        confirmed = messagebox.askyesno(
            "파일 덮어쓰기",
            (
                "다음 ICO 파일이 이미 있습니다.\n\n"
                f"{preview}\n\n"
                "덮어쓸까요?\n"
                "(폴더 아이콘으로 쓰는 파일이면 탐색기 캐시가 갱신됩니다.)"
            ),
            parent=self._root,
        )
        if not confirmed:
            self._append_log("취소: 기존 ICO 파일을 덮어쓰지 않았습니다.")
        return confirmed

    def _show_batch_result(self, batch_result: BatchResult) -> None:
        self._append_log(
            f"완료 — 성공 {batch_result.success_count} / "
            f"실패 {batch_result.failure_count}"
        )
        for result in batch_result.results:
            if result.success:
                self._append_log(f"OK  {result.input_path.name} → {result.output_path}")
            else:
                self._append_log(f"FAIL {result.input_path.name} — {result.message}")

    def _update_files_label(self) -> None:
        count = len(self._selected_paths)
        if count == 1:
            text = f"선택된 파일: {self._selected_paths[0].name}"
        else:
            text = f"선택된 파일: {count}개"
        self._files_label.configure(text=text)

    def _append_log(self, message: str) -> None:
        self._log.configure(state="normal")
        self._log.insert("end", message + "\n")
        self._log.see("end")
        self._log.configure(state="disabled")

    def run(self) -> None:
        self._root.mainloop()


def main() -> None:
    AppWindow().run()
