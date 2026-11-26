@echo off
title AI Studio HQ — Launcher (Drive D:)
color 0A
echo ========================================================
echo   AI STUDIO HQ — Virtual Pixel Villa & 7 Divisi Cuan
echo ========================================================
echo.

set TEMP=D:\temp
set TMP=D:\temp
set npm_config_cache=D:\npm-cache
set PIP_CACHE_DIR=D:\pip-cache
set PYTHONPATH=D:\python-libs

cd /d D:\ai-studio-hq-app

:: Cek apakah server sudah hidup di port 4173
netstat -ano | findstr ":4173 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
  echo [OK] AI Studio HQ sudah berjalan di http://127.0.0.1:4173
  echo Membuka browser...
  start "" "http://127.0.0.1:4173"
  timeout /t 2 >nul
  exit /b 0
)

echo [START] Menyalakan server AI Studio HQ di Drive D:...
start "AI Studio HQ Server (http://127.0.0.1:4173)" cmd /k "set TEMP=D:\temp&& set TMP=D:\temp&& set npm_config_cache=D:\npm-cache&& set PIP_CACHE_DIR=D:\pip-cache&& set PYTHONPATH=D:\python-libs&& cd /d D:\ai-studio-hq-app&& node server/index.mjs"

echo Menunggu server siap...
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:4173"
echo [OK] Browser dibuka ke http://127.0.0.1:4173
timeout /t 2 >nul
exit /b 0
