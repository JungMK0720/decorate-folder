# 07 — Class Diagram

> **상태:** v1.0 개념 설계 (구현 전)  
> **도구:** [class-diagram.puml](class-diagram.puml) — PlantUML  
> **근거:** [02-functional-requirements.md](02-functional-requirements.md) · [05-tech-stack-decision.md](05-tech-stack-decision.md)

---

## 1. 이 다이어그램의 역할

| | |
|--|--|
| **목적** | FR을 **코드 모듈(클래스)** 로 나누기 — 구현 전 합의 |
| **수준** | 개념(Class Diagram) — 메서드·파일명은 구현 시 소폭 변경 가능 |
| **전제** | Use Case **그림** 없음 — FR·UC **표**([02](02-functional-requirements.md) §4)로 대체 |

---

## 2. 레이어 구조

```
gui/          → AppWindow          (사용자 입력·결과 표시)
  ↓ uses
core/         → BatchService       (FR-06)
              → ConversionService  (FR-01~03 오케스트레이션)
              → ImageLoader        (FR-01)
              → IcoConverter       (FR-02)
              → OutputPathResolver (FR-03)
  ↓ uses
domain/       → ConversionRequest, ConversionResult, BatchResult, IconSize
exception/    → ConversionError
```

**규칙:** `gui`는 `core`만 import. `core`는 `gui`를 모름. `domain`은 다른 패키지에 의존하지 않음.

---

## 3. 클래스 ↔ FR 매핑

| 클래스 | FR | 책임 |
|--------|-----|------|
| `ImageLoader` | FR-01 | PNG/JPG 등 읽기, 형식 검증 |
| `IcoConverter` | FR-02 | 다중 해상도 리사이즈 + ICO 저장 (Pillow) |
| `OutputPathResolver` | FR-03 | `{원본폴더}/result/{이름}.ico`, override, 폴더 생성 |
| `ConversionService` | FR-01~03 | 단일 파일 변환 흐름 조합 |
| `BatchService` | FR-06 | 여러 `input_paths` 순회, `BatchResult` 수집 |
| `AppWindow` | FR-01, FR-06 | 파일 선택, 변환 버튼, 결과 로그 |
| `AppWindow.on_drop_files` | FR-05 (Should) | 드래그앤드롭 — v1 일정 있으면 |

**v1.0 없음:** 미리보기 클래스(FR-04), `FolderIconApplier`(FR-07, v2)

---

## 4. 주요 흐름 (Scenario 요약 — Sequence 대신)

### UC-04 배치 변환 (Must)

```
사용자 → AppWindow.on_convert()
       → BatchService.convert_all(ConversionRequest)
       → [각 path] ConversionService.convert()
            → ImageLoader.load(path)
            → OutputPathResolver.resolve(path, override)
            → IcoConverter.convert(image, ico_path)
       → BatchResult → AppWindow.show_batch_result()
```

일부 실패 시: `ConversionResult.success=False` + `message` — GUI는 성공/실패 개수 표시.

---

## 5. 파일 ↔ 클래스 (예상)

| Python 모듈 | 클래스 |
|-------------|--------|
| `src/core/image_loader.py` | `ImageLoader` |
| `src/core/ico_converter.py` | `IcoConverter` |
| `src/core/output_path.py` | `OutputPathResolver` |
| `src/core/conversion_service.py` | `ConversionService` |
| `src/core/batch_service.py` | `BatchService` |
| `src/domain/models.py` | `ConversionRequest`, `ConversionResult`, `BatchResult`, `IconSize` |
| `src/gui/app.py` | `AppWindow` |
| `src/exception/errors.py` | `ConversionError` |

---

## 6. PlantUML 보는 방법

1. [plantuml.com/plantuml](https://www.plantuml.com/plantuml) 에 `class-diagram.puml` 붙여넣기  
2. VS Code/Cursor 확장 **PlantUML**  
3. draw.io에서 PlantUML import

---

## 7. 다음 단계

1. [ ] `docs/07-coding-conventions.md` (짧게)
2. [ ] `feature/core-conversion` 브랜치
3. [ ] `domain` → `core` 순으로 구현 + pytest
