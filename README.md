# 폴더 꾸미기 (Decorate Folder)

내 그림으로 폴더 아이콘을 바꾸는 무료 오픈소스 Windows 앱입니다. 아직 개발 중이라 내려받을 수 있는 파일은 없습니다.

*A free, open-source Windows app that turns your own pictures into folder icons. Still in development; no download yet.*

## 할 수 있는 일

- 그림과 폴더를 창에 끌어다 놓고 **아이콘 적용**을 누르면 끝납니다. 여러 폴더를 한 번에 바꿀 수 있습니다.
- 폴더 모양 위에 그림을 얹거나 그림만 아이콘으로 쓸 수 있고, 폴더 색과 그림 크기를 고를 수 있습니다.
- 단색 배경은 자동으로 지웁니다.
- 언제든 **원래대로** 되돌릴 수 있습니다.
- 인터넷에 접속하지 않으며, 그림은 내 PC에서만 처리합니다.

아이콘은 바꾼 폴더 안에 숨김 파일(`.decorate-folder-*.ico`, `desktop.ini`)로 저장합니다. 그래서 폴더를 옮겨도 아이콘이 유지되고, 되돌리면 앱이 만든 파일은 지워집니다.

## 직접 빌드하기

Windows, [Node.js](https://nodejs.org), [Rust](https://rustup.rs)가 필요합니다.

```
npm install
npm run tauri build
```

테스트는 `src-tauri` 폴더에서 `cargo test`로 실행합니다.

예전 Python 변환기(Image to ICO)는 [`v1.1.0` 태그](../../tree/v1.1.0)에 있습니다.

## 라이선스

GPL-3.0 ([LICENSE](LICENSE))
