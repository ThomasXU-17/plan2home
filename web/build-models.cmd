@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or 24 with npm.
  goto failed
)
call npm.cmd run start:all
if not errorlevel 1 exit /b 0
:failed
pause
exit /b 1
