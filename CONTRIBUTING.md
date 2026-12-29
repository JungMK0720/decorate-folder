# 기여 안내 / Contributing

[한국어](#한국어) | [English](#english)

## 한국어

"폴더 꾸미기 / Decorate Folder"는 혼자 만드는 작은 Windows 앱이에요. 처음 기여하는 분도 편하게 참여해 주세요. 혼자 관리해서 답이 조금 늦을 수 있어요.

서로 편하게 이야기하려면 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)를 먼저 읽어 주세요.

### 도울 수 있는 일

- **버그 알리기:** 잘 안 되는 점을 [이슈 쓰기](https://github.com/JungMK0720/decorate-folder/issues/new/choose)의 "버그 알리기" 양식으로 알려 주세요.
- **아이디어 제안:** 있으면 좋을 기능을 [이슈 쓰기](https://github.com/JungMK0720/decorate-folder/issues/new/choose)의 "아이디어 제안" 양식으로 남겨 주세요.
- **번역:** `src/text.ts`에 있는 한국어와 영어 문구를 더 자연스럽게 다듬어 주세요. 일본어는 `src/text.ja.ts`에 있고, 다른 언어도 이 파일처럼 새로 만들어 `src/text.ts`의 `LANGUAGES`와 `more`에 더하면 돼요.
- **확인:** 다른 사람이 올린 버그가 다시 일어나는지 확인하거나, 앱을 써 보고 불편한 점을 알려 주세요.
- **코드:** 버그를 고치거나 기능을 더해 주세요.

처음이라면 [`good first issue` 라벨](https://github.com/JungMK0720/decorate-folder/labels/good%20first%20issue)이 붙은 이슈부터 보세요. 맡고 싶은 이슈가 있으면 댓글만 남기고 시작하면 돼요. 허락을 기다리지 않아도 돼요.

### 시작하는 법

준비물은 아래와 같아요.

- Windows 10 또는 11(64비트)
- Node.js LTS
- Rust(stable, rustup)
- Visual Studio Build Tools의 "C++를 사용한 데스크톱 개발"
- WebView2는 Windows 11에 들어 있어요.

자세한 준비 방법은 [Tauri 준비 안내](https://v2.tauri.app/start/prerequisites/)를 참고해 주세요.

준비되면 아래 순서로 실행해요.

1. [저장소](https://github.com/JungMK0720/decorate-folder)를 Fork해요.
2. Fork한 저장소를 `git clone`으로 내려받아요.
3. 저장소 맨 위에서 `npm ci`를 실행해요.
4. `npx tauri dev`로 앱을 띄워요.

개발용으로 띄운 앱도 진짜 폴더를 바꿔요. 시험할 때는 연습용 새 폴더를 만들어 써 주세요.

### 코드 구조

- `src/main.ts`: 화면과 동작
- `src/designs.ts`: 디자인과 그리기
- `src/text.ts`: 화면의 모든 글(한국어, 영어)
- `src/text.ja.ts`: 일본어. 빠진 글은 영어로 보여요
- `src/styles.css`: 모양
- `src-tauri/src/folder.rs`: 폴더에 아이콘 입히고 되돌리기
- `src-tauri/src/icon.rs`: 그림 읽기, 배경 지우기, ICO 만들기
- `src-tauri/src/convert.rs`: 그림을 ICO 파일로 한꺼번에 바꾸기
- `src-tauri/src/menu.rs`: 탐색기 우클릭 메뉴에 넣고 빼기
- `src-tauri/src/lib.rs`: 화면이 부르는 명령
- `tests/app.mjs`: 실제 앱을 처음부터 끝까지 써 보는 검사

### 작업 규칙

- 화면에 글을 더하면 한국어와 영어를 모두 넣어 주세요. 다른 언어가 서툴면 PR에 적어 주세요. 같이 고칠게요.
- 사용자의 원본 파일을 지우거나 덮어쓰지 않아요.
- 이 앱은 정보를 모으거나 인터넷으로 보내지 않아요. 그런 기능은 받지 않아요.
- 라이브러리는 꼭 필요할 때만 더해 주세요. GPL-3.0과 함께 쓸 수 있어야 해요.
- 그림과 글꼴은 직접 만들었거나 써도 되는 것만 올리고 출처를 적어 주세요.
- 큰 변화는 코드를 짜기 전에 이슈로 먼저 이야기해 주세요.
- PR 하나에는 한 가지 일만 담아 주세요.

### PR 보내는 법

1. `main`에서 새 브랜치를 만들어요.
2. 무엇을 바꿨는지 한국어나 영어로 짧게 커밋 글을 써요.
3. PR을 보내기 전에 아래 검사를 돌려요.

저장소 맨 위에서(타입 검사 포함):

```sh
npm run build
```

`src-tauri` 폴더에서:

```sh
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

라이브러리를 더하거나 바꿨다면 저장소 맨 위에서 아래 명령으로 `THIRD-PARTY-LICENSES.txt`를 새로 만들어 함께 올려 주세요.

```sh
npm run licenses
```

4. `main` 브랜치로 PR을 보내요.

PR을 올리면 GitHub Actions가 같은 검사와 설치 시험을 자동으로 돌려요. 처음 기여하는 분의 자동 검사는 관리자가 승인해야 시작될 수 있어요.

### 라이선스

기여한 코드는 이 프로젝트와 같은 GPL-3.0으로 공개돼요. 자세한 내용은 [LICENSE](LICENSE)에 있어요.

---

## English

Decorate Folder is a small Windows app built by one person. First-time contributors are very welcome. Because this is a solo project, replies may take a little time.

Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) so everyone feels comfortable here.

### Ways to help

- **Report a bug:** Tell us what went wrong with the "Bug report" form in [New issue](https://github.com/JungMK0720/decorate-folder/issues/new/choose).
- **Share an idea:** Suggest a feature with the "Feature request" form in [New issue](https://github.com/JungMK0720/decorate-folder/issues/new/choose).
- **Translate:** Improve the Korean and English text in `src/text.ts`. Japanese is in `src/text.ja.ts`. To add another language, create a file like it and add it to `LANGUAGES` and `more` in `src/text.ts`.
- **Test and check:** Confirm reported bugs or share anything that feels awkward when using the app.
- **Code:** Fix bugs or add features.

If this is your first time contributing, check the [`good first issue` label](https://github.com/JungMK0720/decorate-folder/labels/good%20first%20issue). To take an issue, leave a comment and get started. You do not need to wait for permission.

### Getting started

You will need:

- Windows 10 or 11 (64-bit)
- Node.js LTS
- Rust (stable, via rustup)
- Visual Studio Build Tools with "Desktop development with C++"
- WebView2 is already included in Windows 11.

For full setup steps, see the [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/).

Once everything is installed:

1. Fork the [repository](https://github.com/JungMK0720/decorate-folder).
2. Run `git clone` on your fork.
3. Run `npm ci` at the repository root.
4. Run `npx tauri dev` to start the app.

The dev app changes real folders, so test with a new practice folder.

### Code structure

- `src/main.ts`: UI and interactions
- `src/designs.ts`: Designs and drawing logic
- `src/text.ts`: All UI text (Korean and English)
- `src/text.ja.ts`: Japanese; missing text falls back to English
- `src/styles.css`: Styling
- `src-tauri/src/folder.rs`: Applying and restoring folder icons
- `src-tauri/src/icon.rs`: Reading images, removing backgrounds, and creating ICO files
- `src-tauri/src/convert.rs`: Batch-converting images to ICO files
- `src-tauri/src/menu.rs`: Adding to and removing from File Explorer's right-click menu
- `src-tauri/src/lib.rs`: Commands called by the UI
- `tests/app.mjs`: End-to-end check that runs the real app

### Working rules

- When adding UI text, include both Korean and English. If you are not sure about the other language, mention it in your PR and we can polish it together.
- Do not delete or overwrite the user's original files.
- This app does not collect data or send anything over the internet. We do not accept features that do.
- Add libraries only when truly needed, and make sure they are compatible with GPL-3.0.
- Only add images or fonts that you made yourself or are allowed to use, and note their source.
- For large changes, open an issue to talk about them first.
- Keep each PR focused on one thing.

### Sending a PR

1. Create a new branch from `main`.
2. Write a short commit message in Korean or English describing what you changed.
3. Run these checks before opening a PR.

At the repository root (includes type checking):

```sh
npm run build
```

In the `src-tauri` folder:

```sh
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

If you added or changed any libraries, run this command at the repository root to regenerate `THIRD-PARTY-LICENSES.txt`, and include the updated file in your PR:

```sh
npm run licenses
```

4. Open a PR against `main`.

When you open a PR, GitHub Actions automatically runs the same checks and an install test. For first-time contributors, checks may wait for maintainer approval before starting.

### License

All contributed code is released under GPL-3.0, the same license as this project. See [LICENSE](LICENSE) for details.
