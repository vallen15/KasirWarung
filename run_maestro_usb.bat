@echo off
setlocal
echo ===================================================
echo Menjalankan Pengujian Maestro di HP Android USB
echo Package Resmi: com.ti23a2.DeePosKasir
echo ===================================================
cd /d "%~dp0"

set "PKG=com.ti23a2.DeePosKasir"
set "APK_PATH=05_Aplikasi_Mobile_Expo\android\app\build\outputs\apk\release\app-release.apk"

where adb >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Perintah adb tidak ditemukan di PATH. Pastikan Android Platform Tools terpasang.
  pause
  exit /b 1
)

where maestro >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Perintah maestro tidak ditemukan di PATH.
  pause
  exit /b 1
)

echo.
echo [1/3] Mengecek koneksi HP USB via ADB...
adb get-state >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Tidak ada HP Android / emulator yang terhubung atau USB Debugging belum diizinkan.
  adb devices -l
  echo.
  echo Pastikan:
  echo   1. Kabel USB terhubung dan mode transfer file/PTP aktif.
  echo   2. Developer Options ^> USB Debugging aktif, lalu tekan "Allow" di HP.
  echo   3. Untuk HP Xiaomi/Redmi/Oppo/Vivo: aktifkan juga "USB debugging (Security settings)"
  echo      atau "Disable permission monitoring" agar klik otomatis Maestro tidak diblokir.
  pause
  exit /b 1
)
adb devices -l

echo.
echo [2/3] Mengecek package %PKG% di perangkat...
adb shell pm path %PKG% | findstr /i "package:" >nul 2>&1
if errorlevel 1 (
  echo [INFO] Package %PKG% belum terpasang di HP.
  if exist "%APK_PATH%" (
    echo Menginstall %APK_PATH% ke HP...
    adb install -r "%APK_PATH%"
    if errorlevel 1 (
      echo [ERROR] Gagal menginstall APK. Pastikan "Install via USB" aktif di HP.
      pause
      exit /b 1
    )
  ) else (
    echo [ERROR] File APK tidak ditemukan di %APK_PATH%.
    pause
    exit /b 1
  )
) else (
  echo [OK] Package %PKG% sudah terpasang di HP.
)

echo.
echo [3/3] Menjalankan skrip Maestro (04_Skrip_Pengujian_Maestro)...
call maestro test "04_Skrip_Pengujian_Maestro"
set "TEST_EXIT=%ERRORLEVEL%"

echo.
if "%TEST_EXIT%"=="0" (
  echo [SUKSES] Semua skrip Maestro selesai dengan status PASS.
) else (
  echo [PERINGATAN] Ada skrip Maestro yang gagal (exit code %TEST_EXIT%).
  echo Jika gagal saat tap/input di HP asli Xiaomi/Oppo/Vivo, aktifkan:
  echo   - Xiaomi/Redmi/Poco: Developer options ^> USB debugging (Security settings)
  echo   - Oppo/Realme      : Developer options ^> Disable permission monitoring
)
pause
exit /b %TEST_EXIT%
