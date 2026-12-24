# Image to ICO Converter

> **v1.1.0** · Windows 로컬 ICO 변환기 · **개발 종료**

PNG/JPG 등 이미지를 Windows 폴더 아이콘용 다중 해상도 `.ico`로 바꾼다.  
여러 장 한 번에 변환하고, 기본적으로 `{원본 폴더}/result/`에 저장한다. 인터넷·업로드 불필요.

**개발자:** 정민규  
**완료 기록:** [docs/08-project-completion.md](docs/08-project-completion.md)

---

## As-Is → To-Be (요약)

| 기존 (As-Is) | 이 프로그램 (To-Be) |
|--------------|---------------------|
| 웹 변환기, 한 장씩 | 로컬 배치 변환 |
| 해상도 직접 맞춤 | 16/32/48/256 자동 포함 |
| 저장 위치 매번 지정 | 기본 `result/` |
| 파일 업로드·신뢰 이슈 | PC 안에서만 처리 |

---

## 기능 (v1.1.0)

- 입력: PNG, JPG, JPEG, GIF, BMP (파일 선택 · 드래그앤드롭)
- 출력: 다중 해상도 ICO, `result/` 또는 지정 폴더
- 단색 배경 자동 투명화: 알파 없는 이미지(JPG 등)는 테두리에서 이어진 배경만 제거
- 배치 변환, 성공/실패 로그
- 덮어쓰기 전 확인, Windows 아이콘 캐시 갱신
- GUI: System / Light / Dark
- exe: `dist\ImageToIco.exe` (PyInstaller)

**범위 밖 (의도적):** 미리보기, 폴더 아이콘 자동 적용(v2), macOS/Linux

---

## Tech Stack

| | |
|--|--|
| Python 3.11+ | Pillow, CustomTkinter, windnd |
| Test | pytest |
| Package | PyInstaller |

ADR: [docs/05-tech-stack-decision.md](docs/05-tech-stack-decision.md)

---

## 실행

```powershell
# 프로젝트 루트
pip install -r requirements.txt
$env:PYTHONPATH = "src"
python -m image_to_ico
```

```powershell
pytest -q
```

**PyCharm:** `src` → Sources Root → `image_to_ico.__main__` 실행

| 잘못된 예 | `python -m .\image_to_ico\` (경로 불가, 모듈 이름만) |

---

## exe 빌드

```powershell
python -m venv .venv
.\scripts\build_exe.ps1
# → dist\ImageToIco.exe
```

exe 아이콘 변경: `assets/app_icon.ico` 교체 후 재빌드 ([assets/README.md](assets/README.md))

---

## 문서

| 문서 | 내용 |
|------|------|
| [08-project-completion.md](docs/08-project-completion.md) | **완료 기록·회고** |
| [01-project-overview.md](docs/01-project-overview.md) | Overview, MVP |
| [02-functional-requirements.md](docs/02-functional-requirements.md) | FR |
| [06-development-workflow.md](docs/06-development-workflow.md) | Git, 방법론 |
| [01-requirements.md](docs/01-requirements.md) | docs 목차 |

---

## 버전

| Tag | 내용 |
|-----|------|
| v1.1.0 | FR-05, 덮어쓰기·캐시, 로그 읽기 전용, 프로젝트 종료 |
| (이전) | v1.0 MVP — 코어, GUI, 품질, exe |
