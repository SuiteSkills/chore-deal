@echo off
rem ------------------------------------------------------------------
rem  Chore Deal: build the download zip for Etsy and Gumroad.
rem  Double-click this file. It reads the version from app\ChoreDeal.html
rem  and writes dist\Chore-Deal-v<version>.zip
rem ------------------------------------------------------------------
setlocal
cd /d "%~dp0"

for /f "usebackq delims=" %%v in (`powershell -NoProfile -Command "$m = [regex]::Match((Get-Content -Raw 'app\ChoreDeal.html'), 'version: ''([0-9.]+)'''); $m.Groups[1].Value"`) do set VER=%%v
if "%VER%"=="" (
  echo Could not find the version in app\ChoreDeal.html
  pause
  exit /b 1
)
echo Building Chore Deal v%VER% ...

rem Refresh the Quick Start PDF if Node and Playwright are available (optional).
where node >nul 2>nul && node scripts\make-pdf.js 2>nul || echo (Skipped PDF refresh: using the existing PDF.)

set STAGE=dist\stage
if exist "%STAGE%" rmdir /s /q "%STAGE%"
mkdir "%STAGE%"

copy /y "app\ChoreDeal.html" "%STAGE%\" >nul
copy /y "LICENSE-personal-use.txt" "%STAGE%\" >nul
copy /y "packaging\Read Me First.txt" "%STAGE%\" >nul
if exist "docs\Chore-Deal-Quick-Start.pdf" (
  copy /y "docs\Chore-Deal-Quick-Start.pdf" "%STAGE%\" >nul
) else (
  copy /y "docs\Quick-Start.md" "%STAGE%\Chore-Deal-Quick-Start.md" >nul
)

set ZIP=dist\Chore-Deal-v%VER%.zip
if exist "%ZIP%" del /q "%ZIP%"
powershell -NoProfile -Command "Compress-Archive -Path 'dist\stage\*' -DestinationPath '%ZIP%'"
rmdir /s /q "%STAGE%"

if exist "%ZIP%" (
  echo.
  echo Done: %ZIP%
) else (
  echo.
  echo Something went wrong: the zip was not created.
)
pause
