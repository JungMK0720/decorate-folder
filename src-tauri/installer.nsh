; 앱을 지우면 탐색기 우클릭 메뉴에서도 뺀다. 새 버전으로 바꾸는 중에는 그대로 둔다.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegKey HKCU "Software\Classes\Directory\shell\${BUNDLEID}"
  ${EndIf}
!macroend
