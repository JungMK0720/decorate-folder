# 앱 아이콘 (exe / 창 아이콘용)

| 파일 | 용도 |
|------|------|
| `app_icon.ico` | PyInstaller `--icon` 에 사용 |

## 직접 바꾸는 방법

1. 원하는 이미지(PNG 등)를 **ICO**로 변환 (본 프로그램으로도 가능)
2. `assets/app_icon.ico` 를 **덮어쓰기**
3. `scripts/build_exe.ps1` 실행

권장: 256×256 포함 다중 해상도 ICO
