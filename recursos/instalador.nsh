; Extras del instalador de AXIOM (electron-builder los incluye en el script NSIS).
; Al desinstalar de verdad (no al actualizar) se quita el arranque automatico con Windows,
; para que no quede apuntando a un programa que ya no existe. Los datos NO se tocan.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "mx.axiom.escritorio"
  ${endIf}
!macroend
