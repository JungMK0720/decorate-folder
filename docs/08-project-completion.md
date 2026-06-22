# 08 — 프로젝트 완료 기록

> **작성:** 정민규  
> **종료 버전:** v1.1.0 (`git tag v1.1.0`)  
> **상태:** 개발 종료 (v2 미착수)

---

## 1. 이 프로젝트를 만든 이유

폴더 아이콘을 바꾸려면 결국 `.ico`가 필요한데, 웹 변환기는 한 장씩만 되고 파일을 서버에 올려야 해서 마음에 안 들었다. Python으로 이미지 처리를 해본 적도 있고, Java/Spring 쪽 포트폴리오와는 겹치지 않는 **로컬 데스크톱 유틸**로 하나 끝까지 만들어 보자고 했다.

처음에 AI가 Java/Spring 구조를 임의로 깔아 둔 적이 있어서, 그때 전부 걷어내고 **문서부터 다시** 시작했다. 이후로는 문서 합의 → 브랜치 → 구현 순서를 지켰다.

---

## 2. 진행 순서 (실제로 한 일)

### 2.1 기획·설계

- As-Is / To-Be 정리: 웹 변환기 불편 → 로컬·배치·`result/` 저장
- FR/NFR 분리, MVP v1.0 범위 확정 (미리보기·폴더 자동 적용은 제외)
- GUI 확정, Python + Pillow + CustomTkinter ADR 작성
- 클래스 다이어그램으로 `gui → core → domain` 구조 고정

### 2.2 구현

| 단계 | 브랜치 | 내용 |
|------|--------|------|
| 코어 | `feature/core-conversion` | ImageLoader, IcoConverter, result/ 경로, 배치, pytest |
| GUI | `feature/gui` | CustomTkinter, 파일 선택·변환·로그 |
| 품질 | `feature/ico-quality-fix` | 비율 유지, 투명 패딩, 배경 제거, 16/32/48/256 프레임 |
| UX | (동일 브랜치) | 닫기, System/Light/Dark |
| 패키징 | `feature/exe-packaging` | PyInstaller, `ImageToIco.exe` |
| FR-05 | `feature/drag-drop` | windnd 드래그앤드롭 |
| v1.1 | `feature/v1.1-overwrite-shell-refresh` | 덮어쓰기 확인, 아이콘 캐시 갱신, 로그 읽기 전용 |

커밋은 기능 단위로 나눴고, `main`에는 동작하는 상태만 merge 했다.

### 2.3 테스트·배포

- 코어 pytest 14개 (변환 품질, 배치, 덮어쓰기 탐지 포함)
- `scripts/build_exe.ps1`로 exe 빌드 (~18MB, Python 미설치 환경에서 실행)

---

## 3. 개발하면서 막혔던 부분

### ICO 품질

처음 변환 결과가 깨져 보였다. 원인은 정사각형으로 늘려 버린 것과, Pillow로 ICO 저장할 때 **16px 프레임을 먼저** 넣어서 다중 해상도가 파일에 안 들어가던 것. 256px을 첫 프레임으로 두고 나머지를 `append_images`로 붙이는 방식으로 고쳤다.

### 폴더 아이콘이 안 바뀌는 현상

같은 경로의 ICO를 덮어쓰면 파일 미리보기는 새 이미지인데 탐색기 폴더 아이콘은 예전 그대로인 경우가 있었다. Windows 아이콘 캐시 문제였다. v1.1에서 덮어쓰기 확인 대화상자, 임시 파일 경유 저장, `SHChangeNotify`를 넣었다. 100% 보장은 Windows 쪽 한계가 있지만 체감상 대부분 해결된다.

### exe / Python 실행

`python -m .\image_to_ico\`처럼 경로를 넘기면 안 되고, `PYTHONPATH=src` 후 `python -m image_to_ico`로 모듈 이름만 써야 한다. README에 잘못된 예시도 적어 뒀다.

---

## 4. 최종적으로 되는 일

- PNG/JPG/JPEG/GIF/BMP → 16·32·48·256px ICO
- 여러 파일 배치 변환
- 기본 저장 위치 `{원본폴더}/result/`, 출력 폴더 변경 가능
- 파일 선택 + 드래그앤드롭(파일·폴더)
- 덮어쓰기 전 확인, 탐색기 캐시 갱신 시도
- GUI (밝기/다크), exe 배포

**의도적으로 안 한 것**

| 항목 | 이유 |
|------|------|
| FR-04 미리보기 | 탐색기에서 ICO 확인 가능, 범위 축소 |
| FR-07 폴더 아이콘 자동 적용 | v2 후보. ICO 파일은 디스크에 남아야 함 (`desktop.ini` 참조) |
| macOS/Linux | Windows 전용으로 범위 고정 |

---

## 5. 폴더 구조 (최종)

```
src/image_to_ico/
  domain/     ConversionRequest, ConversionResult
  core/       변환·배치·경로·shell_refresh
  gui/        AppWindow, drop_handler
  exception/
tests/
docs/         00~08
scripts/      build_exe.ps1, ImageToIco.spec
assets/       app_icon.ico
```

GUI는 `BatchService`만 호출하고, 변환 로직은 `core`에만 있다.

---

## 6. 포트폴리오에서 말할 때

- 요구사항 문서로 범위를 고정한 뒤 MVP만 구현했다.
- 코어를 먼저 테스트하고 GUI를 붙였다.
- Pillow·Windows 캐시 같은 **플랫폼 이슈**를 직접 조사해 반영했다.
- PyInstaller까지 해서 **배포 가능한 산출물**로 마쳤다.

Spring/Java 메인과 역할이 겹치지 않는 **사이드 프로젝트**로 두는 게 맞다.

---

## 7. 이후에 손댄다면 (참고만, 미약속)

- v2: FR-07 `desktop.ini`로 폴더 아이콘 원클릭 적용
- v1.2+: 변환 미리보기

**2026-06-22 기준으로 v1.1.0에서 개발을 종료한다.**
