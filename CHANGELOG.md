# 변경 기록

## 2.2.0

복사한 그림을 바로 붙여넣고 디자인을 옮길 수 있게 되었으며, 일본어 화면과 더 많은 추천 디자인·이모지가 추가되었어요.

- 캡처하거나 복사한 그림을 `Ctrl+V`로 바로 붙여넣을 수 있어요.
- "내 디자인"을 파일 하나로 내보내고 다른 PC에서 가져올 수 있어요. 가져와도 원래 있던 디자인은 그대로 유지돼요.
- 일본어 화면을 추가했어요. 설정에서 언어를 고를 수 있어요.
- 추천 디자인은 22개에서 34개로, 이모지 탭의 이모지는 24개에서 64개로 늘었어요.
- Windows 대비 테마(고대비)에서 선택한 항목과 스위치, 색이 잘 보이도록 고쳤어요.
- 그림을 화살표 키로도 옮길 수 있다는 안내를 화면과 화면 낭독기에 넣었어요.

**English**

You can now paste copied images directly, move your saved designs between PCs, switch the app to Japanese, and pick from more recommended designs and emojis.

- Paste captured or copied images directly with `Ctrl+V`.
- Export "My designs" as a single file and import them on another PC. Your existing designs stay untouched when you import.
- Added a Japanese interface. You can choose it in Settings.
- Expanded recommended designs from 22 to 34, and emojis in the Emoji tab from 24 to 64.
- Improved visibility of selected items, switches, and colors in Windows contrast themes (high contrast).
- Added a hint on screen and for screen readers noting that you can also move the picture with the arrow keys.

## 2.1.0

설치 파일을 한 번에 내려받을 수 있게 바뀌고, 앱 안에서 프로젝트를 응원할 수 있는 버튼이 추가되었어요.

- 설치 파일 이름을 `decorate-folder-setup.exe`로 바꾸어, 따로 빌드하지 않고도 README에서 바로 내려받을 수 있어요.
- 완성 화면과 설정 화면에 별 버튼(GitHub 저장소)과 후원 버튼(GitHub Sponsors)이 생겼고, 누르면 인터넷 브라우저가 열려요.
- 후원하지 않아도 폴더 꾸미기의 모든 기능은 변함없이 무료로 사용할 수 있어요.

**English**

You can now grab the installer in one click from the README, and we added buttons inside the app to support the project.

- Renamed the installer to `decorate-folder-setup.exe` so you can download it directly from the README without building anything.
- Added a Star button (GitHub repository) and a coffee button (GitHub Sponsors) to the completion and settings screens. Clicking either opens your web browser.
- Every feature remains completely free to use, even without sponsoring.

## 2.0.0 — 대규모 업데이트

폴더 꾸미기 2.0.0은 처음부터 새로 만든 대규모 업데이트예요. 그림(PNG, JPG, GIF, BMP)을 ICO 파일로만 바꿔 주던 1.x "Image to ICO"와는 완전히 다른 앱이에요. 이름과 화면은 물론, 폴더를 꾸미는 방법까지 모두 바뀌었어요.

### 새로 할 수 있는 것

- 폴더를 창에 놓고 디자인을 골라 바로 입히고, 입히기 전에 미리 볼 수 있어요.
- 푸들과 말티즈 중에서 함께할 강아지를 고를 수 있어요.
- 추천 디자인 22개 중에서 고르거나, 색과 이모지, 글자, 내 사진으로 꾸밀 수 있어요.
- 단색 사진의 배경을 지우고, 그림의 위치와 크기를 조절할 수 있어요.
- 폴더 모양 없이 사진 자체를 폴더 아이콘으로 쓸 수 있고, ICO 파일을 놓으면 그 그림이 그대로 아이콘이 돼요.
- 사진으로 폴더를 꾸미면 자동으로 ICO로 바꿔 적용하고, 끝난 뒤 ICO 파일을 따로 저장할지 고를 수 있어요.
- 내 디자인을 저장해 둘 수 있어요.
- 여러 폴더를 한 번에 꾸미고, 언제든 원래대로 되돌릴 수 있어요.
- 밝은 화면과 어두운 화면을 고르고, 한국어와 영어를 바꿔 쓸 수 있어요.
- 처음 쓰는 사람을 위한 연습 기능이 들어 있어요.

### 1.x를 쓰던 분에게

- 그림을 ICO 파일로 바꾸는 기능은 그대로 있어서 첫 화면에서 쓸 수 있고, 폴더째로 한 번에 바꿀 수도 있어요.
- 바꾼 파일은 이제 "result" 폴더 대신 "ICO" 폴더에 담겨요.
- 1.x로 만든 ICO를 입혀 둔 폴더는 그대로 남아 있어요.
- 이제 Python은 더 이상 필요 없어요.

### 설치할 때

돈을 내고 받는 게시자 서명이 아직 없어서, 처음 실행할 때 "Windows의 PC 보호" 파란 창이 뜰 수 있어요. 이 저장소의 릴리스 페이지에서 받은 파일인지 먼저 확인해요. 맞다면 "추가 정보"를 누르고 "실행"을 누르면 돼요.

### 라이선스

2.0.0부터 GPL-3.0 오픈소스예요. 앱에 함께 들어간 글꼴과 라이브러리의 라이선스도 모두 넣었고, 앱의 설정 > 라이선스에서 볼 수 있어요.

---

**English: 2.0.0 is a major update**

Decorate Folder 2.0.0 is a major update rebuilt from scratch. It is a completely different app from 1.x "Image to ICO", which only converted images (PNG, JPG, GIF, BMP) into ICO files. The name, screen, and way you decorate folders have all changed.

- Drop a folder into the window, pick a design to apply it right away, and preview it first.
- Choose a poodle or a Maltese as your puppy friend.
- Pick from 22 recommended designs, or decorate with colors, emoji, text, and your own photos.
- Remove solid-color backgrounds from photos, and adjust the image position and size.
- Use a photo itself as a folder icon without the folder shape. Drop an ICO file and its image becomes the icon as it is.
- Photos are converted to ICO automatically when you apply them to a folder, and you can choose whether to save the ICO file afterward.
- Save your own designs.
- Decorate multiple folders at once, and restore them to normal anytime.
- Choose between light and dark screens, and switch between Korean and English.
- Try a practice guide made for first-time users.

If you used 1.x:

- Converting pictures to ICO files is still here, on the home screen, and you can drop a whole folder at once.
- Converted files are now saved in an "ICO" folder instead of a "result" folder.
- Folders that already use ICO files made with 1.x stay as they are.
- Python is no longer needed.

Because this app does not have a paid publisher signature yet, a blue "Windows protected your PC" window may appear when you first run it. First, check that you downloaded the file from this repository's Releases page. If so, click "More info" and then "Run anyway".

Starting with 2.0.0, this app is open source under the GPL-3.0 license. Licenses for all included fonts and libraries are also included, and you can view them in Settings > License.

## 1.1.0

Python으로 만든 이전 프로그램 "Image to ICO"의 마지막 버전이에요. 소스 코드는 [v1.1.0 태그](https://github.com/JungMK0720/decorate-folder/tree/v1.1.0)에 있어요.
