@echo off
cd /d "%~dp0"
set "NODE=%USERPROFILE%\tools\node\node.exe"
if not exist "%NODE%" set "NODE=node"
start "" /min cmd /c "timeout /t 8 >nul & start http://localhost:3002/ru"
"%NODE%" scripts\demo.mjs
pause
