@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js to preview Plan2Home.
  goto failed
)
set "OUTPUT=dist"
set "BUILD=build"
set "ARGS="
if exist "dist-local\index.html" if exist "dist-local\shell.glb" set "ARGS=--local"
if exist "public\models\common\shell.glb" set "ARGS=--local"
if defined ARGS (
  set "OUTPUT=dist-local"
  set "BUILD=build:local"
)
if not exist "%OUTPUT%\index.html" (
  if not exist "node_modules\.bin\vite.cmd" (
    echo Run npm ci in the web folder first.
    goto failed
  )
  call npm.cmd run %BUILD%
  if errorlevel 1 goto failed
)
node.exe serve.mjs %ARGS% --open
if errorlevel 1 goto failed
exit /b 0

:failed
pause
exit /b 1
