<p align="center"><img src="docs/screen.png" width="720" alt="폴더 꾸미기 화면"></p>

# 폴더 꾸미기 (Decorate Folder)

> **2.0.0 대규모 업데이트**<br>
> 폴더 꾸미기 2.0.0은 처음부터 새로 만든 대규모 업데이트예요. 1.x의 "Image to ICO"에서 이름과 화면, 쓰는 방법이 모두 바뀌었어요. [바뀐 점 모두 보기](CHANGELOG.md)

푸들과 말티즈가 도와주는 Windows 폴더 아이콘 꾸미기 앱이에요. 폴더를 창에 올려놓고 원하는 디자인을 골라 적용하면 끝이에요.

- 푸들과 말티즈 중 좋아하는 강아지를 고르고 언제든 바꿀 수 있어요.
- 색, 이모지, 글자, 내 사진으로 꾸미고 디자인을 저장해 둘 수 있어요.
- 폴더 모양 없이 사진 자체를 아이콘으로 쓸 수 있고, 그림을 폴더째로 한 번에 ICO 파일로 바꿀 수도 있어요.
- 여러 폴더를 한 번에 꾸밀 수 있어요.
- 원할 때 언제든 원래 폴더 모습으로 되돌릴 수 있어요.
- 인터넷 연결 없이 내 PC 안에서만 처리해요.

## 설치

1. [릴리스 페이지](https://github.com/JungMK0720/decorate-folder/releases/latest)에서 Windows 10, 11 64비트용 설치 파일(`decorate-folder-…-setup.exe`)을 내려받아요.
2. 내려받은 설치 파일을 실행해서 설치해요.

돈을 내고 받는 게시자 서명이 아직 없어서, 처음 실행할 때 "Windows의 PC 보호" 파란 창이 뜰 수 있어요. 이 저장소의 릴리스 페이지에서 받은 파일인지 먼저 확인해요. 맞다면 "추가 정보"를 누르고 "실행"을 누르면 돼요.

## English

> **2.0.0: major update**<br>
> Decorate Folder 2.0.0 is a major update rebuilt from scratch. Compared to 1.x "Image to ICO", the name, screen, and way you use it have all changed. [See what changed](CHANGELOG.md)

A friendly Windows app where a poodle and a Maltese help you decorate your folder icons. Drop a folder into the window, pick a design, and click apply to finish.

- Choose between a poodle and a Maltese, and switch anytime.
- Decorate folders with colors, emoji, text, or your own photos, and save your designs.
- Use a photo itself as a folder icon without the folder shape, or convert pictures into ICO files a whole folder at a time.
- Decorate multiple folders all at once.
- Restore any folder back to its original look anytime.
- Everything runs locally on your PC with no internet connection needed.

### Install

1. Download the installer file (`decorate-folder-…-setup.exe`) for 64-bit Windows 10 or 11 from the [Releases page](https://github.com/JungMK0720/decorate-folder/releases/latest).
2. Run the downloaded file to install the app.

Because this app does not have a paid publisher signature yet, a blue "Windows protected your PC" window may appear when you first run it. First, check that you downloaded the file from this repository's Releases page. If so, click "More info" and then "Run anyway".

## 폴더에 남는 것

아이콘은 바꾼 폴더 안에 숨김 파일(`.decorate-folder-*.ico`, `desktop.ini`)로 저장합니다. 그래서 폴더를 옮겨도 아이콘이 유지되고, 되돌리면 앱이 만든 파일은 지워집니다. 앱을 지워도 꾸민 아이콘은 남으니, 없애고 싶으면 앱을 지우기 전에 설정에서 **모두 원래대로**를 눌러 주세요.

## 직접 빌드하기

Windows, [Node.js](https://nodejs.org), [Rust](https://rustup.rs)가 필요합니다.

```
npm install
npm run tauri build
```

테스트는 `src-tauri` 폴더에서 `cargo test`로 실행합니다.

라이브러리를 바꾼 뒤에는 `npm run licenses`로 라이선스 목록을 다시 만듭니다.

## 라이선스

Copyright (C) 2026 JungMK0720. 폴더 꾸미기는 [GPL-3.0](LICENSE) 오픈소스입니다.

함께 들어 있는 글꼴 Jua(SIL Open Font License 1.1)와 라이브러리의 라이선스는 [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt)에 모두 적었습니다.
