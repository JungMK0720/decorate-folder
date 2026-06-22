from pathlib import Path

from image_to_ico.core.conversion_service import ConversionService
from image_to_ico.domain.models import BatchResult, ConversionRequest


class BatchService:
    def __init__(self, conversion_service: ConversionService | None = None) -> None:
        self._conversion_service = conversion_service or ConversionService()

    def find_existing_outputs(self, request: ConversionRequest) -> list[Path]:
        existing: list[Path] = []
        for input_path in request.input_paths:
            output_path = self._conversion_service.resolve_output_path(
                input_path,
                request.output_dir_override,
            )
            if output_path.is_file():
                existing.append(output_path)
        return existing

    def convert_all(self, request: ConversionRequest) -> BatchResult:
        results = [
            self._conversion_service.convert_one(path, request.output_dir_override)
            for path in request.input_paths
        ]
        return BatchResult(tuple(results))
