# 01 — Project Overview

> **상태:** v1.0 MVP 확정  
> **관련 문서:** [02-functional-requirements.md](02-functional-requirements.md) · [03-non-functional-requirements.md](03-non-functional-requirements.md)

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|------|------|
| **프로젝트명** | Image to ICO Converter |
| **한 줄 설명** | Windows 폴더 아이콘용 — 로컬에서 이미지를 다중 해상도 ICO로 변환하는 데스크톱 프로그램 |
| **유형** | Windows 로컬 데스크톱 유틸리티 |
| **목적** | 웹 변환기의 불편(신뢰·접근·1장 제한·오프라인)을 개선하고, 직접 만들며 학습 |
| **API/서버** | 없음 (로컬 파일 처리만) |

### 한 줄 요약 (사용자 관점)

> "내 사진·스크린샷을 Windows 폴더 아이콘용 ICO로, 확장자 걱정 없이 **로컬에서** 변환하고, **여러 장**도 한 번에 **result/** 폴더에 저장하고 싶다."

---

## 2. 요구사항 분석 — As-Is / To-Be

### As-Is (현재)

| # | 문제 | 유형 |
|---|------|------|
| A1 | Windows 폴더 아이콘이 기본 노란 폴더로 통일 | 환경 |
| A2 | PNG/JPG 등을 폴더 아이콘으로 쓰려면 `.ico` 필요 | 형식 |
| A3 | 온라인·기존 프로그램 의존, 형식·해상도를 직접 맞춰야 함 | 사용성 |
| A4 | 존재하는 서비스는 **한 장씩만** 변환 | 기능 제한 |
| A5 | 웹 서비스는 **인터넷** 필요 | 환경 |
| A6 | (암묵) 이미지 업로드 시 **서버·서비스 신뢰** 의존 | 프라이버시 |

### To-Be (목표)

| # | 목표 | 대응 FR |
|---|------|---------|
| T1 | **로컬**에서 이미지 → `.ico` 변환 | FR-02 |
| T2 | Windows 탐색기용 **다중 해상도**(16/32/48/256px) 포함 | FR-02 |
| T3 | 원본 이미지 폴더 아래 **`result/`** 에 저장 (없으면 생성) | FR-03 |
| T4 | 출력 경로 **기본값 result**, 사용자 **커스터마이즈** 가능 | FR-03 |
| T5 | **한 번에 여러 파일** 변환 | FR-06 |
| T6 | 각 이미지마다 **자동 리사이즈** 후 변환 | FR-02 |

### As-Is → To-Be 추적 (Traceability)

| As-Is | To-Be | FR |
|-------|-------|-----|
| A4 한 장씩 | T5 배치 | FR-06 |
| A5 인터넷 필요 | T1 로컬 | FR-02 + NFR-02 |
| A6 업로드·신뢰 | T1 로컬 | NFR-04 |
| A3 해상도 직접 맞춤 | T2, T6 자동 다중 해상도 | FR-02 |
| A3 저장 위치 번거로움 | T3, T4 result/ + 커스터마이즈 | FR-03 |

---

## 3. 이해관계자

| 이해관계자 | 역할 | 우선순위 |
|-----------|------|----------|
| 사용자 (본인) | 변환·저장 | Must |
| Windows Explorer | ICO 표시 | 시스템 |
| (선택) 면접관 | 포트폴리오 검토 | Should |

---

## 4. MVP v1.0 범위 (확정)

### v1.0 Must (반드시 포함)

| ID | 기능 |
|----|------|
| FR-01 | 이미지 입력 (PNG, JPG, JPEG, GIF, BMP) |
| FR-02 | 다중 해상도 ICO 변환 + 자동 리사이즈 |
| FR-03 | `result/` 기본 저장 + 경로 커스터마이즈 |
| FR-06 | 배치 변환 (여러 파일 한 번에) |

### v1.0 Should (가능하면 포함)

| ID | 기능 |
|----|------|
| FR-05 | 드래그앤드롭 |

### v1.1+ (옵션)

| ID | 기능 |
|----|------|
| FR-04 | 미리보기 (필요 시 설정으로 제공 검토) |

### v2.0 (v1 비포함)

| ID | 기능 |
|----|------|
| FR-07 | 폴더 아이콘 적용 (`desktop.ini`) |

> UI 형태(GUI 등)는 [04-ui-strategy.md](04-ui-strategy.md) · 스택은 [05-tech-stack-decision.md](05-tech-stack-decision.md)에서 확정.

---

## 5. 명시적 비목표

- macOS / Linux 지원
- 클라우드 업로드
- 회원가입 / 로그인
- REST API 서버

---

## 6. Definition of Done — v1.0

- [x] Project Overview + FR/NFR 문서 분리
- [x] MVP Must 범위 확정
- [x] UI 전략 · 기술 스택 확정
- [ ] FR-01 ~ FR-03, FR-06 동작
- [ ] `mvn test` 또는 동등한 테스트 (스택 확정 후)
- [ ] README: As-Is/To-Be, 실행법, 스크린샷

---

## 7. 다음 단계

1. [04-ui-strategy.md](04-ui-strategy.md) — GUI 여부 확정
2. [05-tech-stack-decision.md](05-tech-stack-decision.md) — 언어·GUI 프레임워크 확정
3. Use Case Diagram (FR과 동일 내용, 1장)
4. Class Diagram (개념) → 코어 구현
