@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

echo ========================================================================
echo   OnlinePDR KPSS Tercih Robotu - Yeni Kilavuz Veri Guncelleyici
echo ========================================================================
echo.
echo   Kullanim:
echo   - OSYM PDF klasorunu bu .bat dosyasinin uzerine surukleyip birakabilir
echo     VEYA asagida klasor yolunu yapistirabilirsiniz.
echo   - Eski donemler otomatik olarak arsivde korunur.
echo.

set "PDF_DIR=%~1"
if "%PDF_DIR%"=="" (
    set /p "PDF_DIR=OSYM PDF klasorunun yolunu girin (orn. C:\Users\Abdullah\Desktop\2026-3): "
)

:: Tirnaklari temizle
set "PDF_DIR=%PDF_DIR:"=%"

if not exist "%PDF_DIR%" (
    echo.
    echo [HATA] Klasor bulunamadi: "%PDF_DIR%"
    echo.
    pause
    exit /b 1
)

echo.
set /p "PERIOD_ID=Donem ID (bos birakirsaniz otomatik algilanir, orn. 2026-3): "
set /p "PERIOD_LABEL=Gorunen Baslik (bos birakirsaniz otomatik algilanir, orn. KPSS 2026/3 (Saglik Bakanligi)): "

echo.
echo Donusturme baslatiliyor...
echo.

set "SCRIPT_PATH=%~dp0scripts\build_kpss_data.py"

if "%PERIOD_ID%"=="" (
    if "%PERIOD_LABEL%"=="" (
        python "%SCRIPT_PATH%" --input "%PDF_DIR%"
    ) else (
        python "%SCRIPT_PATH%" --input "%PDF_DIR%" --label "%PERIOD_LABEL%"
    )
) else (
    if "%PERIOD_LABEL%"=="" (
        python "%SCRIPT_PATH%" --input "%PDF_DIR%" --period-id "%PERIOD_ID%"
    ) else (
        python "%SCRIPT_PATH%" --input "%PDF_DIR%" --period-id "%PERIOD_ID%" --label "%PERIOD_LABEL%"
    )
)

set "EXIT_CODE=%ERRORLEVEL%"
echo.
if not "%EXIT_CODE%"=="0" (
    echo [HATA] Donusturme sirasinda bir sorun olustu ^(Kod: %EXIT_CODE%^).
    echo Python ve PyMuPDF ^(pip install pymupdf^) kurulu oldugundan emin olun.
) else (
    echo [BASARILI] Yeni donem verileri data/ klasorune yazildi ve periods.json guncellendi!
    echo Sonraki adim: Degisiklikleri test edip GitHub'a push edebilirsiniz.
)
echo.
pause
exit /b %EXIT_CODE%
