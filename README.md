# Image to ICO Converter

> **상태:** 설계 확정 — **Python + GUI** 구현 단계  
> **코드:** 아직 없음

Windows 폴더 아이콘용 — 로컬 이미지 → 다중 해상도 ICO (배치, `result/` 저장).

## Tech Stack (v1.0)

| | |
|--|--|
| Language | Python 3.11+ |
| ICO | Pillow |
| GUI | CustomTkinter |
| Test | pytest |

근거: [docs/05-tech-stack-decision.md](docs/05-tech-stack-decision.md) (ADR)

## v1.0 Scope

**Must:** FR-01 입력 · FR-02 변환 · FR-03 result/ · FR-06 배치 · **GUI**  
**Should:** FR-05 드래그앤드롭  
**제외:** FR-04 미리보기 (v1.1+ 옵션)

## Docs

| 문서 | 내용 |
|------|------|
| [01-project-overview.md](docs/01-project-overview.md) | As-Is/To-Be, MVP |
| [02-functional-requirements.md](docs/02-functional-requirements.md) | FR |
| [03-non-functional-requirements.md](docs/03-non-functional-requirements.md) | NFR |
| [04-ui-strategy.md](docs/04-ui-strategy.md) | GUI 확정 |
| [05-tech-stack-decision.md](docs/05-tech-stack-decision.md) | ADR |
| [07-class-diagram.md](docs/07-class-diagram.md) | Class Diagram |
| [06-development-workflow.md](docs/06-development-workflow.md) | Git · 방법론 |

## Run

```powershell
pip install -r requirements.txt
pytest -q

# GUI 실행 (프로젝트 루트에서, PyCharm은 src를 Sources Root로 지정)
python -m image_to_ico
```
