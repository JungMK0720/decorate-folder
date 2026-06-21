# 06 — 개발 방법론 · Git · 코드 정리

> Solo 1인 · 소규모 데스크톱 유틸 · v1.0 기준

---

## 1. 이 프로젝트의 “방법론” 이름

**Agile / Waterfall / Scrum 그 어느 것도 “순수하게” 따르지 않습니다.**

| 이름 (부르는 법) | 내용 |
|------------------|------|
| **Documentation-driven development** | 문서(요구사항)로 범위·품질을 먼저 고정 |
| **+ MVP slicing** | v1.0 / v1.1 / v2로 나눠 점진 확장 |
| **+ Iterative implementation** | 코어 → UI → UX 순으로 반복 개선 |

**“막하는 것”이 아닙니다.**  
1인 프로젝트에서 흔한 **경량 SDLC(Software Development Life Cycle)** 입니다.

```
기획(Inception)  →  설계(Elaboration)  →  구현(Construction)  →  마무리(Transition)
     ↑ 지금 여기              ↑ 다음                    ↑ 코어·UI
```

- **Agile:** “문서 최소 + 짧은 반복” — 팀·스프린트 없어서 **형식만 Agile은 아님**
- **Waterfall:** “설계 100% 후 구현” — UML·스택 일부만 남았으므로 **순수 Waterfall도 아님**
- **실무:** 스타트업·사이드 프로젝트에서 **요구사항 문서 + MVP + Git** 조합이 흔함

포트폴리오/면접 한 줄:

> "Agile 전체 프로세스보다, **요구사항(FR/NFR) 문서화 → MVP 범위 확정 → 코어 우선 구현**의 경량 SDLC를 적용했습니다."

---

## 2. Commit 시점 (Q1)

### 원칙: **“논리적으로 완결된 단위”마다 1 commit**

| 시점 | 예시 커밋 메시지 | OK? |
|------|------------------|-----|
| 문서 1세트 완료 | `docs: split requirements into overview, FR, NFR` | ✅ |
| MVP Must 확정만 | `docs: confirm v1.0 FR Must scope` | ✅ |
| 코어 변환 1파일 동작 | `feat: add image loader for PNG/JPG` | ✅ |
| “일단 저장” (깨진 코드) | `wip` 남발 | ⚠️ 최소화 |
| 50파일 한 번에 | `initial commit` (첫 push만) | △ 첫 커밋만 허용 |

### 이 프로젝트 추천 타임라인

```
Commit 1  docs: project overview and requirements (FR/NFR)     ← 지금 가능
Commit 2  docs: ui strategy and tech stack ADR               ← 스택 확정 후
Commit 3  feat: core conversion (no UI)                      ← 코어 + 테스트
Commit 4  feat: batch conversion and result folder           ← FR-03, FR-06
Commit 5  feat: GUI shell wired to core                      ← UI
Commit 6  docs: README with screenshots                      ← v1.0 릴리스
```

**지금:** 문서 분리·FR Must 확정이 끝났으므로 **첫 commit 후보**입니다.

---

## 3. Branch 전략 (Q2)

### 1인 · v1.0 — **GitHub Flow (단순)**

```
main          ← 항상 “돌아가는” 상태 (문서만 있어도 OK)
  └─ feature/core-conversion
  └─ feature/gui
  └─ feature/batch-result-folder
```

| 규칙 | 내용 |
|------|------|
| `main` | 문서 또는 동작하는 코드만 merge |
| 기능 | `feature/짧은-이름` branch에서 작업 |
| merge | 기능 단위 완료 시 `main`으로 (1인이면 PR 생략 가능, **PR 쓰면 더 좋음**) |
| tag | v1.0 완료 시 `git tag v1.0.0` |

**Git Flow (develop/release)** — 1인 소규모에는 **과함**. v2·팀 협업 시 고려.

---

## 4. 코드 정리 (Q2)

### 폴더 (스택 확정 후 채움 — 개념)

```
project/
├── docs/           ← 요구사항·설계 (지금)
├── src/
│   ├── core/       ← FR-02: 로드, 리사이즈, ICO (UI 의존 X)
│   ├── app/        ← FR-01,03,06: UI 또는 CLI
│   └── (tests)/    ← NFR-07
├── README.md
└── (빌드 파일)     ← 스택 확정 후
```

### 정리 원칙

| 원칙 | 설명 |
|------|------|
| **코어/UI 분리** | `core`는 파일 I/O·변환만; GUI는 `core` 호출만 |
| **FR 단위로 브랜치·커밋** | FR-06 배치 = feature/batch |
| **Dead code 금지** | 안 쓰는 실험 코드는 branch에만 |
| **포맷** | 스택별 formatter 1개 (Java: google-java-format, Python: ruff/black) — v1 중반에 정해도 됨 |

---

## 5. 문서 ↔ Git 대응

| 문서 변경 | Commit |
|-----------|--------|
| Overview, FR, NFR | `docs: ...` |
| 스택 ADR | `docs: choose Python+Tkinter for v1` |
| 기능 | `feat: ...` |
| 버그 | `fix: ...` |
| README | `docs: add run instructions` |

Conventional Commits 스타일 권장 (강제는 아님).
