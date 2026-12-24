<p align="center"><img src="docs/screen.png" width="720" alt="폴더 꾸미기 화면"></p>

# 폴더 꾸미기 (Decorate Folder)

푸들과 말티즈가 도와주는 Windows 폴더 아이콘 꾸미기 앱이에요. 폴더를 창에 올려놓고 원하는 디자인을 골라 적용하면 끝이에요. 아직 개발 중이라 내려받을 수 있는 파일은 없어요.

- 푸들과 말티즈 중 좋아하는 강아지를 고르고 언제든 바꿀 수 있어요.
- 색, 이모지, 글자, 내 사진으로 꾸미고 디자인을 저장해 둘 수 있어요.
- 여러 폴더를 한 번에 꾸밀 수 있어요.
- 원할 때 언제든 원래 폴더 모습으로 되돌릴 수 있어요.
- 인터넷 연결 없이 내 PC 안에서만 처리해요.

## English

A friendly Windows app where a poodle and a maltese help you decorate your folder icons. Drop a folder into the window, pick a design, and click apply to finish. Still in development, so there is no download yet.

- Choose between a poodle and a maltese, and switch anytime.
- Decorate folders with colors, emoji, text, or your own photos, and save your designs.
- Decorate multiple folders all at once.
- Restore any folder back to its original look anytime.
- Everything runs locally on your PC with no internet connection needed.

## 폴더에 남는 것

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

GPL-3.0 ([LICENSE](LICENSE)). 글꼴 Jua는 SIL Open Font License 1.1을 따릅니다([Jua-LICENSE.txt](src/assets/Jua-LICENSE.txt)).
