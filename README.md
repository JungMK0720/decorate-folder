<div align="center">

<img src="src/assets/logo.svg" width="96" alt="폴더 꾸미기 로고">

# 폴더 꾸미기 (Decorate Folder)

푸들과 말티즈가 도와주는 Windows 폴더 아이콘 꾸미기 앱이에요.

<p>
  <a href="https://github.com/JungMK0720/decorate-folder/releases/latest"><img src="https://img.shields.io/github/v/release/JungMK0720/decorate-folder?label=Release&labelColor=4A3524&color=F3B045&style=flat" alt="최신 릴리스"></a>
  <a href="https://github.com/JungMK0720/decorate-folder/releases"><img src="https://img.shields.io/github/downloads/JungMK0720/decorate-folder/total?label=Downloads&labelColor=4A3524&color=F3B045&style=flat" alt="내려받은 횟수"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/JungMK0720/decorate-folder?label=License&labelColor=4A3524&color=F3B045&style=flat" alt="라이선스"></a>
  <a href="https://github.com/JungMK0720/decorate-folder/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/JungMK0720/decorate-folder/build.yml?branch=main&label=Build&labelColor=4A3524&style=flat" alt="빌드 상태"></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-F3B045?style=flat&labelColor=4A3524" alt="Windows 10·11">
  <img src="https://img.shields.io/badge/Tauri-4A3524?style=flat&logo=tauri&logoColor=F3B045" alt="Tauri">
  <img src="https://img.shields.io/badge/Rust-4A3524?style=flat&logo=rust&logoColor=F3B045" alt="Rust">
  <img src="https://img.shields.io/badge/TypeScript-4A3524?style=flat&logo=typescript&logoColor=F3B045" alt="TypeScript">
</p>

<p>
  <a href="https://github.com/JungMK0720/decorate-folder/releases/latest/download/decorate-folder-setup.exe"><img src="https://img.shields.io/badge/Windows%EC%9A%A9%20%EB%82%B4%EB%A0%A4%EB%B0%9B%EA%B8%B0-Download-F3B045?style=for-the-badge&labelColor=4A3524" height="42" alt="Windows용 내려받기 (Download for Windows)"></a>
</p>

<p>
  <a href="#한국어"><b>한국어</b></a>
  &nbsp;·&nbsp;
  <a href="#english"><b>English</b></a>
</p>

<br>

<img src="docs/screen.png" width="720" alt="폴더 꾸미기 화면">

</div>

---

## 한국어

> [!NOTE]
> **2.0.0 대규모 업데이트**<br>
> 폴더 꾸미기 2.0.0은 처음부터 새로 만든 대규모 업데이트예요. 1.x의 "Image to ICO"에서 이름과 화면, 쓰는 방법이 모두 바뀌었어요. [바뀐 점 모두 보기](CHANGELOG.md)

<p align="center">
  <img src="src/assets/poodle-jump.svg" width="84" alt="푸들">
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="src/assets/maltese-jump.svg" width="84" alt="말티즈">
  <br>
  <sub>강아지 그림은 AI로 만들었어요.</sub>
</p>

푸들과 말티즈가 도와주는 Windows 폴더 아이콘 꾸미기 앱이에요. 폴더를 창에 올려놓고 원하는 디자인을 골라 적용하면 끝이에요.

### 이런 걸 할 수 있어요

| | 기능 | 설명 |
| :---: | :--- | :--- |
| 🐶 | **강아지 친구 선택** | 푸들과 말티즈 중 좋아하는 강아지를 고르고 언제든 바꿀 수 있어요. |
| 🎨 | **다양한 꾸미기** | 색, 이모지, 글자, 내 사진으로 꾸미고 디자인을 저장해 둘 수 있어요. |
| 🖼️ | **사진 아이콘 · 일괄 ICO 변환** | 폴더 모양 없이 사진 자체를 아이콘으로 쓸 수 있고, 그림을 폴더째로 한 번에 ICO 파일로 바꿀 수도 있어요. |
| 📂 | **여러 폴더 한 번에** | 여러 폴더를 한 번에 꾸밀 수 있어요. |
| 🖱️ | **우클릭으로 바로 꾸미기** | 설정에서 켜면 탐색기에서 폴더를 우클릭해 바로 꾸밀 수 있어요. |
| ↩️ | **언제든 원래대로** | 원할 때 언제든 원래 폴더 모습으로 되돌릴 수 있어요. |
| 🔒 | **오프라인 처리** | 인터넷 연결 없이 내 PC 안에서만 처리해요. |

### 설치

1. [**설치 파일 내려받기**](https://github.com/JungMK0720/decorate-folder/releases/latest/download/decorate-folder-setup.exe)를 눌러요. Windows 10, 11 64비트에서 쓸 수 있어요.
2. 내려받은 설치 파일을 실행해서 설치해요.

> [!TIP]
> 돈을 내고 받는 게시자 서명이 아직 없어서, 처음 실행할 때 **"Windows의 PC 보호"** 파란 창이 뜰 수 있어요. 이 저장소의 릴리스 페이지에서 받은 파일인지 먼저 확인해요. 맞다면 "**추가 정보**"를 누르고 "**실행**"을 누르면 돼요.

### 폴더에 남는 것

아이콘은 바꾼 폴더 안에 숨김 파일(`.decorate-folder-*.ico`, `desktop.ini`)로 저장해요. 그래서 폴더를 옮겨도 아이콘이 유지되고, 되돌리면 앱이 만든 파일은 지워져요. 앱을 지워도 꾸민 아이콘은 남으니, 없애고 싶으면 앱을 지우기 전에 설정에서 **모두 원래대로**를 눌러 주세요.

### 응원하기

폴더 꾸미기는 누구나 무료로 쓸 수 있는 오픈소스 앱이고, 후원하지 않아도 모든 기능을 똑같이 사용할 수 있어요. 앱이 마음에 드셨다면 [GitHub에 별](https://github.com/JungMK0720/decorate-folder)을 달거나 [GitHub Sponsors](https://github.com/sponsors/JungMK0720)로 가볍게 응원해 주세요.

### 함께 만들기

처음 기여하는 분도 편하게 참여해 주세요. 버그 알리기, 아이디어 제안, 번역, 코드 모두 좋아요. [기여 안내](CONTRIBUTING.md)와 [처음 하기 좋은 이슈](https://github.com/JungMK0720/decorate-folder/labels/good%20first%20issue)부터 보세요.

---

## English

> [!NOTE]
> **2.0.0: major update**<br>
> Decorate Folder 2.0.0 is a major update rebuilt from scratch. Compared to 1.x "Image to ICO", the name, screen, and way you use it have all changed. [See what changed](CHANGELOG.md)

<p align="center">
  <img src="src/assets/poodle-jump.svg" width="84" alt="Poodle">
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="src/assets/maltese-jump.svg" width="84" alt="Maltese">
  <br>
  <sub>The dog illustrations were made with AI.</sub>
</p>

A friendly Windows app where a poodle and a Maltese help you decorate your folder icons. Drop a folder into the window, pick a design, and click apply to finish.

### Features

| | Feature | Details |
| :---: | :--- | :--- |
| 🐶 | **Pick your pup** | Choose between a poodle and a Maltese, and switch anytime. |
| 🎨 | **Custom designs** | Decorate folders with colors, emoji, text, or your own photos, and save your designs. |
| 🖼️ | **Photo icons & batch ICO** | Use a photo itself as a folder icon without the folder shape, or convert pictures into ICO files a whole folder at a time. |
| 📂 | **Batch decorate** | Decorate multiple folders all at once. |
| 🖱️ | **Right-click decorate** | Turn it on in Settings to decorate folders right from File Explorer's right-click menu. |
| ↩️ | **Easy restore** | Restore any folder back to its original look anytime. |
| 🔒 | **Works offline** | Everything runs locally on your PC with no internet connection needed. |

### Install

1. [**Download the installer**](https://github.com/JungMK0720/decorate-folder/releases/latest/download/decorate-folder-setup.exe) (`decorate-folder-setup.exe`) for 64-bit Windows 10 or 11.
2. Run the downloaded file to install the app.

> [!TIP]
> Because this app does not have a paid publisher signature yet, a blue **"Windows protected your PC"** window may appear when you first run it. First, check that you downloaded the file from this repository's Releases page. If so, click **"More info"** and then **"Run anyway"**.

### Support this project

Decorate Folder is a free, open-source app, and every feature stays free whether you sponsor or not. If you enjoy using it, leaving a [star on GitHub](https://github.com/JungMK0720/decorate-folder) or supporting through [GitHub Sponsors](https://github.com/sponsors/JungMK0720) is always welcome.

### Contributing

First-time contributors are very welcome, whether you report a bug, share an idea, translate, or write code. Start with the [contributing guide](CONTRIBUTING.md#english) and the [good first issues](https://github.com/JungMK0720/decorate-folder/labels/good%20first%20issue).

---

## 라이선스

Copyright (C) 2026 JungMK0720. 폴더 꾸미기는 [GPL-3.0](LICENSE) 오픈소스예요.

함께 들어 있는 글꼴 Jua(SIL Open Font License 1.1)와 라이브러리의 라이선스는 [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt)에 모두 적어 두었어요.

앱은 어떤 정보도 모으거나 보내지 않아요. [개인정보 안내 (Privacy)](PRIVACY.md)
