# Image to ICO Converter

> **상태:** v1 MVP 구현 중 (core + GUI)  
> **코드:** `src/image_to_ico/`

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
**Should:** FR-05 드래그앤드롭 ✅  
**제외:** FR-04 미리보기 (v1.1+ 옵션) · FR-07 폴더 아이콘 적용 (v2)

### v1.1 (버그·UX 개선)

- ICO **덮어쓰기 확인** 대화상자
- 저장 후 Windows **아이콘 캐시 갱신** (`SHChangeNotify`)
- 로그 창 **읽기 전용**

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
# 프로젝트 루트에서 (이미지를 ico로 바꾸는 프로젝트 폴더)
pip install -r requirements.txt
pytest -q

# GUI 실행 — -m 뒤에는 폴더 경로가 아니라 모듈 이름만
$env:PYTHONPATH = "src"
python -m image_to_ico
```

**PyCharm:** `src` 폴더 → Mark Directory as **Sources Root** → Run `image_to_ico.__main__`

| 잘못된 예 | 이유 |
|-----------|------|
| `python -m .\image_to_ico\` | `-m`은 **경로**가 아니라 **모듈 이름**만 허용 |
| `src` 안에서 `-m .\image_to_ico\` | 위와 동일 → `Relative module names not supported` |

| 올바른 예 | |
|-----------|--|
| `$env:PYTHONPATH="src"; python -m image_to_ico` | 프로젝트 **루트**에서 |
| `cd src` 후 `python -m image_to_ico` | `src`가 import 경로에 포함될 때 |

## Windows exe 빌드 (배포용 실행 파일)

Python 소스를 **PyInstaller**로 묶어 `ImageToIco.exe`를 만듭니다.  
(용어: 아래 **「패키징」** = 이 단계. `모듈`은 소스 코드 단위, `프로그램화`는 일반 표현.)

```powershell
python -m venv .venv
.\scripts\build_exe.ps1
# 결과: dist\ImageToIco.exe (약 18MB, Python 설치 불필요)
```

| 용어 | 의미 (이 프로젝트) |
|------|-------------------|
| **모듈** | `image_to_ico` 같은 Python 코드 묶음 (`python -m image_to_ico`로 실행) |
| **빌드(Build)** | 소스를 실행 가능한 산출물로 **만드는 과정** 전체 |
| **패키징(Packaging)** | 빌드 결과를 **배포 가능한 형태**(여기서는 단일 exe)로 묶는 것 |
| **배포(Distribution)** | 사용자에게 exe를 **전달**하는 단계 (GitHub Release 등) |

- **exe 아이콘:** `assets/app_icon.ico` 교체 후 재빌드 ([assets/README.md](assets/README.md))
- **제목 표시줄(× □):** Windows 기본 — CustomTkinter는 **앱 본문**만 테마 변경
- **밝기/다크:** GUI 우측 상단 **System / Light / Dark**
