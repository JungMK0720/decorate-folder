from pathlib import Path

from image_to_ico.core.ico_converter import IcoConverter
from image_to_ico.core.image_loader import ImageLoader
from image_to_ico.core.output_path import OutputPathResolver
from image_to_ico.domain.models import ConversionResult
from image_to_ico.exception.errors import ConversionError


class ConversionService:
    def __init__(
        self,
        image_loader: ImageLoader | None = None,
        ico_converter: IcoConverter | None = None,
        output_path_resolver: OutputPathResolver | None = None,
    ) -> None:
        self._image_loader = image_loader or ImageLoader()
        self._ico_converter = ico_converter or IcoConverter()
        self._output_path_resolver = output_path_resolver or OutputPathResolver()

    def resolve_output_path(
        self,
        input_path: Path,
        output_dir_override: Path | None = None,
    ) -> Path:
        return self._output_path_resolver.resolve(input_path, output_dir_override)

    def convert_one(
        self,
        input_path: Path,
        output_dir_override: Path | None = None,
    ) -> ConversionResult:
        try:
            image = self._image_loader.load(input_path)
            output_path = self._output_path_resolver.resolve(input_path, output_dir_override)
            self._ico_converter.convert(image, output_path)
            return ConversionResult(
                input_path=input_path,
                output_path=output_path,
                success=True,
                message="Converted successfully",
            )
        except ConversionError as exc:
            return ConversionResult(
                input_path=input_path,
                output_path=None,
                success=False,
                message=str(exc),
            )
